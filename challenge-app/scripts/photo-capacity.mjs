// Real Chromium quota baseline; synthetic images enter through the UI compressor.
import { chromium } from 'playwright-core'
import { execFileSync, spawn } from 'node:child_process'
import { readFileSync, writeFileSync, mkdirSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { CapacityFixture } from './capacity-fixture.mjs'
import assert from 'node:assert/strict'
import { snapshot, settled } from './browser-storage.mjs'
const fixtureEnabled = process.env.CAPACITY_FIXTURE === '1'
const fixtureRoot = '.smoke/capacity-fixtures'
if(fixtureEnabled)execFileSync('git',['check-ignore','--quiet',fixtureRoot+'/probe'])
const fixture = fixtureEnabled ? new CapacityFixture(fixtureRoot) : null
const sourceCommit = execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
const sourceDirty = !!execFileSync('git',['status','--porcelain'],{encoding:'utf8'}).trim()
execFileSync('npm', ['run', 'build'], { stdio: 'inherit' })
const buildHash=createHash('sha256')
for(const name of readdirSync('dist',{recursive:true}).sort()){
  try{const bytes=readFileSync(join('dist',name));buildHash.update(name).update('\0').update(bytes).update('\0')}catch(error){if(error.code!=='EISDIR')throw error}
}
const buildSha256=buildHash.digest('hex')
let transferServer
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', '4179', '--strictPort'], { stdio: 'pipe' })
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN ?? '/usr/bin/chromium' })
const origin = 'http://127.0.0.1:4179'
const report = { browser: browser.version(), mode: 'IndexedDB', sourceCommit, sourceDirty, buildSha256, fixtureRequested:fixtureEnabled, uploads: [], checks: [] }
async function settings(page) { await settled(page); await page.getByTestId('tab-settings').click(); try { await page.getByTestId('export-btn').waitFor() } catch(error) { console.log('SETTINGS FAILURE',await page.locator('body').innerText());await page.screenshot({path:'.smoke/photo-capacity-failure.png'});throw error } }
async function backup(page, capture = false) {
  await settings(page); const pending = page.waitForEvent('download'); await page.getByTestId('export-btn').click()
  const file = await pending
  if(capture && fixture)await fixture.capture(file)
  return JSON.parse(readFileSync(await file.path(), 'utf8'))
}
async function restore(page, data) {
  await settings(page)
  await page.waitForFunction(()=>document.querySelectorAll('[data-testid="toast"]').length===0)
  await page.getByTestId('import-input').setInputFiles({ name: 'synthetic.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data)) })
  await page.getByTestId('toast').filter({ hasText: /Backup restored|not saved|could not/ }).waitFor()
}
try {
  for (let n=0; n<100; n++) { try { if((await fetch(origin)).ok)break }catch{} await new Promise(r=>setTimeout(r,100)) }
  const ctx = await browser.newContext({ timezoneId:'UTC', reducedMotion:'reduce' })
  const page = await ctx.newPage(); page.on('dialog', d=>d.accept())
  await page.clock.setFixedTime(new Date('2026-01-01T12:00:00Z'))
  await page.goto(origin); await settled(page); await page.getByTestId('go-explore').click(); await page.getByTestId('explore-card-hard75').click(); await page.getByTestId('start-hard75').click()
  const originals = []
  for(let n=0;n<75;n++) {
    const date = new Date(Date.UTC(2026,0,1+n,12)); await page.clock.setFixedTime(date); await page.evaluate(()=>document.dispatchEvent(new Event("visibilitychange")))
    await page.getByTestId('tab-today').click()
    const png = await page.evaluate(seed=>{
      const c=document.createElement('canvas');c.width=c.height=240; const x=c.getContext('2d'), im=x.createImageData(240,240)
      let k=seed+1;for(let i=0;i<im.data.length;i+=4){for(let j=0;j<3;j++){k=(Math.imul(k,1664525)+1013904223)>>>0;im.data[i+j]=k>>>24}im.data[i+3]=255}x.putImageData(im,0,0)
      x.fillStyle='#ff00ff';x.fillRect(0,0,240,24);x.fillStyle='#000';x.font='bold 14px sans-serif';x.fillText('SYNTHETIC '+seed,4,17);return c.toDataURL().split(',')[1]
    }, n)
    originals.push(png)
    await page.getByTestId('photo-input-hard75').setInputFiles({name:`synthetic-${n}.png`,mimeType:'image/png',buffer:Buffer.from(png,'base64')})
    for(let wait=0;wait<100;wait++) { const saved=await snapshot(page); if(Object.keys(saved.photos).length===n+1 || await page.getByTestId('storage-error').count()) break; await page.waitForTimeout(50) }
    const raw={...await snapshot(page),error:await page.getByTestId('storage-error').textContent({timeout:100}).catch(()=>null)}
    if((n+1)%25===0)console.log('First round uploaded',n+1)
    report.uploads.push({day:n+1,photoCount:Object.keys(raw.photos).length,encodedBytes:JSON.stringify(raw.photos).length,error:raw.error??null})
    if(raw.error){report.failureDay=n+1;const exported=await backup(page);assert.deepEqual(exported.state,raw.state);assert.deepEqual(exported.photos,raw.photos);report.checks.push('failure preserves export');await page.getByTestId('tab-today').click();await page.getByTestId('add-goal-btn').click();await page.getByTestId('goal-name-input').fill('After capacity failure');await page.getByTestId('goal-save').click();report.goalAfterFailure=await page.getByRole('dialog').count();await page.keyboard.press('Escape');await page.reload();assert.deepEqual((await backup(page)).photos,raw.photos);report.checks.push('reload fidelity');break}
  }
  // Grow a valid 75-day archive from real compressed uploads; repeat fixtures only.
  await page.getByTestId('tab-today').click();await page.getByTestId('open-detail-hard75').click();await page.getByTestId('detail-archive').click();await page.getByTestId('empty-hero').waitFor()
  const saved=await backup(page), inst=Object.values(saved.state.instances)[0], entries=Object.values(saved.photos)
  inst.archived=true;inst.days={};saved.photos={}
  for(let n=0;n<75;n++){const date=new Date(Date.UTC(2026,0,1+n)).toISOString().slice(0,10);inst.days[date]={photo:{done:true}};saved.photos[`${inst.id}:${date}`]=entries[n%entries.length]}
  assert.equal(report.failureDay,undefined); assert.equal(entries.length,75); report.archiveBytes=JSON.stringify(saved.photos).length
  const fresh=await browser.newContext({timezoneId:'UTC',reducedMotion:'reduce'}), p=await fresh.newPage();await p.clock.setFixedTime(new Date('2026-06-01T12:00:00Z'));p.on('dialog',d=>d.accept());await p.goto(origin);await settled(p);await restore(p,saved)
  const restored=await backup(p);assert.deepEqual(restored.state,saved.state);assert.deepEqual(restored.photos,saved.photos);report.checks.push('75-day archive restores into empty origin')
  await settings(p);await p.getByRole('button',{name:/^Delete — 75 Hard/}).click();await p.getByTestId('empty-hero').waitFor()
  report.deleteError=await p.getByTestId('storage-error').textContent({timeout:100}).catch(()=>null); assert.equal(report.deleteError,null); assert.equal(Object.keys((await snapshot(p)).photos).length,0); report.checks.push('75-photo Settings delete succeeds')
  if(report.deleteError){assert.deepEqual((await backup(p)).photos,saved.photos);report.checks.push('failed delete preserves/exportable');await p.reload();assert.deepEqual((await backup(p)).photos,saved.photos)}
  await restore(p,saved)
  assert.deepEqual(await snapshot(p),{state:saved.state,photos:saved.photos})
  await p.getByTestId('tab-explore').click();await p.getByTestId('explore-card-hard75').click();await p.getByTestId('start-hard75').click()
  // Second round, 75 distinct real uploads. Existing archived map stays intact.
  const secondStart=await p.evaluate(()=>new Date().toISOString().slice(0,10))
  for(let n=0;n<75;n++) {
    const date=new Date(secondStart+'T12:00:00Z');date.setUTCDate(date.getUTCDate()+n);await p.clock.setFixedTime(date);await p.evaluate(()=>document.dispatchEvent(new Event("visibilitychange")))
    await p.getByTestId('photo-input-hard75').setInputFiles({name:`second-${n}.png`,mimeType:'image/png',buffer:Buffer.from(originals[n],'base64')})
    for(let wait=0;wait<100;wait++){if(Object.keys((await snapshot(p)).photos).length===76+n)break;await p.waitForTimeout(50)}
    assert.equal(Object.keys((await snapshot(p)).photos).length,76+n)
    if((n+1)%25===0)console.log('Second round uploaded',n+1)
  }
  const both=await backup(p, true);report.twoRoundBytes=JSON.stringify(both.photos).length
  for(const [key,value] of Object.entries(saved.photos))assert.equal(both.photos[key],value)
  await p.reload();await settled(p);assert.deepEqual(await snapshot(p),{state:both.state,photos:both.photos})
  await restore(p,both);assert.deepEqual(await snapshot(p),{state:both.state,photos:both.photos});report.checks.push('150 real compressed photos: retained archive + second round, reload and replacement restore')
  await settings(p);await p.getByTestId('erase-btn').click();await p.getByTestId('empty-hero').waitFor();await p.reload();await settled(p)
  const erased=await backup(p);assert.deepEqual(erased.photos,{});assert.deepEqual(erased.state.instances,{})
  report.checks.push('erase 150-photo state survives reload with empty backup')
  const upgrade=await browser.newContext({timezoneId:'UTC',reducedMotion:'reduce'})
  await upgrade.addInitScript(data=>{if(sessionStorage.getItem('seeded'))return;localStorage.setItem('challenges.v2',JSON.stringify({state:data.state,version:2}));localStorage.setItem('challenges.photos.v2',JSON.stringify(data.photos));sessionStorage.setItem('seeded','yes')},saved)
  const u=await upgrade.newPage();u.on('dialog',d=>d.accept());await u.goto(origin);await settled(u);assert.deepEqual(await snapshot(u),{state:saved.state,photos:saved.photos})
  assert.equal(await u.evaluate(()=>localStorage.getItem('challenges.photos.v2')),null)
  await u.reload();await settled(u);const upgraded=await backup(u);assert.deepEqual({state:upgraded.state,photos:upgraded.photos},{state:saved.state,photos:saved.photos})
  await settings(u);await u.getByRole('button',{name:/^Delete — 75 Hard/}).click();await u.getByTestId('empty-hero').waitFor();assert.deepEqual((await snapshot(u)).photos,{})
  report.checks.push('large legacy 75-photo archive upgrades, exports/reloads exactly, then deletes')
  await upgrade.close();await fresh.close();await ctx.close()
  if(fixture){
    // Every capacity assertion above has passed. Verify the saved UI file itself
    // at a new origin, not a JSON reconstruction or the source browser's storage.
    const transferOrigin='http://127.0.0.1:4192'
    transferServer=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4192','--strictPort'],{stdio:'pipe'})
    for(let n=0;;n++){try{if((await fetch(transferOrigin)).ok)break}catch{}if(n>100)throw Error('Transfer preview unavailable');await new Promise(r=>setTimeout(r,100))}
    report.fixture=await fixture.verifyAndPublish(async path=>{
      const transfer=await browser.newContext({timezoneId:'UTC',reducedMotion:'reduce'})
      try{
        const t=await transfer.newPage();let confirmations=0;t.on('dialog',d=>{confirmations++;void d.accept()})
        await t.goto(transferOrigin);await settled(t)
        const empty=await snapshot(t);assert.equal(Object.keys(empty.state?.instances??{}).length,0);assert.deepEqual(empty.photos,{})
        await settings(t);await t.getByTestId('import-input').setInputFiles(path)
        await t.getByTestId('toast').filter({hasText:'Backup restored'}).waitFor();assert.equal(confirmations,1)
        await t.reload();await settled(t)
        const expected={state:both.state,photos:both.photos};assert.equal(Object.keys(both.photos).length,150);assert.deepEqual(await snapshot(t),expected)
        const reexported=await backup(t);assert.deepEqual({state:reexported.state,photos:reexported.photos},expected)
        // Saved byte stream is still exactly the file parsed from the UI download.
        const savedFile=JSON.parse(readFileSync(path,'utf8'));assert.deepEqual(savedFile,both)
        report.checks.push('exact saved Settings download imports on separate empty origin: 150 photos, exact reload and re-export')
        return {sourceCommit,sourceDirty,buildSha256,browser:browser.version(),photoCount:150,encodedPhotoMapBytes:Buffer.byteLength(JSON.stringify(both.photos)),sourceOrigin:origin,verifiedOrigin:transferOrigin,checks:[...report.checks]}
      }finally{await transfer.close()}
    })
    console.log('VERIFIED FIXTURE',JSON.stringify(report.fixture))
  }
} finally {
  fixture?.close();transferServer?.kill()
  mkdirSync('.smoke',{recursive:true});writeFileSync('.smoke/photo-capacity-idb.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));await browser.close();server.kill()
}
