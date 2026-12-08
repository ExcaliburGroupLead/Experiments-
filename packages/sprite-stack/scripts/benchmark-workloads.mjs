import {measureFrames} from './benchmark-timing.mjs';

export async function benchmarkWorkloads(lab, requested, measure = measureFrames) {
  lab.stop();
  // The last interactive frame may have changed these (e.g. imported-asset
  // inspection disables bridging). Measure and report one explicit workload.
  const {pixelated, shadows, bridgeSlices, grid} = requested;
  const rendererOptions = {pixelated, shadows, bridgeSlices, grid};
  Object.assign(lab.renderer.options, rendererOptions);
  const settings = {...requested, ...Object.fromEntries(
    Object.keys(rendererOptions).map(key => [key, lab.renderer.options[key]]),
  )};

  const results = [];
  for (const count of [1, 10, 50, 100]) {
    const items = lab.instancesFor(count);
    const camera = {azimuth:35, elevation:settings.elevation, zoom:count > 10 ? .65 : 2, origin:[500,390]};
    const timing = await measure({
      warmupFrames:settings.warmupFrames, sampledFrames:settings.sampledFrames,
      draw(frame) {
        camera.azimuth = (35 + frame * .5) % 360;
        lab.renderer.render(items, camera);
      },
    });
    const {drawCalls, slices} = lab.renderer.stats;
    results.push({instances:count, zoom:camera.zoom, ...timing, drawCalls, slices});
  }
  return {settings, results};
}
