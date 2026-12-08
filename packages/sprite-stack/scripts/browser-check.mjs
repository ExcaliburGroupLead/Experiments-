import {chromium} from 'playwright';
import {join} from 'node:path';
import {packageRoot,startSpriteServer} from './serve.mjs';
import {collectBenchmarkSource,runBrowserEvidence} from './browser-evidence.mjs';
import {collectBenchmarkEnvironment} from './benchmark-environment.mjs';
import {checkAuthoredPng,inspectOriginalBaseline} from './browser-render-checks.mjs';
import assert from 'node:assert/strict';
const executablePath = process.env.CHROMIUM_PATH;
const {directory,report} = await runBrowserEvidence({
  startServer:startSpriteServer,
  evidenceRoot:join(packageRoot,'docs/evidence'),
  source:collectBenchmarkSource(packageRoot),
  launch: () => chromium.launch({headless:true,...(executablePath ? {executablePath} : {}),args:['--no-sandbox']}),
  check: checkBrowser,
});
console.log(JSON.stringify({checks:'passed',directory,source:report.source,results:report.results,baseline:report.baseline},null,2));

async function checkBrowser(browser,evidence,origin) {
  const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
  let releaseSamples;
  const samplesHeld = new Promise(resolve => { releaseSamples = resolve; });
  await page.route('**/assets/vehicle.json', async route => {
    await samplesHeld;
    await route.continue();
  }, {times:1});
  try {
    await Promise.all([
      page.waitForRequest('**/assets/vehicle.json'),
      page.goto(origin, {waitUntil:'commit'}),
    ]);
    assert.equal(await page.locator('#import').isDisabled(), true);
    assert.match(await page.locator('#status').textContent(), /Loading assets/);
  } finally {
    releaseSamples();
  }
  await page.waitForFunction(() => window.spriteLab && !document.getElementById('import').disabled);
  await page.waitForFunction(() => document.getElementById('count').textContent === '9 INSTANCES');
  await page.screenshot({path:join(evidence,'desktop.png')});
  for(const elevation of [10,35,80])for(const rotation of [0,45,90,180,270,359]){await page.evaluate(async({elevation,rotation})=>{document.getElementById('elevation').value=elevation;document.getElementById('rotation').value=rotation;await new Promise(requestAnimationFrame);await new Promise(requestAnimationFrame)},{elevation,rotation});assert.deepEqual(await page.evaluate(()=>[spriteLab.camera.elevation,spriteLab.camera.azimuth]),[elevation,rotation]);}
  await page.locator('#rotation').evaluate(slider => { slider.value = '359'; });
  await page.check('#spin');
  await page.waitForFunction(() => spriteLab.camera.azimuth < 90);
  const sustained = await page.evaluate(async () => {
    let prior = spriteLab.camera.azimuth, advancingFrames = 0, degrees = 0;
    for (let i = 0; i < 180; i++) {
      await new Promise(requestAnimationFrame);
      const angle = spriteLab.camera.azimuth;
      const delta = (angle - prior + 360) % 360;
      if (delta > 0 && delta <= 1.501) advancingFrames++;
      degrees += delta;
      prior = angle;
    }
    return {advancingFrames,degrees};
  });
  assert(sustained.advancingFrames >= 175 && sustained.degrees > 10, JSON.stringify(sustained));
  await page.uncheck('#spin');
  await page.selectOption('#mode','inspect');await page.selectOption('#asset','2');
  await page.waitForFunction(() => document.querySelector('#count').textContent === '1 INSTANCES');
  await page.screenshot({path:join(evidence,'inspection.png')});
  const mobile = await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});
  mobile.on('pageerror',e=>errors.push(e.message));
  await mobile.goto(origin);
  await mobile.waitForFunction(() => window.spriteLab && document.querySelector('#count').textContent === '9 INSTANCES');
  assert(await mobile.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await mobile.locator('#shadow').tap();
  await mobile.waitForFunction(() => !document.querySelector('#shadow').checked && spriteLab.renderer.options.shadows === false);
  await mobile.screenshot({path:join(evidence,'mobile.png'),fullPage:true});
  await mobile.close();
  await page.setInputFiles('#import',{name:'invalid.json',mimeType:'application/json',buffer:Buffer.from('{}')});await page.waitForFunction(()=>document.getElementById('status').textContent.includes('Import error'));
  const rgbaFixture = {version:1,width:2,height:2,pivot:[1,1],footprint:[2,2],spacing:1,
    orientation:'+y',slices:[{format:'rgba',data:[255,0,255,255,0,0,0,0,0,255,255,128,0,0,0,0]}]};
  await page.setInputFiles('#import',{name:'boot-fixture.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(rgbaFixture))});
  await page.waitForFunction(() => document.getElementById('status').textContent === 'Imported boot-fixture.json');
  assert.equal(await page.locator('#asset option:checked').textContent(),'boot-fixture.json');
  assert.equal(await page.locator('#mode').inputValue(),'inspect');
  assert.equal(await page.locator('#import').inputValue(),'');
  assert.deepEqual(await page.evaluate(() => {
    const source = spriteLab.assets[Number(document.getElementById('asset').value)].slices[0];
    return [...source.getContext('2d').getImageData(0,0,2,2).data];
  }),rgbaFixture.slices[0].data);
  const png=await page.evaluate(async()=>{const c=document.createElement('canvas');c.width=c.height=2;c.getContext('2d').fillRect(0,0,2,2);return c.toDataURL().split(',')[1]});
  await page.route('**/fixture.png',route=>route.fulfill({contentType:'image/png',body:Buffer.from(png,'base64')}));
  assert.equal(await page.evaluate(async()=>{const {loadAsset}=await import('/src/importer.js');const a=await loadAsset({version:1,width:2,height:2,pivot:[1,1],footprint:[2,2],spacing:1,orientation:'+y',slices:[{format:'png',src:'/fixture.png'}]});const n=a.slices.length;a.dispose();return n}),1);
  await checkAuthoredPng(page,evidence);
  await page.check('#spin');
  const stopped = await page.evaluate(async () => {
    spriteLab.stop();
    const angle = spriteLab.camera.azimuth;
    for(let i=0;i<5;i++) await new Promise(requestAnimationFrame);
    return angle === spriteLab.camera.azimuth;
  });
  assert(stopped, 'stop cancels the animation callback');
  await page.evaluate(() => spriteLab.start());
  const resumedFrom = await page.evaluate(() => spriteLab.camera.azimuth);
  await page.waitForFunction(angle => spriteLab.camera.azimuth !== angle, resumedFrom);
  await page.uncheck('#spin');
  const requestedSettings = {elevation:35,rotation:'35 + 0.5 degrees/frame',pixelated:true,shadows:true,
    bridgeSlices:true,grid:true,warmupFrames:30,sampledFrames:120};
  const {settings,results} = await page.evaluate(async requested => {
    const {benchmarkWorkloads} = await import('/scripts/benchmark-workloads.mjs');
    return benchmarkWorkloads(window.spriteLab, requested);
  }, requestedSettings);
  await page.evaluate(() => spriteLab.start());
  await page.check('#spin');
  const cleanup = await page.evaluate(async () => {
    const lab = spriteLab;
    lab.dispose();
    lab.dispose();
    const angle = lab.camera.azimuth;
    for(let i=0;i<5;i++) await new Promise(requestAnimationFrame);
    let rejectedRestart=false;
    try {lab.start()} catch (error) {rejectedRestart=error.message==='Demo disposed'}
    return {noMoreAnimation:angle===lab.camera.azimuth,rejectedRestart,pickerDisabled:document.getElementById('import').disabled,released:
      lab.renderer.disposed && lab.renderer.ctx===null && lab.renderer.canvas===null &&
      lab.renderer.commands.length===0 && lab.renderer.pool.length===0 &&
      lab.assets.every(asset=>asset.slices.length===0)};
  });
  assert.deepEqual(cleanup,{noMoreAnimation:true,rejectedRestart:true,pickerDisabled:true,released:true});
  await inspectOriginalBaseline(page,origin);
  await page.screenshot({path:join(evidence,'baseline-35.png')});
  const baseline = await page.evaluate(async ({warmupFrames,sampledFrames}) => {
    const {measureFrames} = await import('/scripts/benchmark-timing.mjs');
    // The unchanged baseline owns its own rAF draw loop. Observe cadence only.
    const timing = await measureFrames({warmupFrames,sampledFrames});
    return {instances:1,...timing,canvas:'800x480',warmupFrames,sampledFrames,
      note:'Original fillRect baseline, default controls, one vehicle; callback cadence only, not the same resolution, controls or asset mix as optimized scenes.'};
  }, settings);
  assert.deepEqual(errors,[]);
  return {browser:await browser.version(),environment:collectBenchmarkEnvironment(),canvas:'1000x680',settings,results,baseline,checks:['desktop screenshot','mobile390px no horizontal overflow and touch shadow toggle','camera controls','rotation wraps and sustains motion over 180 frames','stop and restart animation','inspection baseline asset','picker gated during pending sample load','valid RGBA upload and alpha via file input','invalid import error','real PNG decode','CLI-authored PNG stack via nested HTTP manifest and rendered pixels','original baseline vehicle visible, rotates, and returns to 35 degrees','idempotent dispose releases render resources and cancels animation','zero page errors']};
}
