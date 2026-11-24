import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {collectBenchmarkSource,runBrowserEvidence} from '../scripts/browser-evidence.mjs';

const readJson = async file => JSON.parse(await readFile(file));

async function scratch(t) {
  const directory = await mkdtemp(join(tmpdir(),'sprite-evidence-test-'));
  t.after(() => rm(directory,{recursive:true,force:true}));
  return directory;
}

test('source reads actual HEAD and distinguishes clean, dirty and unknown Git state', async t => {
  const cwd = await scratch(t);
  assert.deepEqual(collectBenchmarkSource(cwd), {checkoutSha:null,dirty:null});
  const git = (...args) => execFileSync('git',args,{cwd,encoding:'utf8'}).trim();
  git('init','-q');
  await writeFile(join(cwd,'.gitignore'),'evidence/\n');
  git('add','.gitignore');
  git('-c','user.name=Fixture','-c','user.email=fixture@example.invalid','commit','-qm','fixture');
  const checkoutSha = git('rev-parse','HEAD');
  assert.deepEqual(collectBenchmarkSource(cwd),
    {checkoutSha,dirty:false});
  await writeFile(join(cwd,'untracked.txt'),'fixture');
  assert.deepEqual(collectBenchmarkSource(cwd), {checkoutSha,dirty:true});
});

test('success publishes one complete report; a later camera failure leaves only isolated partial evidence', async t => {
  const evidenceRoot = await scratch(t);
  let closes = 0;
  const launch = async () => ({async close(){ closes++; }});
  const source = {checkoutSha:'previous',dirty:false};
  const {directory,report} = await runBrowserEvidence({evidenceRoot,source,launch,async check(_browser,dir){
    await writeFile(join(dir,'desktop.png'),'previous desktop');
    await writeFile(join(dir,'mobile.png'),'previous mobile');
    assert.equal(closes,0);
    return {checks:['fixture passed'],results:[{synthetic:true}]};
  }});
  assert.equal(closes,1);
  const prior = await readFile(join(directory,'benchmark.json'));
  assert.deepEqual(JSON.parse(prior), report);
  assert.deepEqual(report.source,source);
  assert.deepEqual(await readJson(join(directory,'run.json')),{startedAt:report.startedAt,source});

  const failure = Error('synthetic camera failure');
  await assert.rejects(runBrowserEvidence({evidenceRoot,source:{checkoutSha:'later',dirty:true},launch,async check(_browser,dir){
    assert.notEqual(dir,directory);
    await writeFile(join(dir,'desktop.png'),'partial desktop');
    throw failure;
  }}),error=>error === failure);
  assert.equal(closes,2);
  const partial = (await readdir(evidenceRoot)).map(name=>join(evidenceRoot,name)).filter(dir=>dir!==directory);
  assert.equal(partial.length,1);
  assert.deepEqual((await readdir(partial[0])).sort(),['desktop.png','run.json']);
  assert.deepEqual((await readJson(join(partial[0],'run.json'))).source,{checkoutSha:'later',dirty:true});
  assert.deepEqual(await readFile(join(directory,'benchmark.json')),prior);
  assert.equal(await readFile(join(directory,'desktop.png'),'utf8'),'previous desktop');
  assert.equal(await readFile(join(directory,'mobile.png'),'utf8'),'previous mobile');
});

test('launch and cleanup failures never publish a completed benchmark', async t => {
  const evidenceRoot = await scratch(t);
  const source = {checkoutSha:null,dirty:null};
  const launchFailure = Error('synthetic launch failure');
  const closeFailure = Error('synthetic cleanup failure');
  await assert.rejects(runBrowserEvidence({evidenceRoot,source,async launch(){throw launchFailure;},check:()=>assert.fail()}),
    error=>error === launchFailure);
  await assert.rejects(runBrowserEvidence({evidenceRoot,source,
    async launch(){return {async close(){throw closeFailure;}};},async check(){return {checks:[]};}}),
    error=>error === closeFailure);
  const runs = await readdir(evidenceRoot);
  assert.equal(runs.length,2);
  for (const name of runs) assert.deepEqual(await readdir(join(evidenceRoot,name)),['run.json']);
});
