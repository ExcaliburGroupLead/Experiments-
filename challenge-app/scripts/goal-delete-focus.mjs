// Synthetic production UI. Setup uses controls; Edit/delete/cancel/save use keys.
import assert from 'node:assert/strict'
import {execFileSync,spawn} from 'node:child_process'
import {chromium} from 'playwright-core'
import {snapshot,settled} from './browser-storage.mjs'
execFileSync('npm',['run','build'],{stdio:'pipe'})
const origin='http://127.0.0.1:4186'
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4186','--strictPort'])
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN??'/usr/bin/chromium'})
try{
 for(let i=0;;i++){try{if((await fetch(origin)).ok)break}catch{}if(i>100)throw Error('preview unavailable');await new Promise(r=>setTimeout(r,50))}
 for(const reducedMotion of ['no-preference','reduce'])for(const remaining of [false,true]){
  const ctx=await browser.newContext({reducedMotion,viewport:{width:390,height:844}}),p=await ctx.newPage();const errors=[];p.on('pageerror',e=>errors.push(e.message))
  await p.goto(origin);await settled(p)
  for(const name of remaining?['SYNTHETIC delete','SYNTHETIC keep']:['SYNTHETIC delete']){
   await p.getByTestId('add-goal-btn').click();await p.getByTestId('goal-name-input').fill(name);await p.keyboard.press('Enter');await p.getByRole('dialog').waitFor({state:'detached'})
  }
  const before=await snapshot(p),id=before.state.goals[0].id
  const edit=p.getByRole('button',{name:'Edit SYNTHETIC delete',exact:true}),add=p.getByTestId('add-goal-btn')
  const tabTo=async(target)=>{for(let n=0;n<50;n++){if(await target.evaluate(e=>e===document.activeElement))return;await p.keyboard.press('Tab')}throw Error('keyboard target unreachable')}
  const open=async()=>{await tabTo(edit);await p.keyboard.press('Enter');await p.getByRole('dialog').waitFor();await p.getByTestId('goal-name-input').waitFor()}
  const closed=async()=>{await p.getByRole('dialog').waitFor({state:'detached'});assert.equal(await p.evaluate(()=>document.getElementById('root').inert),false)}
  await open();await tabTo(p.getByTestId('goal-delete'))
  await p.keyboard.press('Tab');assert.equal(await p.getByRole('button',{name:'Close dialog',exact:true}).evaluate(e=>e===document.activeElement),true)
  await p.keyboard.press('Shift+Tab');assert.equal(await p.getByTestId('goal-delete').evaluate(e=>e===document.activeElement),true)
  p.once('dialog',d=>d.dismiss());await p.keyboard.press('Enter');assert.deepEqual(await snapshot(p),before)
  await p.keyboard.press('Escape');await closed();assert.equal(await edit.evaluate(e=>e===document.activeElement),true)
  await open();await p.keyboard.press('Enter');await closed();assert.equal(await edit.evaluate(e=>e===document.activeElement),true);assert.deepEqual(await snapshot(p),before)
  await open();await tabTo(p.getByTestId('goal-delete'))
  if(!process.env.FOCUS_BASELINE){
   // Inject one transactional storage fault; failed deletion must keep its dialog
   // and focus, with exact prior data, then allow a normal confirmed retry.
   await p.evaluate(()=>{const put=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(value,key){if(key==='meta'){IDBObjectStore.prototype.put=put;throw new DOMException('Synthetic deletion write failure','QuotaExceededError')}return put.call(this,value,key)}})
   p.once('dialog',d=>d.accept());await p.keyboard.press('Enter');await p.getByTestId('goal-sheet').getByRole('alert').waitFor()
   assert.equal(await p.getByTestId('goal-delete').evaluate(e=>e===document.activeElement),true);assert.deepEqual(await snapshot(p),before)
  }
  p.once('dialog',d=>d.accept());await p.keyboard.press('Enter')
  await p.waitForFunction(()=>!document.getElementById('root').inert)
  const early=await p.evaluate(()=>({tag:document.activeElement.tagName,id:document.activeElement.getAttribute('data-testid'),label:document.activeElement.getAttribute('aria-label')}))
  await closed();await p.getByTestId('goal-row-'+id).waitFor({state:'detached'})
  if(process.env.FOCUS_BASELINE){assert.equal(await add.evaluate(e=>e===document.activeElement),false);console.log('REPRODUCED',reducedMotion,remaining?'remaining':'last','early',early,'final',await p.evaluate(()=>document.activeElement.tagName))}
  else{assert.equal(early.id,'add-goal-btn');assert.equal(await add.evaluate(e=>e===document.activeElement),true)}
  const expected=structuredClone(before);expected.state.goals=expected.state.goals.filter(g=>g.id!==id);assert.deepEqual(await snapshot(p),expected)
  await p.reload();await settled(p);assert.deepEqual(await snapshot(p),expected);assert.equal(await p.getByTestId('goal-row-'+id).count(),0)
  assert.deepEqual(errors,[]);if(!process.env.FOCUS_BASELINE)console.log('PASS',reducedMotion,remaining?'remaining':'last',': trap, cancel/save restore Edit, failed deletion stays focused/intact; successful delete focuses Add before/after exit; exact survivor/reload')
  await ctx.close()
 }
 console.log('Chromium',browser.version())
}finally{await browser.close();server.kill()}
