import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createFileImport} from '../demo/file-import.js';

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
  return {
    attached, errors,
    dispose() { disposed = true; },
    importFile: createFileImport({
      isDisposed: () => disposed,
      loadAsset,
      attach: (asset, input) => attached.push([asset, input]),
      reportError: error => errors.push(error),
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
  assert.deepEqual(h.attached, [[asset, file]]);
  await h.importFile({...file, text: async () => '{"slices":[{"format":"png"}]}'});
  assert.match(h.errors[0].message, /served manifest URL/);
});
