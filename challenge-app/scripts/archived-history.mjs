// Synthetic UI-only setup; clock changes simulate later visits, never edit storage.
import assert from 'node:assert/strict'
import {execFileSync,spawn} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {snapshot,settled} from './browser-storage.mjs'
execFileSync('npm',['run','build'],{stdio:'pipe'})
const origin='http://127.0.0.1:4183'
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4183','--strictPort'])
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN??'/usr/bin/chromium'})
try {
 for(let i=0;;i++){try{if((await fetch(origin)).ok)break}catch{}if(i>100)throw Error('preview unavailable');await new Promise(r=>setTimeout(r,50))}
 const ctx=await browser.newContext({timezoneId:'UTC',viewport:{width:320,height:700},hasTouch:true,reducedMotion:'reduce'})
 const p=await ctx.newPage();p.on('dialog',d=>d.accept());const errors=[];p.on('pageerror',e=>errors.push(e.message))
 const date=async(day)=>{await p.clock.setFixedTime(new Date(`${typeof day==='string'?day:`2026-01-${String(day).padStart(2,'0')}`}T12:00:00Z`));await p.reload();await settled(p)}
 const history=async()=>{await p.getByTestId('tab-settings').click();await p.getByRole('button',{name:/View history — 75 Hard/}).click();await p.getByTestId('daygrid-hard75').waitFor()}
 const cells=()=>p.getByTestId('daygrid-hard75').locator('[data-day]').evaluateAll(es=>es.map(e=>({day:e.dataset.day,state:e.dataset.state,title:e.title,text:e.textContent})))
 const summary=async()=>(await p.getByTestId('detail-ring').locator('..').innerText()).replace(/\s+/g,' ').trim().toLowerCase()
 const backup=async()=>{await p.getByTestId('tab-settings').click();const pending=p.waitForEvent('download');await p.getByTestId('export-btn').click();const out=JSON.parse(readFileSync(await (await pending).path(),'utf8'));return {state:out.state,photos:out.photos}}
 await p.clock.setFixedTime(new Date('2026-01-01T12:00:00Z'));await p.goto(origin);await settled(p)
 await p.getByTestId('tab-explore').click();await p.getByTestId('explore-card-hard75').click();await p.getByTestId('start-hard75').click()
 for(const id of ['diet','workout1','workout2','read'])await p.getByTestId(`task-hard75-${id}`).click()
 for(let i=0;i<16;i++)await p.getByTestId('counter-plus-hard75-water').click()
 const png=await p.evaluate(()=>{const c=document.createElement('canvas');c.width=320;c.height=180;const x=c.getContext('2d');x.fillStyle='#f0f';x.fillRect(0,0,320,180);x.fillStyle='#000';x.font='24px sans-serif';x.fillText('SYNTHETIC ARCHIVE',10,90);return c.toDataURL().split(',')[1]})
 await p.getByTestId('photo-input-hard75').setInputFiles({name:'synthetic-archive.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')})
 const day1=await backup();assert.equal(Object.keys(day1.photos).length,1)
 await date(2)
 for(const id of ['diet','workout1','workout2','read'])await p.getByTestId(`task-hard75-${id}`).click()
 for(let i=0;i<16;i++)await p.getByTestId('counter-plus-hard75-water').click()
 await p.getByTestId('photo-input-hard75').setInputFiles({name:'synthetic-archive-day2.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')})
 const day2=await backup();assert.equal(Object.keys(day2.photos).length,2)
 await date(3);await p.getByTestId('task-hard75-diet').click();await backup()
 await history();await p.getByTestId('detail-archive').click();await p.getByTestId('empty-hero').waitFor();await history();await p.getByText('Archived run · history and photos are kept here. Start another challenge from Explore.',{exact:true}).waitFor()
 const before=await backup();assert.equal(Object.values(before.state.instances)[0].archived,true);assert.deepEqual(before.photos,day2.photos)
 await history();const original=await cells();const originalSummary=await summary()
 await date(5);await history();const later=await cells()
 if(process.env.SUMMARY_BASELINE){
  assert.match(originalSummary,/3 day/);assert.match(originalSummary,/🔥 2/);assert.match(await summary(),/5 day/);assert.match(await summary(),/🔥 0/);assert.deepEqual(later,original);assert.deepEqual(await snapshot(p),before)
  await date(1);await history();assert.match(await summary(),/^1 of 75 days/);assert.deepEqual(await snapshot(p),before)
  console.log('REPRODUCED archived Day 3→5, Streak 2→0; clock reversal truncates recorded total 2→1, with unchanged grid/state/photos')
 }else{
  assert.equal(originalSummary,'2 of 75 days recorded completed days 3% complete');assert.equal(await summary(),originalSummary)
  assert.deepEqual(later,original);assert.deepEqual(original.slice(0,4).map(c=>c.state),['complete','complete','recorded','unrecorded']);assert.equal(original.length,75)
  assert.ok(original.every(c=>!c.state.includes('today')&&c.state!=='missed'))
  for(const [i,label] of ['Complete','Complete','Recorded incomplete','No check-in'].entries())assert.match(original[i].text,new RegExp(label))
  assert.match(original[0].text,/Jan 1, 2026/)
  const list=p.getByRole('list',{name:'Archived daily check-ins'});assert.equal(await list.getByRole('listitem').count(),75)
  assert.match(await list.ariaSnapshot(),/Day 3.*Jan 3, 2026.*Recorded incomplete/)
  assert.doesNotMatch(await list.locator('..').innerText(),/Missed|Today/)
  assert.equal(await p.getByTestId('daygrid-hard75').locator('button,a,input,[tabindex]').count(),0)
  await p.getByTestId('daygrid-hard75').scrollIntoViewIfNeeded();assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
  const img=p.getByTestId('photo-strip').locator('img').first();await img.evaluate(i=>i.decode());assert.equal(await img.getAttribute('src'),Object.values(before.photos)[0])
  // Keyboard history entry and Back remain reachable; cells are reading content.
  await p.getByTestId('detail-back').focus();await p.keyboard.press('Enter');await p.getByRole('button',{name:/View history — 75 Hard/}).focus();await p.keyboard.press('Enter');await p.getByTestId('daygrid-hard75').waitFor()
  assert.deepEqual(await backup(),before)
  await p.getByRole('button',{name:/View history — 75 Hard/}).tap();await p.getByTestId('daygrid-hard75').waitFor()
  for(const day of ['2025-12-31',1,2,9,'2026-03-16','2026-04-01']){
   await date(day);await history();assert.equal(await summary(),originalSummary);assert.deepEqual(await cells(),original);assert.deepEqual(await snapshot(p),before);assert.deepEqual(await backup(),before)
  }
  await date(9)
  console.log('PASS archive summary/grid: 2 recorded completed days / 3%, no Day/Streak, 75 stable cells, keyboard/touch, exact backup/photos before start through after day75 reload')
  // Separate active run: its unrecorded yesterday must still become missed.
  await p.getByTestId('tab-explore').click();await p.getByTestId('explore-card-soft75').click();await p.getByTestId('start-soft75').click();await p.getByTestId('open-detail-soft75').click()
  assert.match(await summary(),/1 day/);assert.match(await summary(),/🔥 0/);assert.equal(await p.getByTestId('daygrid-soft75').locator('[data-day="1"]').getAttribute('data-state'),'today')
  await p.getByTestId('tab-explore').click();await p.getByTestId('explore-card-hard75').click();await p.getByTestId('start-hard75').click()
  // Let asynchronous Start persist before simulating a next-day reload.
  await p.getByTestId('section-hard75').waitFor()
  assert.equal(Object.values((await snapshot(p)).state.instances).filter(i=>i.defId==='hard75'&&!i.archived).length,1)
  await date(10);await p.getByTestId('open-detail-soft75').click();assert.equal(await p.getByTestId('daygrid-soft75').locator('[data-day="1"]').getAttribute('data-state'),'missed');assert.equal(await p.getByTestId('daygrid-soft75').locator('[data-day="2"]').getAttribute('data-state'),'today')
  assert.match(await summary(),/2 day/);assert.match(await summary(),/🔥 0/);await p.getByTestId('tab-today').click();await p.getByTestId('open-detail-hard75').click();assert.equal(await p.getByTestId('daygrid-hard75').locator('[data-day="1"]').getAttribute('data-state'),'missed');assert.equal(await p.getByTestId('daygrid-hard75').locator('[data-day="2"]').getAttribute('data-state'),'today')
  assert.match(await summary(),/2 day/);assert.match(await summary(),/🔥 0/);assert.equal(await p.getByText('Recorded completed days',{exact:true}).count(),0)
  const final=await snapshot(p),id=Object.keys(before.state.instances)[0];assert.deepEqual(final.state.instances[id],before.state.instances[id]);assert.deepEqual(final.photos,before.photos)
  console.log('PASS active Hard/Soft rollover: yesterday missed / today marker retained, archived record and photos unchanged')
 }
 assert.deepEqual(errors,[]);console.log('Chromium',browser.version());await ctx.close()
}finally{await browser.close();server.kill()}
