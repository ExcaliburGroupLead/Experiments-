// Production UI with synthetic images; deterministic transaction/decode holds only.
import assert from 'node:assert/strict'
import {execFileSync,spawn} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {browserName, requireTestBrowser, launchTestBrowser} from './test-browser.mjs'
import {snapshot,settled,fixture} from './browser-storage.mjs'
requireTestBrowser()
execFileSync('npm',['run','build'],{stdio:'pipe'})
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4180','--strictPort'])
const browser=await launchTestBrowser()
let failures=0
try {
 for(let i=0;i<100;i++){try{if((await fetch('http://127.0.0.1:4180')).ok)break}catch{} await new Promise(r=>setTimeout(r,100))}
 for(const mode of ['empty-v2','junk-v2','empty-legacy','valid-formats','valid-legacy','cancel','disk-recovery','raw-recovery']){
 const ctx=await browser.newContext(),p=await ctx.newPage();let confirmations=0;p.on('dialog',d=>{confirmations++;void (mode==='cancel'?d.dismiss():d.accept())})
 try{
 await p.goto('http://127.0.0.1:4180');await settled(p);await p.getByTestId('go-explore').click();await p.getByTestId('explore-card-hard75').click();await p.getByTestId('start-hard75').click();await p.getByTestId('task-hard75-diet').click()
 await p.getByTestId('add-goal-btn').click();await p.getByTestId('goal-name-input').fill('Synthetic destination goal');await p.getByTestId('goal-save').click();await p.getByRole('dialog').waitFor({state:'detached'})
 const formats=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=c.height=40;const x=c.getContext('2d');x.fillStyle='#ff00ff';x.fillRect(0,0,40,40);return ['image/png','image/jpeg','image/webp'].map(t=>c.toDataURL(t))});formats.push('data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7')
 await p.getByTestId('photo-input-hard75').setInputFiles({name:'prior.png',mimeType:'image/png',buffer:Buffer.from(formats[0].split(',')[1],'base64')});await p.waitForFunction(()=>document.querySelector('[data-testid="task-hard75-photo-toggle"]')?.getAttribute('aria-pressed')==='true')
 const before=await snapshot(p),id=Object.keys(before.state.instances)[0],date=before.state.instances[id].startDate
 let incoming={format:'challenge-app-backup',version:2,...structuredClone(before)};incoming.state.goals=[];incoming.state.instances[id].days={}
 if(mode==='empty-v2')incoming.photos={[id+':'+date]:'data:image/png;base64,'}
 if(mode==='junk-v2')incoming.photos={[id+':'+date]:'data:image/jpeg;base64,aW52YWxpZA=='}
 if(mode==='empty-legacy')incoming={startDate:date,softMode:false,days:{[date]:{photoDone:true,photo:'data:image/png;base64,'}}}
 if(mode==='valid-legacy')incoming={startDate:date,softMode:false,days:{[date]:{diet:true,photoDone:true,photo:formats[0]}}}
 if(mode==='valid-formats')incoming.photos=Object.fromEntries(formats.map((f,n)=>[id+':2026-01-0'+(n+1),f]))
 if(mode==='disk-recovery'||mode==='raw-recovery'){
 const corrupted=structuredClone(before);corrupted.photos[id+':'+date]='data:image/png;base64,';if(mode==='raw-recovery')corrupted.state.instances=null;await fixture(p,corrupted);await p.reload();if(mode==='raw-recovery')await p.getByTestId('storage-error').waitFor();else await settled(p);await p.getByTestId('tab-settings').click();const d=p.waitForEvent('download');await p.getByTestId('export-btn').click();const out=JSON.parse(readFileSync(await(await d).path(),'utf8'));if(mode==='raw-recovery'){assert.equal(out.format,'challenge-app-idb-recovery');assert.deepEqual(out.raw.meta.state,corrupted.state);assert.deepEqual(out.raw.photos,corrupted.photos)}else assert.deepEqual({state:out.state,photos:out.photos},corrupted);console.log('PASS',mode,'existing bytes remain exportable');continue
 }
 if(mode==='valid-formats')await p.evaluate(()=>{const decode=HTMLImageElement.prototype.decode;window.decodeStats={active:0,max:0,count:0};HTMLImageElement.prototype.decode=function(){window.decodeStats.active++;window.decodeStats.count++;window.decodeStats.max=Math.max(window.decodeStats.max,window.decodeStats.active);return decode.call(this).finally(()=>window.decodeStats.active--)}})
 await p.getByTestId('tab-settings').click();await p.getByTestId('import-input').setInputFiles({name:'incoming.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(incoming))});await p.getByTestId('toast').filter({hasText:/photo|restored|imported|canceled|recognized/}).last().waitFor()
 const after=await snapshot(p)
 if(mode.startsWith('empty')||mode==='junk-v2'){assert.equal(confirmations,0,'invalid images must be rejected before confirmation');assert.match(await p.getByTestId('toast').last().innerText(),/photo.*(read|decode)|unreadable/i);assert.deepEqual(after,before)}
 else if(mode==='cancel'){assert.equal(confirmations,1);assert.deepEqual(after,before)}
 else if(mode==='valid-formats'){assert.deepEqual(await p.evaluate(()=>window.decodeStats),{active:0,max:1,count:4});assert.equal(confirmations,1);assert.deepEqual(after,{state:incoming.state,photos:incoming.photos})}
 else{assert.equal(confirmations,1);assert.deepEqual(Object.values(after.photos),[formats[0]]);assert.deepEqual(after.state.goals,before.state.goals)}
 await p.reload();await settled(p);assert.deepEqual(await snapshot(p),after);await p.getByTestId('tab-settings').click();const d=p.waitForEvent('download');await p.getByTestId('export-btn').click();const out=JSON.parse(readFileSync(await(await d).path(),'utf8'));assert.deepEqual({state:out.state,photos:out.photos},after);console.log('PASS',mode)
 }catch(e){failures++;console.error('FAIL',mode,e.message,'confirmations',confirmations);const stored=await snapshot(p);console.error('destination goals',stored.state?.goals.length,'photo lengths',Object.values(stored.photos).map(x=>x.length))}finally{await ctx.close()}
 }
 console.log(browserName,browser.version(),'failures',failures)
}finally{await browser.close();server.kill()}
if(failures)process.exitCode=1
