// Real Chromium filechooser events, synthetic images/clock; not physical Camera/Files.
import assert from 'node:assert/strict'
import {execFileSync,spawn} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {snapshot,settled} from './browser-storage.mjs'
execFileSync('npm',['run','build'],{stdio:'pipe'})
const origin='http://127.0.0.1:4187'
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4187','--strictPort'])
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN??'/usr/bin/chromium'})
try{
 for(let i=0;;i++){try{if((await fetch(origin)).ok)break}catch{}if(i>100)throw Error('preview unavailable');await new Promise(r=>setTimeout(r,50))}
 const ctx=await browser.newContext({timezoneId:'UTC',reducedMotion:'reduce'}),p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message))
 await p.clock.install({time:new Date('2026-01-01T23:55:00Z')});await p.goto(origin);await settled(p)
 await p.getByTestId('tab-explore').click();await p.getByTestId('explore-card-hard75').click();await p.getByTestId('start-hard75').click();await p.getByTestId('section-hard75').waitFor()
 for(const task of ['diet','workout1','workout2','read'])await p.getByTestId('task-hard75-'+task).click()
 for(let i=0;i<16;i++)await p.getByTestId('counter-plus-hard75-water').click()
 const file=async(color,name)=>({name:name+'.png',mimeType:'image/png',buffer:Buffer.from(await p.evaluate(({color,name})=>{const c=document.createElement('canvas');c.width=320;c.height=180;const x=c.getContext('2d');x.fillStyle=color;x.fillRect(0,0,320,180);x.fillStyle='#000';x.font='bold 20px sans-serif';x.fillText('SYNTHETIC '+name,10,90);return c.toDataURL().split(',')[1]},{color,name}),'base64')})
 const original=await file('#ff00ff','DAY ONE'),replacement=await file('#00ffff','NEW PHOTO')
 const input=p.getByTestId('photo-input-hard75')
 const chooser=async(keyboard=false)=>{const event=p.waitForEvent('filechooser');if(keyboard){await input.focus();await p.keyboard.press('Enter')}else await input.locator('..').click();return event}
 const backup=async()=>{await p.getByTestId('tab-settings').click();const event=p.waitForEvent('download');await p.getByTestId('export-btn').click();const out=JSON.parse(readFileSync(await(await event).path(),'utf8'));return {state:out.state,photos:out.photos}}
 await(await chooser()).setFiles(original);const before=await backup();assert.equal(Object.keys(before.photos).length,1)
 const id=Object.keys(before.state.instances)[0]
 // Actual key format is discovered from the exported original instead of assumed.
 const oldKey=Object.keys(before.photos)[0]
 await p.getByTestId('tab-today').click();assert.match(await p.getByTestId('day-pill-hard75').innerText(),/DAY\s+1\s*\/ 75/)
 const pending=await chooser()
 await p.clock.fastForward(Date.parse('2026-01-02T00:00:03Z')-await p.evaluate(()=>Date.now()))
 await p.getByText('January 2',{exact:true}).waitFor();await p.getByTestId('day-pill-hard75').filter({hasText:/DAY\s*2\s*\/\s*75/}).waitFor()
 await pending.setFiles(replacement)
 if(process.env.CHOOSER_BASELINE){
  const out=await backup();assert.equal(out.state.instances[id].days['2026-01-02'].photo.done,true);assert.equal(Object.keys(out.photos).length,2);assert.equal(out.photos[oldKey],before.photos[oldKey]);console.log('REPRODUCED: day1 Add → filechooser event → clock rollover and rendered January2/Day2 → pending setFiles writes day2 photo')
 }else{
  await p.getByTestId('toast').filter({hasText:/Progress changed/}).waitFor();assert.deepEqual(await backup(),before)
  await p.getByTestId('tab-today').click()
  // Empty selection is a controllable chooser cancellation proxy, not an OS dialog dismissal.
  await(await chooser(true)).setFiles([])
  await(await chooser(true)).setFiles(replacement)
  const after=await backup();assert.equal(after.photos[oldKey],before.photos[oldKey]);assert.equal(Object.keys(after.photos).length,2)
  const newKey=Object.keys(after.photos).find(k=>k!==oldKey);assert.notEqual(after.photos[newKey],after.photos[oldKey]);assert.equal(after.state.instances[id].days['2026-01-02'].photo.done,true)
  assert.deepEqual(after.state.instances[id].days['2026-01-01'],before.state.instances[id].days['2026-01-01'])
  assert.deepEqual(Object.keys(after.state.instances[id].days['2026-01-02']),['photo'])
  await p.reload();await settled(p);assert.deepEqual(await snapshot(p),after);assert.deepEqual(await backup(),after)
  console.log('PASS chooser: rejected stale selection preserves exact prior snapshot; keyboard empty/reopen retry attaches only day2; distinct bytes + day1 checks survive export/reload')
 }
 assert.deepEqual(errors,[]);console.log('Chromium',browser.version());await ctx.close()
}finally{await browser.close();server.kill()}
