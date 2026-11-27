import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {join,relative,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {packageRoot} from './serve.mjs';

const baselinePath = '/baseline/index.html';

export async function inspectOriginalBaseline(page, origin) {
  const response = await page.goto(origin + baselinePath);
  assert.equal(response?.ok(), true, 'Baseline HTTP status not successful');
  const waitForPaint = async angle => {
    await page.waitForFunction(angle =>
      document.querySelector('#rotValue')?.textContent === angle + '°', angle);
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  };
  const vehicleMask = () => page.locator('#view').evaluate(canvas => {
    if (canvas.width !== 800 || canvas.height !== 480) throw new Error('Unexpected baseline canvas size');
    const data = canvas.getContext('2d').getImageData(100, 20, 600, 450).data;
    const pixels = [];
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i], g = data[i+1], b = data[i+2];
      if (data[i+3] === 255 && ((r === 189 && g === 75 && b === 57) ||
        (r === 198 && g === 77 && b === 60))) pixels.push(i / 4);
    }
    return pixels;
  });
  await waitForPaint(35);
  const initial = await vehicleMask();
  assert(initial.length > 100, 'No visible baseline vehicle at 35°');
  await page.locator('#rot').fill('125');
  await waitForPaint(125);
  const rotated = await vehicleMask();
  assert(rotated.length > 100, 'No visible baseline vehicle at 125°');
  const rotatedMask = new Set(rotated);
  assert(initial.filter(x => !rotatedMask.has(x)).length > 100, 'Baseline vehicle mask did not rotate');
  await page.locator('#rot').fill('35');
  await waitForPaint(35);
  assert.deepEqual(await vehicleMask(), initial, 'Baseline did not restore its default view');
}

export async function checkAuthoredPng(page, evidenceDirectory) {
  // Keep the fixture under the owned document root so this exercises real HTTP,
  // nested manifest-relative paths and browser PNG decoding, not route mocks.
  const temp = await mkdtemp(join(evidenceDirectory, 'png-fixture-'));
  try {
    const bins = await page.evaluate(() => {
      const fixture = (x, color) => {
        const c = document.createElement('canvas');
        c.width = c.height = 8;
        const ctx = c.getContext('2d');
        ctx.fillStyle = color;
        ctx.fillRect(x, 2, 4, 4);
        return c.toDataURL('image/png').split(',')[1];
      };
      return [fixture(1, 'red'), fixture(3, 'lime')];
    });
    const paths = ['bottom.png','top.png'].map(name => join(temp,name));
    for (const [i, path] of paths.entries()) await writeFile(path,Buffer.from(bins[i],'base64'));
    execFileSync(process.execPath, [
      fileURLToPath(new URL('./pack-png-slices.mjs', import.meta.url)),
      join(temp, 'nested', 'packed'), '8', '8', '2', ...paths,
    ]);
    const manifest = '/' + [ ...relative(packageRoot,temp).split(sep), 'nested', 'packed', 'asset.json' ]
      .filter(Boolean).map(encodeURIComponent).join('/');
    const rendered = await page.evaluate(async url => {
      const {loadAsset} = await import('/src/importer.js');
      const {SpriteStackRenderer} = await import('/src/renderer.js');
      const asset = await loadAsset(url);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 128;
      const renderer = new SpriteStackRenderer(canvas, {
        pixelated:true, shadows:false, grid:false, background:null, bridgeSlices:false,
      });
      try {
        const {drawCalls, slices} = renderer.render([{asset}], {
          azimuth: 0, elevation: 45, zoom: 8, origin: [64,64],
        });
        const ctx = canvas.getContext('2d');
        const pixels = [[48,62],[64,61],[80,57],[34,43]].map(([x,y]) =>
          Array.from(ctx.getImageData(x,y,1,1).data));
        return {drawCalls, slices, pixels, png: canvas.toDataURL('image/png').split(',')[1]};
      } finally {
        renderer.dispose();
        asset.dispose();
      }
    }, manifest);
    assert.equal(rendered.drawCalls, 2);
    assert.equal(rendered.slices, 2);
    assert.deepEqual(rendered.pixels, [[255,0,0,255],[0,255,0,255],[0,255,0,255],[0,0,0,0]]);
    await writeFile(join(evidenceDirectory, 'authored-png.png'), Buffer.from(rendered.png, 'base64'));
  } finally {
    await rm(temp, {recursive:true, force:true});
  }
}
