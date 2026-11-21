// Real Chromium quota baseline; synthetic images enter through the UI compressor.
import { chromium } from 'playwright-core'
import { execFileSync, spawn } from 'node:child_process'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
execFileSync('npm', ['run', 'build'], { stdio: 'inherit' })
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', '4179', '--strictPort'], { stdio: 'pipe' })
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN ?? '/usr/bin/chromium' })
const origin = 'http://127.0.0.1:4179'
const report = { browser: browser.version(), mode: 'baseline', uploads: [], checks: [] }
async function settings(page) { await page.getByTestId('tab-settings').click(); await page.getByTestId('export-btn').waitFor() }
async function backup(page) {
  await settings(page); const pending = page.waitForEvent('download'); await page.getByTestId('export-btn').click()
  const file = await pending; return JSON.parse(readFileSync(await file.path(), 'utf8'))
}
async function restore(page, data) {
  await settings(page)
  await page.getByTestId('import-input').setInputFiles({ name: 'synthetic.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) })
  await page.getByTestId('toast').filter({ hasText: /Backup restored|not saved|could not/ }).waitFor()
}
try {
  for (let n=0; n<100; n++) { try { if((await fetch(origin)).ok)break }catch{} await new Promise(r=>setTimeout(r,100)) }
  const ctx = await browser.newContext({ timezoneId:'UTC', reducedMotion:'reduce' })
  const page = await ctx.newPage(); page.on('dialog', d=>d.accept())
  await page.clock.install({ time: new Date('2026-01-01T12:00:00Z') })
  await page.goto(origin); await page.getByTestId('go-explore').click(); await page.getByTestId('explore-card-hard75').click(); await page.getByTestId('start-hard75').click()
  const originals = []
  for(let n=0;n<75;n++) {
    const date = new Date(Date.UTC(2026,0,1+n,12)); await page.clock.setSystemTime(date)
    await page.getByTestId('tab-today').click()
    const png = await page.evaluate(seed=>{
      const c=document.createElement('canvas');c.width=c.height=240; const x=c.getContext('2d'), im=x.createImageData(240,240)
      let k=seed+1;for(let i=0;i<im.data.length;i+=4){for(let j=0;j<3;j++){k=(Math.imul(k,1664525)+1013904223)>>>0;im.data[i+j]=k>>>24}im.data[i+3]=255}x.putImageData(im,0,0)
      x.fillStyle='#ff00ff';x.fillRect(0,0,240,24);x.fillStyle='#000';x.font='bold 14px sans-serif';x.fillText('SYNTHETIC '+seed,4,17);return c.toDataURL().split(',')[1]
    }, n)
    originals.push(png)
    await page.getByTestId('photo-input-hard75').setInputFiles({name:`synthetic-${n}.png`,mimeType:'image/png',buffer:Buffer.from(png,'base64')})
    await page.waitForFunction(({day,count})=>!!document.querySelector('[data-testid="storage-error"]')||Object.keys(JSON.parse(localStorage.getItem('challenges.photos.v2')??'{}')).length===count,{day:date.toISOString().slice(0,10),count:n+1})
    const raw=await page.evaluate(()=>({state:JSON.parse(localStorage.getItem('challenges.v2')).state,photos:JSON.parse(localStorage.getItem('challenges.photos.v2')??'{}'),error:document.querySelector('[data-testid="storage-error"]')?.textContent}))
    report.uploads.push({day:n+1,photoCount:Object.keys(raw.photos).length,encodedBytes:JSON.stringify(raw.photos).length,error:raw.error??null})
    if(raw.error){report.failureDay=n+1;const exported=await backup(page);assert.deepEqual(exported.state,raw.state);assert.deepEqual(exported.photos,raw.photos);report.checks.push('failure preserves export');await page.getByTestId('tab-today').click();await page.getByTestId('add-goal-btn').click();await page.getByTestId('goal-name-input').fill('After capacity failure');await page.getByTestId('goal-save').click();report.goalAfterFailure=await page.getByRole('dialog').count();await page.keyboard.press('Escape');await page.reload();assert.deepEqual((await backup(page)).photos,raw.photos);report.checks.push('reload fidelity');break}
  }
  // Grow a valid 75-day archive from real compressed uploads; repeat fixtures only.
  const saved=await backup(page), inst=Object.values(saved.state.instances)[0], entries=Object.values(saved.photos)
  inst.archived=true;inst.days={};saved.photos={}
  for(let n=0;n<75;n++){const date=new Date(Date.UTC(2026,0,1+n)).toISOString().slice(0,10);inst.days[date]={photo:{done:true}};saved.photos[`${inst.id}:${date}`]=entries[n%entries.length]}
  report.archiveBytes=JSON.stringify(saved.photos).length
  const fresh=await browser.newContext({timezoneId:'UTC',reducedMotion:'reduce'}), p=await fresh.newPage();p.on('dialog',d=>d.accept());await p.goto(origin);await restore(p,saved)
  const restored=await backup(p);assert.deepEqual(restored.state,saved.state);assert.deepEqual(restored.photos,saved.photos);report.checks.push('75-day archive restores into empty origin')
  await settings(p);await p.getByRole('button',{name:'Delete',exact:true}).click();await p.waitForTimeout(300)
  report.deleteError=await p.getByTestId('storage-error').textContent().catch(()=>null)
  if(report.deleteError){assert.deepEqual((await backup(p)).photos,saved.photos);report.checks.push('failed delete preserves/exportable');await p.reload();assert.deepEqual((await backup(p)).photos,saved.photos)}
  await fresh.close();await ctx.close()
} finally {
  mkdirSync('.smoke',{recursive:true});writeFileSync('.smoke/photo-capacity-baseline.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));await browser.close();server.kill()
}
