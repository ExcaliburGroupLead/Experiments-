// Timestamp each callback boundary. The last callback closes the final draw's
// interval without issuing another sampled draw.
export function measureFrames({
  draw, warmupFrames = 30, sampledFrames = 120,
  requestFrame = requestAnimationFrame, cancelFrame = cancelAnimationFrame,
  now = () => performance.now(), timeoutMs = 60_000,
} = {}) {
  return new Promise((resolve, reject) => {
    const intervals = [], cpuSamples = [];
    let frame = 0, previous, handle;
    const timeout = setTimeout(() => {
      cancelFrame(handle);
      reject(new Error('Animation frame benchmark timed out'));
    }, timeoutMs);
    const tick = timestamp => {
      try {
        const index = frame++ - warmupFrames;
        if (index > 0) intervals.push(timestamp - previous);
        if (index === sampledFrames) {
          const duration = intervals.reduce((sum, interval) => sum + interval, 0);
          if (duration <= 0) throw new Error('Animation callback timestamps did not advance');
          clearTimeout(timeout);
          resolve({
            callbackFrames: intervals.length,
            observedCallbackFps: intervals.length * 1000 / duration,
            callbackIntervalP95Ms: percentile(intervals, 0.95),
            ...(draw && {
              cpuSubmissionMedianMs: median(cpuSamples),
              cpuSubmissionP95Ms: percentile(cpuSamples, 0.95),
            }),
          });
          return;
        }
        if (index >= 0) previous = timestamp;
        if (draw) {
          if (index < 0) draw(frame - 1);
          else {
            const start = now();
            draw(frame - 1);
            cpuSamples.push(now() - start);
          }
        }
        handle = requestFrame(tick);
      } catch (error) {
        clearTimeout(timeout);
        reject(error);
      }
    };
    handle = requestFrame(tick);
  });
}

const sorted = values => [...values].sort((a, b) => a - b);
const percentile = (values, quantile) => sorted(values)[Math.ceil(values.length * quantile) - 1];
function median(values) {
  const ordered = sorted(values);
  return (ordered[Math.floor((ordered.length - 1) / 2)] + ordered[Math.floor(ordered.length / 2)]) / 2;
}
