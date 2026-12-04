// Synthetic production UI; clock, CDP timezone and visibility are simulated.
import assert from 'node:assert/strict'
import {execFileSync,spawn} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {snapshot,settled} from './browser-storage.mjs'
execFileSync('npm',['run','build'],{stdio:'pipe'})
const origin='http://127.0.0.1:4185'
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4185','--strictPort'])
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN??'/usr/bin/chromium'})
try{
 for(let i=0;;i++){try{if((await fetch(origin)).ok)break}catch{}if(i>100)throw Error('preview unavailable');await new Promise(r=>setTimeout(r,50))}
 const ctx=await browser.newContext({reducedMotion:'reduce'}),p=await ctx.newPage(),cdp=await ctx.newCDPSession(p)
 await cdp.send('Emulation.setTimezoneOverride',{timezoneId:'America/New_York'})
 await p.clock.install({time:new Date('2026-01-06T06:00:00Z')})
 await p.addInitScript(()=>{window.testHidden=false;Object.defineProperty(document,'hidden',{get:()=>window.testHidden});Object.defineProperty(document,'visibilityState',{get:()=>window.testHidden?'hidden':'visible'})})
 const errors=[];p.on('pageerror',e=>errors.push(e.message));await p.goto(origin);await settled(p)
 const count=async(n)=>p.waitForFunction(n=>document.querySelector('[data-testid="tasks-left"]')?.innerText.trim().split(/\s+/)[0]===String(n),n)
 const exportData=async()=>{await p.getByTestId('tab-settings').click();const pending=p.waitForEvent('download');await p.getByTestId('export-btn').click();const out=JSON.parse(readFileSync(await(await pending).path(),'utf8'));return {state:out.state,photos:out.photos}}
 assert.equal(await p.evaluate(()=>new Date().getTimezoneOffset()),300)
 for(const name of ['SYNTHETIC checked goal','SYNTHETIC pending goal']){await p.getByTestId('add-goal-btn').click();await p.getByTestId('goal-name-input').fill(name);await p.getByTestId('goal-save').click();await p.getByRole('dialog').waitFor({state:'detached'})}
 const ids=(await snapshot(p)).state.goals.map(g=>g.id)
 await p.getByTestId('goal-toggle-'+ids[0]).click();await count(1)
 const before=await exportData();assert.deepEqual(before.state.goals.map(g=>g.createdDate),['2026-01-06','2026-01-06']);assert.deepEqual(before.state.goals[0].days,{'2026-01-06':true})
 await p.getByTestId('tab-today').click()
 await p.evaluate(()=>{window.testHidden=true;document.dispatchEvent(new Event('visibilitychange'))})
 await cdp.send('Emulation.setTimezoneOverride',{timezoneId:'America/Los_Angeles'})
 assert.equal(await p.evaluate(()=>new Date().getTimezoneOffset()),480)
 await p.evaluate(()=>{window.testHidden=false;document.dispatchEvent(new Event('visibilitychange'))})
 await p.getByText('January 5',{exact:true}).waitFor()
 if(process.env.GOAL_BASELINE){
  await count(2);await p.getByTestId('goal-toggle-'+ids[1]).click();const out=await exportData();assert.deepEqual(out.state.goals[1].days,{'2026-01-05':true});assert.equal(out.state.counters.tasksCompleted,before.state.counters.tasksCompleted+1)
  console.log('REPRODUCED NY-created Jan6 goals counted on LA Jan5; actual click writes pre-creation Jan5 and increments counter')
 }else{
  await count(0);assert.equal(await p.locator('[data-testid^="goal-row-"]').count(),0);assert.deepEqual(await snapshot(p),before);assert.deepEqual(await exportData(),before)
  await p.getByTestId('tab-today').click()
  await p.clock.fastForward(Date.parse('2026-01-06T08:00:03Z')-await p.evaluate(()=>Date.now()))
  await p.getByText('January 6',{exact:true}).waitFor();await count(1);assert.equal(await p.locator('[data-testid^="goal-row-"]').count(),2)
  assert.equal(await p.getByTestId('goal-toggle-'+ids[0]).getAttribute('aria-pressed'),'true')
  await p.getByTestId('goal-toggle-'+ids[1]).click();await p.getByTestId('tasks-left').getByText('All done ⚡',{exact:true}).waitFor()
  const after=await exportData();assert.deepEqual(after.state.goals.map(g=>g.days),[{'2026-01-06':true},{'2026-01-06':true}]);assert.equal(after.state.counters.tasksCompleted,before.state.counters.tasksCompleted+1)
  await p.reload();await settled(p);assert.deepEqual(await snapshot(p),after)
  console.log('PASS westward UI: hidden/un-counted before creation, exact old marks/export, automatic midnight eligibility, same-day mark and reload only Jan6')
 }
 assert.deepEqual(errors,[]);console.log('Chromium',browser.version());await ctx.close()
}finally{await browser.close();server.kill()}
