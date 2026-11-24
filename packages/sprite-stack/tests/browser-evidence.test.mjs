import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdir,mkdtemp,readFile,readdir,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {collectBenchmarkSource,runBrowserEvidence} from '../scripts/browser-evidence.mjs';
import {packageRoot,startSpriteServer} from '../scripts/serve.mjs';

const startServer = async () => ({origin:'http://fixture.invalid',async close(){}});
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
  const {directory,report} = await runBrowserEvidence({startServer,evidenceRoot,source,launch,async check(_browser,dir){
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
  await assert.rejects(runBrowserEvidence({startServer,evidenceRoot,source:{checkoutSha:'later',dirty:true},launch,async check(_browser,dir){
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
  await assert.rejects(runBrowserEvidence({startServer,evidenceRoot,source,async launch(){throw launchFailure;},check:()=>assert.fail()}),
    error=>error === launchFailure);
  await assert.rejects(runBrowserEvidence({startServer,evidenceRoot,source,
    async launch(){return {async close(){throw closeFailure;}};},async check(){return {checks:[]};}}),
    error=>error === closeFailure);
  const runs = await readdir(evidenceRoot);
  assert.equal(runs.length,2);
  for (const name of runs) assert.deepEqual(await readdir(join(evidenceRoot,name)),['run.json']);
});

test('owned loopback server is ready before checks and cannot reuse a stale origin', async t => {
  const evidenceRoot = await scratch(t);
  const oldPackage = await scratch(t);
  await mkdir(join(oldPackage,'demo'));
  await writeFile(join(oldPackage,'demo/index.html'),'stale test checkout');
  const stale = await startSpriteServer({root:oldPackage});
  t.after(stale.close);
  assert.equal(await (await fetch(stale.origin)).text(),'stale test checkout');

  const source = collectBenchmarkSource(packageRoot);
  let servedOrigin, probeOrigin, browserClosed = false;
  const {report} = await runBrowserEvidence({startServer:async () => {
    const server = await startSpriteServer();
    servedOrigin = server.origin;
    return {...server, async close(){assert.ok(browserClosed); await server.close();}};
  },evidenceRoot,source,
  async launch(){return {async close(){browserClosed = true;}};},
  async check(_browser,_dir,origin){
    probeOrigin = origin;
    for(const [path,file] of [['/','demo/index.html'], ['/baseline/index.html','baseline/index.html']]){
      const response = await fetch(origin+path);
      assert.equal(response.status,200);
      assert.equal(await response.text(),await readFile(join(packageRoot,file),'utf8'));
    }
    return {checks:['synthetic HTTP provenance']};
  }});
  assert.equal(probeOrigin,servedOrigin);
  assert.notEqual(servedOrigin,stale.origin);
  assert.deepEqual(report.source,source);
  await assert.rejects(fetch(servedOrigin), error=>error.cause?.code==='ECONNREFUSED');
  assert.equal(await (await fetch(stale.origin)).text(),'stale test checkout');
});

test('server startup failure and server cleanup failure leave only partial evidence', async t => {
  const evidenceRoot = await scratch(t);
  const source = {checkoutSha:'fixture',dirty:false};
  const occupied = await startSpriteServer();
  t.after(occupied.close);
  const port = Number(new URL(occupied.origin).port);
  await assert.rejects(runBrowserEvidence({startServer:()=>startSpriteServer({port}),evidenceRoot,source,
    launch:()=>assert.fail('should wait for server'),check:()=>assert.fail()}), {code:'EADDRINUSE'});
  const failure = Error('synthetic server cleanup failure');
  await assert.rejects(runBrowserEvidence({startServer:async()=>({origin:'http://fixture.invalid',async close(){throw failure;}}),
    evidenceRoot,source,async launch(){return {async close(){}};},async check(){return {};} }),error=>error===failure);
  const runs = await readdir(evidenceRoot);
  assert.equal(runs.length,2);
  for (const dir of runs) assert.deepEqual(await readdir(join(evidenceRoot,dir)),['run.json']);
});

test('browser launch failure still closes its owned loopback server', async t => {
  const evidenceRoot = await scratch(t);
  let origin;
  const failure = Error('synthetic browser launch failure');
  await assert.rejects(runBrowserEvidence({startServer:async () => {
    const server = await startSpriteServer();
    origin = server.origin;
    return server;
  }, evidenceRoot, async launch(){throw failure;},check:()=>assert.fail()}),error=>error===failure);
  await assert.rejects(fetch(origin), error=>error.cause?.code==='ECONNREFUSED');
});
