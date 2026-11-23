// Production UI with synthetic images; deterministic transaction/decode holds only.
import assert from 'node:assert/strict'
import {execFileSync,spawn} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {snapshot,settled} from './browser-storage.mjs'
execFileSync('npm',['run','build'],{stdio:'pipe'})
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4180','--strictPort'])
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN??'/usr/bin/chromium'})
let failures=0
try {
 for(let i=0;i<100;i++){try{if((await fetch('http://127.0.0.1:4180')).ok)break}catch{} await new Promise(r=>setTimeout(r,100))}
 for(const mode of ['queue-midnight','same-day','stale-diet','stale-water','stale-rest','stale-goal','stale-photo','restart','restore']){
 const ctx=await browser.newContext({timezoneId:'UTC',reducedMotion:'reduce'});const p=await ctx.newPage();p.on('dialog',d=>d.accept())
 try{
 await p.clock.setFixedTime(new Date('2026-01-01T12:00:00Z'));await p.goto('http://127.0.0.1:4180');await settled(p)
 for(const type of ['hard75','soft75']){await p.getByTestId('tab-explore').click();await p.getByTestId('explore-card-'+type).click();await p.getByTestId('start-'+type).click()}
 await p.getByTestId('add-goal-btn').click();await p.getByTestId('goal-name-input').fill('Synthetic daily goal');await p.getByTestId('goal-save').click();await p.getByRole('dialog').waitFor({state:'detached'})
 const before=await snapshot(p),goal=before.state.goals[0].id
 const png=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=c.height=20;c.getContext('2d').fillRect(0,0,20,20);return c.toDataURL().split(',')[1]})
 const file={name:'synthetic.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')}
 const controls={diet:()=>p.getByTestId('task-hard75-diet').click(),water:()=>p.getByTestId('counter-plus-hard75-water').click(),rest:()=>p.getByTestId('rest-soft75').click(),goal:()=>p.getByTestId('goal-toggle-'+goal).click(),photo:()=>p.getByTestId('photo-input-hard75').setInputFiles(file)}
 if(mode==='restart'||mode==='restore'){
 await p.evaluate(()=>{const put=IDBObjectStore.prototype.put;let once=true;IDBObjectStore.prototype.put=function(v,k){const r=put.call(this,v,k);if(once&&k==='meta'){once=false;r.addEventListener('success',()=>{window.held=true;const keep=()=>{if(window.releaseHold)return;const q=this.get('meta');q.onsuccess=keep};keep()})}return r}})
 if(mode==='restart'){await p.getByTestId('open-detail-hard75').click();await p.getByTestId('detail-restart').click()}
 else{await p.getByTestId('tab-settings').click();await p.getByTestId('import-input').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'challenge-app-backup',version:2,...before}))})}
 await p.waitForFunction(()=>window.held);await p.getByTestId('tab-today').click();await controls.diet();await controls.water();
 if(mode==='restore'){await controls.rest();await controls.goal()}
 await p.evaluate(()=>window.releaseHold=true)
 }else if(!mode.startsWith('stale')){
 await p.evaluate(()=>{const Native=window.Image;window.Image=function(){const img=new Native();Object.defineProperty(img,'onload',{set(fn){img.addEventListener('load',()=>{window.releasePhoto=()=>fn.call(img);window.held=true},{once:true})}});return img}})
 await controls.photo();await p.waitForFunction(()=>window.held)
 await controls.diet();await controls.water();await controls.water();await controls.rest();await controls.goal()
 if(mode==='queue-midnight')await p.clock.setFixedTime(new Date('2026-01-02T12:00:00Z'))
 await p.evaluate(()=>window.releasePhoto())
 }else{await p.clock.setFixedTime(new Date('2026-01-02T12:00:00Z'));await controls[mode.slice(6)]()}
 if(mode!=='same-day')await p.getByTestId('toast').filter({hasText:/Progress changed/}).first().waitFor()
 // Export is queued behind mutations; inspect exact durable result, not a timer guess.
 await p.getByTestId('tab-settings').click();const download=p.waitForEvent('download');await p.getByTestId('export-btn').click();const out=JSON.parse(readFileSync(await (await download).path(),'utf8'));const saved=await snapshot(p)
 assert.deepEqual({state:out.state,photos:out.photos},saved)
 await p.reload();await settled(p);assert.deepEqual(await snapshot(p),saved)
 if(mode==='same-day'){
 const hard=Object.values(saved.state.instances).find(i=>i.defId==='hard75'),soft=Object.values(saved.state.instances).find(i=>i.defId==='soft75')
 assert.equal(hard.days['2026-01-01'].diet.done,true);assert.equal(hard.days['2026-01-01'].water.count,16);assert.equal(hard.days['2026-01-01'].photo.done,true);assert.equal(soft.days['2026-01-01'].workout.rest,true);assert.equal(saved.state.goals[0].days['2026-01-01'],true)
 }else assert.deepEqual(saved,before)
 console.log('PASS',mode)
 }catch(e){failures++;console.error('FAIL',mode,e.message)}finally{await ctx.close()}
 }
 console.log('Chromium',browser.version(),'failures',failures)
}finally{await browser.close();server.kill()}
if(failures)process.exitCode=1
