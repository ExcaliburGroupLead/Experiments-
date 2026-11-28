import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createFileImport,takeSelectedFile} from '../demo/file-import.js';

const fixture = {slices: [{format: 'rgba'}]};
const file = {size: 32, text: async () => JSON.stringify(fixture)};
function deferred() {
  let resolve, reject;
  const promise = new Promise((res, rej) => { resolve = res; reject = rej; });
  return {promise, resolve, reject};
}
function harness(loadAsset) {
  let disposed = false;
  const attached = [], errors = [];
  let visible = null;
  return {
    attached, errors, get visible() { return visible; },
    dispose() { disposed = true; },
    importFile: createFileImport({
      isDisposed: () => disposed,
      loadAsset,
      attach: (asset, input, { activate, label }) => {
        attached.push([asset, input, { activate, label }]);
        if (activate) visible = label;
      },
      reportError: error => { errors.push(error); visible = error.message; },
    }),
  };
}

test('a file read that finishes after teardown never decodes or attaches', async () => {
  const read = deferred();
  let decodes = 0;
  const h = harness(() => { decodes++; });
  const pending = h.importFile({...file, text: () => read.promise});
  h.dispose();
  read.resolve(JSON.stringify(fixture));
  await pending;
  assert.equal(decodes, 0);
  assert.deepEqual(h.attached, []);
  assert.deepEqual(h.errors, []);
});

test('teardown during decode releases the late asset once without attaching it', async () => {
  const entered = deferred(), decoded = deferred();
  let releases = 0;
  const h = harness(() => { entered.resolve(); return decoded.promise; });
  const pending = h.importFile(file);
  await entered.promise;
  h.dispose();
  decoded.resolve({dispose() { releases++; }});
  await pending;
  assert.equal(releases, 1);
  assert.deepEqual(h.attached, []);
  assert.deepEqual(h.errors, []);
});

test('a rejected file read after teardown does not update the UI', async () => {
  const read = deferred();
  const h = harness(() => assert.fail('should not decode'));
  const pending = h.importFile({...file, text: () => read.promise});
  h.dispose();
  read.reject(Error('read failed'));
  await pending;
  assert.deepEqual(h.attached, []);
  assert.deepEqual(h.errors, []);
});

test('a live scene still accepts successful imports and reports validation errors', async () => {
  const asset = {dispose() { assert.fail('live scene owns asset'); }};
  const h = harness(data => { assert.deepEqual(data, fixture); return asset; });
  await h.importFile(file);
  assert.deepEqual(h.attached, [[asset, file, { activate: true, label: undefined }]]);
  await h.importFile({...file, text: async () => '{"slices":[{"format":"png"}]}'});
  assert.match(h.errors[0].message, /served manifest URL/);
});

test('a slow file read adds its asset without taking over the newer preview', async () => {
  const read = deferred();
  const h = harness(() => ({name: 'Untitled stack'}));
  const a = h.importFile({...file, name: 'A.json', text: () => read.promise});
  await h.importFile({...file, name: 'B.json'});
  read.resolve(JSON.stringify(fixture));
  await a;
  assert.equal(h.visible, 'B.json');
  assert.deepEqual(h.attached.map(a => a[2]), [
    {activate: true, label: 'B.json'}, {activate: false, label: 'A.json'},
  ]);
});

test('a stale read error cannot replace newer success feedback', async () => {
  const read = deferred();
  const h = harness(() => ({name: 'Untitled stack'}));
  const a = h.importFile({...file, name: 'A.json', text: () => read.promise});
  await h.importFile({...file, name: 'B.json'});
  read.reject(Error('stale read failure'));
  await a;
  assert.equal(h.visible, 'B.json');
  assert.deepEqual(h.errors, []);
});

test('a slow decode cannot take over or rename a newer explicitly named asset', async () => {
  const entered = deferred(), decoded = deferred();
  const h = harness(data => {
    if (data.name === 'A') { entered.resolve(); return decoded.promise; }
    return {name: data.name};
  });
  const make = (name, data) => ({...file, name, text: async () => JSON.stringify({...fixture, ...data})});
  const a = h.importFile(make('A.json', {name: 'A'}));
  await entered.promise;
  await h.importFile(make('B.json', {name: 'Untitled stack'}));
  decoded.resolve({name: 'A'});
  await a;
  assert.equal(h.visible, 'Untitled stack');
  assert.deepEqual(h.attached.map(a => a[2]), [
    {activate: true, label: 'Untitled stack'}, {activate: false, label: 'A'},
  ]);
});

test('manual navigation supersedes an in-flight import without dropping its asset', async () => {
  const read = deferred();
  const h = harness(() => ({}));
  const pending = h.importFile({...file, name: 'A.json', text: () => read.promise});
  h.importFile.keepPreview();
  read.resolve(JSON.stringify(fixture));
  await pending;
  assert.equal(h.visible, null);
  assert.equal(h.attached[0][2].label, 'A.json');
});

test('the picker clears only after capturing each same-file selection', async () => {
  let selected = file;
  const input = {
    get files() { return selected ? [selected] : []; },
    set value(value) { assert.equal(value, ''); selected = null; },
  };
  let attempts = 0;
  const h = harness(() => {
    attempts++;
    if (attempts === 1) throw Error('correct the file');
    return {};
  });
  await h.importFile(takeSelectedFile(input));
  assert.equal(selected, null);
  selected = file;
  await h.importFile(takeSelectedFile(input));
  assert.equal(selected, null);
  assert.equal(attempts, 2);
  assert.equal(h.attached.length, 1);
});
