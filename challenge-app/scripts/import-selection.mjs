// Production Settings inputs; only decode/transaction timing is injected.
import assert from 'node:assert/strict'
import {execFileSync,spawn} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {snapshot,settled} from './browser-storage.mjs'
execFileSync('npm',['run','build'],{stdio:'pipe'})
const origin='http://127.0.0.1:4188',server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4188','--strictPort'])
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN??'/usr/bin/chromium'})
try{
 for(let i=0;;i++){try{if((await fetch(origin)).ok)break}catch{}if(i>100)throw Error('preview unavailable');await new Promise(r=>setTimeout(r,50))}
 for(const mode of (process.env.IMPORT_SELECTION_BASELINE?['valid-B','invalid-B','leave-legacy','leave-return']:['valid-B','invalid-B','leave-legacy','leave-return','atomic-exit','cancel-retry'])){
 const ctx=await browser.newContext({reducedMotion:'reduce'}),p=await ctx.newPage();const prompts=[];p.on('dialog',d=>{prompts.push(d.message());void (mode==='cancel-retry'&&prompts.length===1?d.dismiss():d.accept())})
 await p.goto(origin);await settled(p)
 const images=await p.evaluate(()=>['#ff00ff','#00ffff','#00ff00'].map(color=>{const c=document.createElement('canvas');c.width=c.height=40;const x=c.getContext('2d');x.fillStyle=color;x.fillRect(0,0,40,40);return c.toDataURL()}))
 await p.getByTestId('tab-explore').click();await p.getByTestId('explore-card-hard75').click();await p.getByTestId('start-hard75').click();await p.getByTestId('task-hard75-diet').click()
 await p.getByTestId('photo-input-hard75').setInputFiles({name:'original-green.png',mimeType:'image/png',buffer:Buffer.from(images[2].split(',')[1],'base64')})
 await p.waitForFunction(()=>document.querySelector('[data-testid="task-hard75-photo-toggle"]')?.getAttribute('aria-pressed')==='true')
 if(mode==='leave-legacy'){await p.getByTestId('open-detail-hard75').click();await p.getByTestId('detail-archive').click();await p.getByTestId('empty-hero').waitFor();prompts.length=0}

 await p.getByTestId('add-goal-btn').click();await p.getByTestId('goal-name-input').fill('Original destination');await p.getByTestId('goal-save').click();await p.getByRole('dialog').waitFor({state:'detached'})
 const before=await snapshot(p),date=before.state.goals[0].createdDate

 const make=(name,img)=>{const state=structuredClone(before.state);state.goals[0].name=name;state.instances={synthetic:{id:'synthetic',defId:'hard75',startDate:date,softMode:false,archived:false,finishCounted:false,days:{[date]:{photo:{done:true}}}}};return {format:'challenge-app-backup',version:2,state,photos:{['synthetic:'+date]:img}}}
 const A=mode==='leave-legacy'?{startDate:date,softMode:false,days:{[date]:{diet:true,photoDone:true,photo:images[0]}}}:make('Backup A',images[0]),B=make('Backup B',images[1])
 await p.getByTestId('toast').waitFor({state:'detached'})
 await p.evaluate(()=>{
  window.toasts=[];const seen=new WeakSet();new MutationObserver(()=>{for(const e of document.querySelectorAll('[data-testid=toast]'))if(!seen.has(e)){seen.add(e);window.toasts.push(e.textContent)}}).observe(document.body,{subtree:true,childList:true,characterData:true})
  window.reads=[];window.writes=[];window.sources=[]
  const read=FileReader.prototype.readAsText;FileReader.prototype.readAsText=function(file,...args){this.addEventListener('load',()=>window.reads.push(file.name));return read.call(this,file,...args)}
  const decode=HTMLImageElement.prototype.decode;let first=true;HTMLImageElement.prototype.decode=async function(){window.sources.push(this.src);await decode.call(this);if(first){first=false;window.held=true;await new Promise(r=>window.releaseDecode=r)}}
  const put=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(v,k){if(k==='meta')window.writes.push(v.state.goals[0]?.name);const r=put.call(this,v,k);if(k==='meta'&&window.holdCommit)r.addEventListener('success',()=>{window.commitHeld=true;const keep=()=>{if(window.releaseCommit)return;const q=this.get('meta');q.onsuccess=keep};keep()});return r}
 })
 const select=async(name,value)=>p.getByTestId('import-input').setInputFiles({name,mimeType:'application/json',buffer:Buffer.from(typeof value==='string'?value:JSON.stringify(value))})
 const exported=async()=>{await p.getByTestId('tab-settings').click();const e=p.waitForEvent('download');await p.getByTestId('export-btn').click();const out=JSON.parse(readFileSync(await(await e).path(),'utf8'));return {state:out.state,photos:out.photos}}
 await p.getByTestId('tab-settings').click();await select('A.json',A);await p.waitForFunction(()=>window.held&&window.reads.includes('A.json'))
 if(mode.endsWith('-B')){await select('B.json',mode==='invalid-B'?'{invalid':B);await p.waitForFunction(()=>window.reads.includes('B.json'))}
 else if(mode.startsWith('leave')){await p.getByTestId('tab-today').click();if(mode==='leave-return')await p.getByTestId('tab-settings').click()}
 if(mode==='atomic-exit')await p.evaluate(()=>window.holdCommit=true)
 await p.evaluate(()=>window.releaseDecode())
 if(mode==='atomic-exit'){await p.waitForFunction(()=>window.commitHeld);await p.getByTestId('tab-explore').click();await p.evaluate(()=>window.releaseCommit=true)}
 await p.getByText('Saving progress…',{exact:true}).waitFor({state:'detached'})
 if(mode==='atomic-exit')assert.equal(await p.getByTestId('tab-explore').getAttribute('aria-current'),'page')
 if(mode==='cancel-retry'){assert.deepEqual(await snapshot(p),before);await select('A.json',A);await p.getByTestId('toast').filter({hasText:'Backup restored'}).waitFor()}
 // Export uses the same durable queue, so completion is ordered behind imports.
 const out=await exported(),writes=await p.evaluate(()=>window.writes)
 if(process.env.IMPORT_SELECTION_BASELINE){
  if(mode==='valid-B'){assert.equal(prompts.length,1);assert.deepEqual(out,{state:A.state,photos:A.photos})}
  if(mode==='invalid-B'){assert.equal(prompts.length,1);assert.deepEqual(out,{state:A.state,photos:A.photos})}
  if(mode==='leave-legacy'){assert.equal(prompts.length,0);assert.equal(Object.keys(out.state.instances).length,Object.keys(before.state.instances).length+1)}
  if(mode==='leave-return'){assert.equal(prompts.length,1);assert.deepEqual(out,{state:A.state,photos:A.photos})}
  console.log('REPRODUCED',mode,'prompts',prompts,'writes',writes)
 }else{
  const restoredA=mode==='atomic-exit'||mode==='cancel-retry'
  const expected=mode==='valid-B'?{state:B.state,photos:B.photos}:restoredA?{state:A.state,photos:A.photos}:before
  assert.equal(prompts.length,mode==='cancel-retry'?2:mode==='valid-B'||mode==='atomic-exit'?1:0);assert.deepEqual(out,expected);assert.deepEqual(writes,mode==='valid-B'?['Backup B']:restoredA?['Backup A']:[])
  assert.deepEqual(await p.evaluate(()=>window.toasts),mode==='valid-B'?['Backup restored']:mode==='invalid-B'?["That file isn't a recognized backup"]:mode==='cancel-retry'?['Import canceled','Backup restored']:[])
  await p.reload();await settled(p);assert.deepEqual(await snapshot(p),expected);assert.deepEqual(await exported(),expected)
  console.log('PASS',mode,'prompts',prompts.length,'writes',writes,'exact export/reload')
 }
 await ctx.close()
 }
 console.log('Chromium',browser.version())
}finally{await browser.close();server.kill()}
