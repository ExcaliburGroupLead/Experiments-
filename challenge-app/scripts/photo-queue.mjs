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
 for(const mode of (process.env.CANVAS_ONLY ? [] : ['same-day','queued-midnight','decode-midnight','same-day-restart','same-id-restore','queued-midnight-existing'])){
 const ctx=await browser.newContext({timezoneId:'UTC',reducedMotion:'reduce'});const p=await ctx.newPage();p.on('dialog',d=>d.accept())
 try{
 await p.clock.setFixedTime(new Date('2026-01-01T23:59:00Z'));await p.goto('http://127.0.0.1:4180');await settled(p)
 await p.getByTestId('go-explore').click();await p.getByTestId('explore-card-hard75').click();await p.getByTestId('start-hard75').click();await p.getByTestId('photo-input-hard75').waitFor()
 const png=await p.evaluate(mode=>{const c=document.createElement('canvas');c.width=c.height=40;const x=c.getContext('2d');x.fillStyle=mode==='same-day'?'#fc00ed':'#0055ff';x.fillRect(0,0,40,40);x.fillStyle='#00ff00';x.fillRect(0,0,20,20);return c.toDataURL().split(',')[1]},mode)
 if(mode==='queued-midnight-existing'){
 const initial=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=c.height=40;const x=c.getContext('2d');x.fillStyle='#ff0000';x.fillRect(0,0,40,40);return c.toDataURL().split(',')[1]})
 await p.getByTestId('photo-input-hard75').setInputFiles({name:'prior-red.png',mimeType:'image/png',buffer:Buffer.from(initial,'base64')})
 await p.waitForFunction(()=>document.querySelector('[data-testid="task-hard75-photo-toggle"]')?.getAttribute('aria-pressed')==='true')
 }
 const before=await snapshot(p);const id=Object.keys(before.state.instances)[0]
 if(mode==='decode-midnight'){
 await p.evaluate(()=>{const Native=window.Image;window.Image=function(){const img=new Native();Object.defineProperty(img,'onload',{set(fn){img.addEventListener('load',()=>{window.releasePhoto=()=>fn.call(img);window.held=true},{once:true})}});return img}})
 }else{
 await p.evaluate(()=>{const put=IDBObjectStore.prototype.put;let once=true;IDBObjectStore.prototype.put=function(v,k){const r=put.call(this,v,k);if(once&&k==='meta'){once=false;r.addEventListener('success',()=>{window.held=true;const keep=()=>{if(window.releaseHold)return;const q=this.get('meta');q.onsuccess=keep};keep()})}return r}})
 if(mode==='same-day-restart'){await p.getByTestId('open-detail-hard75').click();await p.getByTestId('detail-restart').click();await p.getByTestId('tab-today').click()}
 else if(mode==='same-id-restore'){
 await p.getByTestId('tab-settings').click();await p.getByTestId('import-input').setInputFiles({name:'synthetic-restore.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'challenge-app-backup',version:2,...before}))})
 }else await p.getByTestId('counter-plus-hard75-water').click()
 await p.waitForFunction(()=>window.held)
 if(mode==='same-id-restore')await p.getByTestId('tab-today').click()
 }
 await p.getByTestId('photo-input-hard75').setInputFiles({name:mode+'.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')})
 if(mode==='decode-midnight')await p.waitForFunction(()=>window.held)
 if(mode.includes('midnight'))await p.clock.setFixedTime(new Date('2026-01-02T00:01:00Z'))
 await p.evaluate(()=>{window.releaseHold=true;window.releasePhoto?.()})
 if(mode==='same-day')await p.waitForFunction(()=>document.querySelector('[data-testid="task-hard75-photo-toggle"]')?.getAttribute('aria-pressed')==='true')
 else await p.getByTestId('toast').filter({hasText:/Progress changed.*photo/}).waitFor({timeout:5000})
 await p.getByTestId('tab-settings').click();const download=p.waitForEvent('download');await p.getByTestId('export-btn').click();const out=JSON.parse(readFileSync(await (await download).path(),'utf8'));const saved=await snapshot(p)
 assert.deepEqual({state:out.state,photos:out.photos},saved)
 if(mode==='same-day'){assert.deepEqual(Object.keys(saved.photos),[id+':2026-01-01']);assert.equal(saved.state.instances[id].days['2026-01-01'].photo.done,true);assert.equal(saved.state.counters.tasksCompleted,1);const expected=await p.evaluate(async png=>{const img=new Image();img.src='data:image/png;base64,'+png;await img.decode();const c=document.createElement('canvas');c.width=c.height=40;c.getContext('2d').drawImage(img,0,0);return c.toDataURL('image/jpeg',0.7)},png);assert.equal(Object.values(saved.photos)[0],expected)}
 else if(mode==='queued-midnight-existing'){assert.deepEqual(saved.photos,before.photos);assert.equal(saved.state.instances[id].days['2026-01-01'].photo.done,true);assert.ok(!saved.state.instances[id].days['2026-01-02']?.photo?.done);assert.equal(saved.state.counters.tasksCompleted,1)}
 else {assert.deepEqual(saved.photos,{});assert.equal(saved.state.counters.tasksCompleted,0);for(const day of Object.values(saved.state.instances[id].days))assert.ok(!day.photo?.done)}
 await p.reload();await settled(p);assert.deepEqual(await snapshot(p),saved)
 console.log('PASS',mode,JSON.stringify({keys:Object.keys(saved.photos),days:saved.state.instances[id].days,counters:saved.state.counters}))
 }catch(e){failures++;console.error('FAIL',mode,e.message);const s=await snapshot(p);console.error(JSON.stringify({state:s.state,photoKeys:Object.keys(s.photos)}))}finally{await ctx.close()}
 }
 for(const mode of ['missing-context','draw-failure','canvas-preparation','encoding-failure']){
 const ctx=await browser.newContext({timezoneId:'UTC',reducedMotion:'reduce'}),p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message))
 try{
 await p.goto('http://127.0.0.1:4180');await settled(p);await p.getByTestId('go-explore').click();await p.getByTestId('explore-card-hard75').click();await p.getByTestId('start-hard75').click()
 const images=await p.evaluate(()=>['#ff0000','#0000ff'].map(color=>{const c=document.createElement('canvas');c.width=c.height=40;const x=c.getContext('2d');x.fillStyle=color;x.fillRect(0,0,40,40);return c.toDataURL().split(',')[1]}))
 const upload=png=>p.getByTestId('photo-input-hard75').setInputFiles({name:'synthetic.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')})
 await upload(images[0]);await p.waitForFunction(()=>document.querySelector('[data-testid="task-hard75-photo-toggle"]')?.getAttribute('aria-pressed')==='true');const before=await snapshot(p)
 await p.evaluate(mode=>{
 const create=URL.createObjectURL,revoke=URL.revokeObjectURL;window.photoURLs=[];window.revoked=[]
 URL.createObjectURL=function(value){const url=create.call(this,value);if(value instanceof File)window.photoURLs.push(url);return url};URL.revokeObjectURL=function(url){if(window.photoURLs.includes(url))window.revoked.push(url);return revoke.call(this,url)}
 const context=HTMLCanvasElement.prototype.getContext,draw=CanvasRenderingContext2D.prototype.drawImage,encode=HTMLCanvasElement.prototype.toDataURL,element=document.createElement
 window.undoCanvas=()=>{HTMLCanvasElement.prototype.getContext=context;CanvasRenderingContext2D.prototype.drawImage=draw;HTMLCanvasElement.prototype.toDataURL=encode;document.createElement=element}
 if(mode==='missing-context')HTMLCanvasElement.prototype.getContext=function(){return null}
 if(mode==='draw-failure')CanvasRenderingContext2D.prototype.drawImage=function(){throw new Error('Injected draw failure')}
 if(mode==='encoding-failure')HTMLCanvasElement.prototype.toDataURL=function(){throw new Error('Injected encoding failure')}
 if(mode==='canvas-preparation')document.createElement=function(name,...args){if(name==='canvas')throw new Error('Injected canvas preparation failure');return element.call(this,name,...args)}
 },mode)
 await upload(images[1]);await p.getByTestId('toast').filter({hasText:'Could not read that image. Please try another photo.'}).waitFor({timeout:4000})
 assert.deepEqual(await snapshot(p),before);assert.deepEqual(await p.evaluate(()=>window.revoked),await p.evaluate(()=>window.photoURLs));assert.equal(await p.evaluate(()=>window.photoURLs.length),1);assert.deepEqual(errors,[])
 await p.evaluate(()=>window.undoCanvas());await p.getByTestId('task-hard75-diet').click();await p.getByTestId('task-hard75-diet').getAttribute('aria-pressed');await p.waitForFunction(()=>document.querySelector('[data-testid="task-hard75-diet"]')?.getAttribute('aria-pressed')==='true')
 const after=await snapshot(p);assert.deepEqual(after.photos,before.photos)
 await p.getByTestId('tab-settings').click();const pending=p.waitForEvent('download');await p.getByTestId('export-btn').click();const exported=JSON.parse(readFileSync(await(await pending).path(),'utf8'));assert.deepEqual({state:exported.state,photos:exported.photos},after)
 await p.getByTestId('tab-today').click();await upload(images[1]);await p.waitForFunction(()=>window.photoURLs.length===2&&window.revoked.length===2)
 // Export queues behind the retry's commit, giving an acknowledged snapshot.
 await p.getByTestId('tab-settings').click();const retryDownload=p.waitForEvent('download');await p.getByTestId('export-btn').click();const retry=JSON.parse(readFileSync(await(await retryDownload).path(),'utf8'));assert.notDeepEqual(retry.photos,before.photos);assert.deepEqual(retry.state,after.state);assert.deepEqual(await p.evaluate(()=>window.revoked),await p.evaluate(()=>window.photoURLs));assert.deepEqual(errors,[])
 await p.reload();await settled(p);assert.deepEqual(await snapshot(p),{state:retry.state,photos:retry.photos});console.log('PASS',mode,'prior bytes preserved; later save/export/retry/reload and URL cleanup passed')
 }catch(e){failures++;console.error('FAIL',mode,e.message,'pageerrors',errors,'urls',await p.evaluate(()=>({created:window.photoURLs?.length,revoked:window.revoked?.length})))}finally{await ctx.close()}
 }
 console.log('Chromium',browser.version(),'failures',failures)
}finally{await browser.close();server.kill()}
if(failures)process.exitCode=1
