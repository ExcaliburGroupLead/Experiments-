// Production app, synthetic profile. CDP timezone + clock/visibility simulation;
// this does not reproduce actual device sleep, travel or timer throttling.
import assert from 'node:assert/strict'
import {execFileSync,spawn} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {snapshot,settled} from './browser-storage.mjs'
execFileSync('npm',['run','build'],{stdio:'pipe'})
const origin='http://127.0.0.1:4184'
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4184','--strictPort'])
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN??'/usr/bin/chromium'})
try {
 for(let i=0;;i++){try{if((await fetch(origin)).ok)break}catch{}if(i>100)throw Error('preview unavailable');await new Promise(r=>setTimeout(r,50))}
 for(const mode of process.env.TIMEZONE_BASELINE?['travel']:['travel','ordinary']){
  const ctx=await browser.newContext({reducedMotion:'reduce'}),p=await ctx.newPage(),cdp=await ctx.newCDPSession(p)
  await cdp.send('Emulation.setTimezoneOverride',{timezoneId:'America/Los_Angeles'})
  const errors=[];p.on('pageerror',e=>errors.push(e.message))
  await p.clock.install({time:new Date('2026-01-06T03:45:00Z')})
  await p.addInitScript(()=>{
   window.testHidden=false
   Object.defineProperty(document,'hidden',{configurable:true,get:()=>window.testHidden})
   Object.defineProperty(document,'visibilityState',{configurable:true,get:()=>window.testHidden?'hidden':'visible'})
   const schedule=window.setTimeout,cancel=window.clearTimeout
   window.longTimers=new Map();window.longFired=[]
   window.setTimeout=(fn,delay,...args)=>{
    let id
    id=schedule(()=>{if(window.longTimers.has(id)){window.longTimers.delete(id);window.longFired.push(Date.now())}fn(...args)},delay)
    if(delay>=60000)window.longTimers.set(id,delay)
    return id
   }
   window.clearTimeout=id=>{window.longTimers.delete(id);return cancel(id)}
  })
  await p.goto(origin);await settled(p)
  const offset=()=>p.evaluate(()=>({offset:new Date().getTimezoneOffset(),zone:Intl.DateTimeFormat().resolvedOptions().timeZone}))
  assert.deepEqual(await offset(),{offset:480,zone:'America/Los_Angeles'})
  await p.getByTestId('tab-explore').click();await p.getByTestId('explore-card-soft75').click();await p.getByTestId('start-soft75').click();await p.getByTestId('section-soft75').waitFor()
  assert.equal(Object.values((await snapshot(p)).state.instances)[0].startDate,'2026-01-05')
  const visible=async(hidden)=>p.evaluate(h=>{window.testHidden=h;document.dispatchEvent(new Event('visibilitychange'))},hidden)
  if(mode==='travel'){
   await visible(true);await cdp.send('Emulation.setTimezoneOverride',{timezoneId:'America/New_York'})
   assert.deepEqual(await offset(),{offset:300,zone:'America/New_York'})
   await visible(false)
   // Repeated foreground events must replace, not accumulate, midnight timers.
   await visible(false);await visible(true);await visible(false)
  }
  assert.equal(await p.evaluate(()=>window.longTimers.size),1)
  const target=mode==='travel'?Date.parse('2026-01-06T05:00:03Z'):Date.parse('2026-01-06T08:00:03Z')
  await p.clock.fastForward(target-await p.evaluate(()=>Date.now()))
  assert.equal(await p.evaluate(()=>new Date().getDate()),6)
  if(process.env.TIMEZONE_BASELINE){
   await p.getByText('January 5',{exact:true}).waitFor()
   assert.equal(await p.evaluate(()=>window.longFired.length),0)
   console.log('REPRODUCED: LA offset480 → NY offset300; after 05:00:03Z local Jan6, Today still January5; original midnight timer did not fire')
  }else{
   await p.getByText('January 6',{exact:true}).waitFor()
   assert.equal(await p.evaluate(()=>window.longFired.length),1);assert.equal(await p.evaluate(()=>window.longTimers.size),1)
   await p.getByTestId('task-soft75-diet').click()
   await p.getByTestId('tab-settings').click();const pending=p.waitForEvent('download');await p.getByTestId('export-btn').click();const out=JSON.parse(readFileSync(await(await pending).path(),'utf8'))
   const saved=await snapshot(p),run=Object.values(saved.state.instances)[0]
   assert.deepEqual(run.days,{'2026-01-06':{diet:{done:true}}});assert.deepEqual({state:out.state,photos:out.photos},saved)
   await p.reload();await settled(p);assert.deepEqual(await snapshot(p),saved)
   console.log(`PASS ${mode}: offsets verified, automatic Jan6 before any click, one timer fired/one armed, diet saved only Jan6, exact export/reload`)
  }
  assert.deepEqual(errors,[]);await ctx.close()
 }
 console.log('Chromium',browser.version())
}finally{await browser.close();server.kill()}
