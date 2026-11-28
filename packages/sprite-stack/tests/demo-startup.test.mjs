import assert from 'node:assert/strict';
import {mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {test} from 'node:test';

test('the HTML picker starts disabled before any scripts run', async () => {
  const html = await readFile(new URL('../demo/index.html', import.meta.url), 'utf8');
  const tag = html.match(/<input\b[^>]*\bid="import"[^>]*>/)?.[0];
  assert.match(tag ?? '', /\sdisabled\b/);
});

async function boot(t) {
  const root = await mkdtemp(join(tmpdir(), 'sprite-demo-boot-'));
  const nodes = new Map();
  const get = id => {
    if (!nodes.has(id)) nodes.set(id, {value:'', add() {}});
    return nodes.get(id);
  };
  const picker = get('import');
  let disabled = true;
  Object.defineProperty(picker, 'disabled', {
    get: () => disabled,
    set(value) {
      if (!value) {
        assert.equal(typeof picker.onchange, 'function', 'install handler before enabling');
        assert.ok(window.spriteLab, 'publish the scene before enabling');
      }
      disabled = value;
    },
  });
  picker.files = [];
  let release, fail, started;
  const request = new Promise((resolve, reject) => {release = resolve; fail = reject;});
  const waiting = new Promise(resolve => {started = resolve;});
  const asset = () => ({spacing:1, dispose() {}});
  const listeners = new Map();
  const window = {addEventListener(type, listener) {listeners.set(type, listener);}};
  const names = {
    window, document:{getElementById:get}, Option:class {},
    requestAnimationFrame:()=>1, cancelAnimationFrame:()=>{},
    __spriteBootLoad:source => {
      if (source.endsWith?.('/vehicle.json')) {started(); return request;}
      return Promise.resolve(asset());
    },
  };
  for (const [name, value] of Object.entries(names)) globalThis[name] = value;
  t.after(async () => {
    for (const name of Object.keys(names)) delete globalThis[name];
    await rm(root, {recursive:true, force:true});
  });
  const source = await readFile(new URL('../demo/demo.js', import.meta.url), 'utf8');
  await writeFile(join(root, 'demo.mjs'), source
    .replace("../src/renderer.js", "./renderer.mjs")
    .replace("../src/importer.js", "./importer.mjs")
    .replace("./rotation.js", new URL('../demo/rotation.js', import.meta.url).href)
    .replace("./file-import.js", new URL('../demo/file-import.js', import.meta.url).href));
  await writeFile(join(root, 'renderer.mjs'), 'export class SpriteStackRenderer { dispose() {} }');
  await writeFile(join(root, 'importer.mjs'), 'export const loadAsset = globalThis.__spriteBootLoad;');
  const completion = import(pathToFileURL(join(root, 'demo.mjs')).href);
  await waiting;
  return {picker, get, window, listeners, completion, ready:()=>release(asset()), fail};
}

test('startup holds imports until the handler and scene are ready; teardown disables again', async t => {
  const {picker, window, listeners, ready, completion, get} = await boot(t);
  assert.equal(picker.disabled, true);
  assert.equal(window.spriteLab, undefined);
  ready();
  await completion;
  assert.equal(picker.disabled, false);
  assert.match(get('status').textContent, /^Ready/);
  const handler = picker.onchange;
  listeners.get('pagehide')({persisted:true});
  listeners.get('pageshow')({persisted:true});
  assert.equal(picker.disabled, false, 'a cached page restores its live picker');
  assert.equal(picker.onchange, handler);
  window.spriteLab.dispose();
  assert.equal(picker.disabled, true);
  assert.equal(picker.onchange, null);
});

test('failed startup leaves import disabled even after the load rejects', async t => {
  const {picker, fail, completion, get} = await boot(t);
  fail(Error('fixture unavailable'));
  await assert.rejects(completion, /fixture unavailable/);
  assert.equal(picker.disabled, true);
  assert.equal(picker.onchange, undefined);
  assert.match(get('status').textContent, /^Asset loading failed/);
});
