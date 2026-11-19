import test from 'node:test';
import assert from 'node:assert/strict';
import {measureFrames} from '../scripts/benchmark-timing.mjs';

function syntheticClock(timestamps) {
  let queue = [], nextId = 0;
  return {
    requestFrame: cb => { queue.push([++nextId, cb]); return nextId; },
    cancelFrame: handle => { queue = queue.filter(([id]) => id !== handle); },
    run() {
      for (const timestamp of timestamps) {
        assert.equal(queue.length, 1, 'one draw opportunity per callback');
        queue.shift()[1](timestamp);
      }
      assert.equal(queue.length, 0, 'the closing callback never queues another draw');
    },
  };
}

test('frame sampling ignores pre-draw waits, includes the final interval and separates CPU time', async () => {
  const clock = syntheticClock([500, 510, 690, 700, 740, 760]);
  let cpuTime = 0;
  const draws = [];
  const result = measureFrames({...clock,warmupFrames:2,sampledFrames:3,
    now: () => cpuTime,
    draw: frame => { draws.push(frame); cpuTime += frame; },
  });
  clock.run();
  assert.deepEqual(draws,[0,1,2,3,4]);
  assert.deepEqual(await result,{
    callbackFrames:3,observedCallbackFps:3000/70,callbackIntervalP95Ms:40,
    cpuSubmissionMedianMs:3,cpuSubmissionP95Ms:4,
  });
});

test('passive baseline observes full intervals without attributing CPU submission', async () => {
  const clock = syntheticClock([10,100,110,150]);
  const result = measureFrames({...clock,warmupFrames:1,sampledFrames:2});
  clock.run();
  assert.deepEqual(await result,{
    callbackFrames:2,observedCallbackFps:40,callbackIntervalP95Ms:40,
  });
});
