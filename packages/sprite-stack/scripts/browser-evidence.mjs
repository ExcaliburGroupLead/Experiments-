import {execFileSync} from 'node:child_process';
import {mkdir,mkdtemp,rename,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';

export function collectBenchmarkSource(cwd = process.cwd()) {
  const git = (...args) => execFileSync('git', args, {cwd,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim();
  const read = (...args) => {
    try { return git(...args); } catch { return null; }
  };
  const gitStatus = read('status','--porcelain=v1','--untracked-files=normal');
  return {
    checkoutSha:read('rev-parse','--verify','HEAD'),
    dirty:gitStatus === null ? null : gitStatus.length > 0,
  };
}

export async function runBrowserEvidence({startServer, launch, check, evidenceRoot = 'docs/evidence', source = collectBenchmarkSource()}) {
  const root = resolve(evidenceRoot);
  await mkdir(root,{recursive:true});
  const startedAt = new Date().toISOString();
  const directory = await mkdtemp(join(root,`run-${startedAt.replace(/[:.]/g,'-')}-`));
  const writeJson = (name,value) => writeFile(join(directory,name),JSON.stringify(value,null,2)+'\n');
  await writeJson('run.json',{startedAt,source});

  const report = await withResource(startServer,'HTTP server',server =>
    withResource(launch,'browser',browser => check(browser,directory,server.origin)));
  const complete = {...report,timestamp:new Date().toISOString(),startedAt,source};
  await writeJson('benchmark.json.tmp',complete);
  // The completed report is the success marker; interrupted writes stay partial.
  await rename(join(directory,'benchmark.json.tmp'),join(directory,'benchmark.json'));
  return {directory,report:complete};
}

async function withResource(open, name, use) {
  const resource = await open();
  let failed = false, failure;
  try {
    return await use(resource);
  } catch (error) {
    failed = true;
    failure = error;
    throw error;
  } finally {
    try { await resource.close(); }
    catch (error) {
      if (failed) throw new AggregateError([failure,error],`Browser validation and ${name} cleanup failed`);
      throw error;
    }
  }
}
