import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {SpriteStackRenderer} from '../src/renderer.js';
import {benchmarkWorkloads} from '../scripts/benchmark-workloads.mjs';

test('benchmark stops inspection, applies reported render options, and draws bridged bundled workloads', async () => {
  const assets = await Promise.all(['vehicle', 'tower'].map(async name => {
    const asset = JSON.parse(await readFile(new URL(`../assets/${name}.json`, import.meta.url), 'utf8'));
    asset.slices = asset.slices.map(() => ({}));
    return asset;
  }));
  let draws = 0, stopped = false, measured = 0;
  const noop = () => {};
  const ctx = {save:noop, restore:noop, setTransform:noop, clearRect:noop,
    drawImage(){ draws++; }, translate:noop, beginPath:noop, ellipse:noop, fill:noop,
    moveTo:noop, lineTo:noop, stroke:noop};
  const renderer = new SpriteStackRenderer({width:1000, height:680, getContext:()=>ctx},
    {pixelated:false, shadows:false, grid:false, bridgeSlices:false, background:null});
  const lab = {
    renderer,
    stop() {
      // Model the last imported-asset inspection frame writing its options.
      renderer.options.bridgeSlices = false;
      stopped = true;
    },
    instancesFor(count) {
      assert.ok(stopped);
      return Array.from({length:count}, (_, i) => ({asset:assets[i % 2]}));
    },
  };
  const requested = {pixelated:true, shadows:true, grid:true, bridgeSlices:true,
    elevation:35, warmupFrames:30, sampledFrames:120};
  const result = await benchmarkWorkloads(lab, requested, ({draw, warmupFrames, sampledFrames}) => {
    assert.deepEqual({warmupFrames, sampledFrames}, {warmupFrames:30, sampledFrames:120});
    assert.ok(stopped);
    for (const key of ['pixelated', 'shadows', 'grid', 'bridgeSlices']) assert.equal(renderer.options[key], true, key);
    draws = 0;
    draw(0);
    assert.equal(renderer.stats.drawCalls, draws);
    measured++;
    return {callbackFrames:sampledFrames};
  });
  assert.equal(measured, 4);
  assert.deepEqual(result.settings, requested);
  assert.deepEqual(result.results.map(({instances, slices, drawCalls}) => [instances, slices, drawCalls]),
    [[1,14,40], [10,200,580], [50,1000,1950], [100,2000,3900]]);
});
