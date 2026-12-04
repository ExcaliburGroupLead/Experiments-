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
 for(const mode of (process.env.REVISION_ONLY ? ['string-revision','nan-revision','revision-conflict','revision-overflow'] : ['version','read-abort','orphan-read-abort','partial','string-revision','nan-revision','revision-conflict','revision-overflow'])){
 const ctx=await browser.newContext({timezoneId:'UTC'}),p=await ctx.newPage();p.on('dialog',d=>d.accept())
 const records=()=>p.evaluate(async()=>{const db=await new Promise((r,j)=>{const q=indexedDB.open('challenge-tracker');q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error)});try{return await new Promise((r,j)=>{const t=db.transaction('snapshots'),s=t.objectStore('snapshots'),keys=s.getAllKeys(),values=s.getAll();t.oncomplete=()=>r({version:db.version,keys:keys.result,values:values.result});t.onabort=()=>j(t.error)})}finally{db.close()}})
 try{
 await p.goto('http://127.0.0.1:4180');await settled(p);await p.getByTestId('go-explore').click();await p.getByTestId('explore-card-hard75').click();await p.getByTestId('start-hard75').click();await p.getByTestId('counter-plus-hard75-water').click()
 const png=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=c.height=20;const x=c.getContext('2d');x.fillStyle='#ff00ff';x.fillRect(0,0,20,20);return c.toDataURL().split(',')[1]});await p.getByTestId('photo-input-hard75').setInputFiles({name:'synthetic.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')});await p.waitForFunction(()=>document.querySelector('[data-testid="task-hard75-photo-toggle"]')?.getAttribute('aria-pressed')==='true')
 await p.getByTestId('tab-settings').click();let d=p.waitForEvent('download');await p.getByTestId('export-btn').click();const portable=JSON.parse(readFileSync(await(await d).path(),'utf8'));assert.equal(Object.keys(portable.photos).length,1)
 if(mode.includes('revision')){
 const setRevision=value=>p.evaluate(async value=>{const db=await new Promise(r=>{const q=indexedDB.open('challenge-tracker');q.onsuccess=()=>r(q.result)});try{await new Promise((r,j)=>{const t=db.transaction('snapshots','readwrite'),s=t.objectStore('snapshots'),q=s.get('meta');q.onsuccess=()=>s.put({...q.result,revision:value},'meta');t.oncomplete=r;t.onabort=()=>j(t.error)})}finally{db.close()}},value)
 await setRevision(mode==='nan-revision'?NaN:mode==='revision-overflow'?Number.MAX_SAFE_INTEGER:'7')
 await p.reload();if(mode==='revision-overflow')await settled(p);else await p.getByTestId('storage-error').waitFor()
 if(mode==='revision-conflict')await setRevision('changed-after-hydration')
 const before=await records();await p.getByTestId('tab-settings').click();let confirmations=0;p.on('dialog',()=>confirmations++)
 await p.getByTestId('import-input').setInputFiles({name:'repair.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(portable))});await p.getByTestId('toast').filter({hasText:/restored|not|could|changed|revision/}).first().waitFor();assert.equal(confirmations,1)
 const after=await records(),meta=after.values[after.keys.indexOf('meta')]
 console.log(mode,'revision',meta.revision,'warning',await p.getByTestId('storage-error').allTextContents())
 if(mode==='revision-conflict'||mode==='revision-overflow'){
 assert.deepEqual(after,before);assert.match(await p.getByTestId('storage-error').innerText(),mode==='revision-conflict'?/another tab/:/revision/i)
 }else{
 assert.equal(typeof meta.revision,'number');assert.ok(Number.isSafeInteger(meta.revision)&&meta.revision>=1);assert.deepEqual(meta.state,portable.state);assert.deepEqual(after.values[after.keys.indexOf('photos')],portable.photos)
 await p.reload();await settled(p);assert.deepEqual(await snapshot(p),{state:portable.state,photos:portable.photos})
 await p.getByTestId('task-hard75-diet').click();await p.waitForFunction(()=>document.querySelector('[data-testid="task-hard75-diet"]')?.getAttribute('aria-pressed')==='true');const edited=await snapshot(p);assert.deepEqual(edited.photos,portable.photos);await p.reload();await settled(p);assert.deepEqual(await snapshot(p),edited)
 await p.getByTestId('tab-settings').click();d=p.waitForEvent('download');await p.getByTestId('export-btn').click();const out=JSON.parse(readFileSync(await(await d).path(),'utf8'));assert.deepEqual({state:out.state,photos:out.photos},edited)
 }
 console.log('PASS',mode);continue
 }
 const originalRecords=await records()
 if(mode==='version'||mode==='partial')await p.evaluate(async()=>{const db=await new Promise((r,j)=>{const q=indexedDB.open('challenge-tracker',2);q.onsuccess=()=>r(q.result);q.onerror=()=>j(q.error)});db.close()})
 if(mode==='partial')await p.evaluate(()=>localStorage.setItem('seventyFiveHard.v1','synthetic legacy remnant'))
 if(mode==='orphan-read-abort')await p.evaluate(async()=>{const db=await new Promise(r=>{const q=indexedDB.open('challenge-tracker');q.onsuccess=()=>r(q.result)});await new Promise(r=>{const t=db.transaction('snapshots','readwrite');t.objectStore('snapshots').delete('meta');t.oncomplete=r});db.close()})
 const before=await records(),local=await p.evaluate(()=>({...localStorage}))
 if(mode==='version'||mode==='partial'){assert.deepEqual(before.keys,originalRecords.keys);assert.deepEqual(before.values,originalRecords.values);assert.equal(before.version,2)}
 if(mode.includes('read-abort'))await ctx.addInitScript(()=>{const get=IDBObjectStore.prototype.get;IDBObjectStore.prototype.get=function(k){const r=get.call(this,k);if(k==='meta'&&this.transaction.mode==='readonly'&&!sessionStorage.getItem('injectedReadAbort')){sessionStorage.setItem('injectedReadAbort','yes');r.addEventListener('success',()=>this.transaction.abort())}return r}})
 await p.reload();await p.getByTestId('storage-error').waitFor();await p.getByTestId('tab-settings').click()
 let output=null
 if(process.env.BASELINE || mode==='partial'){d=p.waitForEvent('download');await p.getByTestId('export-btn').click();output=JSON.parse(readFileSync(await(await d).path(),'utf8'));console.log(mode,'export',JSON.stringify(output).slice(0,450))}
 else{assert.equal(await p.getByTestId('export-btn').isDisabled(),true);assert.match(await p.locator('body').innerText(),/could not be exported/)}
 if(!process.env.BASELINE&&mode==='partial'){assert.equal(output.activeSnapshotExported,false);assert.equal(output.format,'challenge-app-partial-recovery');assert.equal(output.legacy['seventyFiveHard.v1'],'synthetic legacy remnant');assert.match(await p.locator('body').innerText(),/partial/i)}
 await p.getByTestId('import-input').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(portable))});await p.getByTestId('toast').filter({hasText:/not|could|changed|restored/}).first().waitFor()
 await p.getByTestId('tab-settings').click();await p.getByTestId('erase-btn').click()
 // Any accepted erase transitions to Today; compare durable records directly.
 await p.waitForTimeout(300)
 const after=await records();if(process.env.BASELINE)console.log(mode,'records unchanged',JSON.stringify(before)===JSON.stringify(after));else{assert.deepEqual(after,before);assert.deepEqual(await p.evaluate(()=>({...localStorage})),local)}
 await p.reload();if(mode==='read-abort'){await settled(p);const saved=await snapshot(p);assert.deepEqual(saved.photos,portable.photos);assert.deepEqual(saved.state,portable.state)}else await p.getByTestId('storage-error').waitFor()
 if(!process.env.BASELINE&&mode==='orphan-read-abort'){
 await p.getByTestId('tab-settings').click();d=p.waitForEvent('download');await p.getByTestId('export-btn').click();const raw=JSON.parse(readFileSync(await(await d).path(),'utf8'));assert.equal(raw.format,'challenge-app-idb-recovery');assert.deepEqual(raw.raw.photos,portable.photos)
 await p.getByTestId('import-input').setInputFiles({name:'known-good.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(portable))});await p.getByTestId('toast').filter({hasText:/Backup restored/}).waitFor();await p.reload();await settled(p);assert.deepEqual(await snapshot(p),{state:portable.state,photos:portable.photos})
 }
 console.log('PASS',mode)
 }catch(e){failures++;console.error('FAIL',mode,e.stack)}finally{await ctx.close()}
 }
 console.log('Chromium',browser.version(),'failures',failures)
}finally{await browser.close();server.kill()}
if(failures)process.exitCode=1
