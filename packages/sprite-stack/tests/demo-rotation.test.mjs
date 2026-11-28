import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import test from 'node:test';
import {advanceRotation} from '../demo/rotation.js';

test('demo passes through fractional angles at the rotation control boundary', () => {
  const html = readFileSync(new URL('../demo/index.html', import.meta.url), 'utf8');
  const slider = html.match(/<input id="rotation"[^>]+>/)[0];
  assert.match(slider, /step="any"/);
  const max = Number(slider.match(/max="([^"]+)"/)[1]);
  const advance = angle => Math.min(max, advanceRotation(angle, 1 / 60));
  assert.equal(advance(359), 359.5);
  assert.equal(advance(advance(359)), 0);
  assert.equal(advance(advance(advance(359))), 0.5);
});
