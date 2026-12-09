// Production UI check; only the 74-day history is a synthetic Settings backup.
import assert from 'node:assert/strict'
import {execFileSync,spawn} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {snapshot,settled} from './browser-storage.mjs'
execFileSync('npm',['run','build'],{stdio:'pipe'})
const origin='http://127.0.0.1:4189',server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4189','--strictPort'])
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN??'/usr/bin/chromium'})
try{
 for(let i=0;;i++){try{if((await fetch(origin)).ok)break}catch{}if(i>100)throw Error('preview unavailable');await new Promise(r=>setTimeout(r,50))}
 const ctx=await browser.newContext({timezoneId:'UTC',reducedMotion:'reduce'}),p=await ctx.newPage()
 await p.clock.setFixedTime(new Date('2026-01-01T12:00:00Z'));await p.goto(origin);await settled(p)
 await p.getByTestId('tab-explore').click();await p.getByTestId('explore-card-hard75').click();await p.getByTestId('start-hard75').click();await p.getByTestId('section-hard75').waitFor()
 const before=await snapshot(p),id=Object.keys(before.state.instances)[0]
 await p.clock.setFixedTime(new Date('2026-01-02T12:00:00Z'));await p.reload();await settled(p)
 await p.getByTestId('fail-banner-hard75').getByText('Day 1 was incomplete.',{exact:true}).waitFor()
 if(process.env.EXPECT_COPY)assert.match(await p.getByTestId('fail-banner-hard75').innerText(),/You can still log progress in this attempt/)
 await p.getByTestId('task-hard75-diet').click();await p.waitForFunction(()=>document.querySelector('[data-testid="task-hard75-diet"]')?.getAttribute('aria-pressed')==='true')
 const exportData=async()=>{await p.getByTestId('tab-settings').click();const e=p.waitForEvent('download');await p.getByTestId('export-btn').click();const out=JSON.parse(readFileSync(await(await e).path(),'utf8'));return {state:out.state,photos:out.photos}}
 const expected=structuredClone(before);expected.state.instances[id].days['2026-01-02']={diet:{done:true}};expected.state.counters.tasksCompleted++
 assert.deepEqual(await exportData(),expected);await p.reload();await settled(p);assert.deepEqual(await snapshot(p),expected)
 await p.getByTestId('tab-today').click();await p.getByTestId('fail-banner-hard75').waitFor();assert.equal(await p.getByTestId('task-hard75-diet').getAttribute('aria-pressed'),'true');assert.equal(expected.state.instances[id].softMode,false);assert.equal(await p.getByTestId('soft-mode-btn-hard75').count(),1)
 let confirmation='';p.once('dialog',d=>{confirmation=d.message();void d.dismiss()});await p.getByTestId('restart-btn-hard75').click();assert.match(confirmation,/log and photos/i);assert.deepEqual(await snapshot(p),expected)
 console.log('PASS strict miss: ordinary day2 diet persists, day1 miss remains, softMode false, exact export/reload; canceled destructive restart unchanged')
 const incoming=structuredClone(expected),run=incoming.state.instances[id];run.days={}
 for(let n=1;n<75;n++){const date=new Date(Date.UTC(2026,0,1+n)).toISOString().slice(0,10);run.days[date]={diet:{done:true},workout1:{done:true},workout2:{done:true},water:{count:128},read:{done:true},photo:{done:true}}}
 incoming.state.counters={tasksCompleted:444,daysCompleted:74,challengesFinished:0}
 await p.getByTestId('tab-settings').click();p.once('dialog',d=>d.accept());await p.getByTestId('import-input').setInputFiles({name:'synthetic-74-of-75.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'challenge-app-backup',version:2,...incoming}))});await p.getByTestId('toast').filter({hasText:'Backup restored'}).waitFor()
 await p.clock.setFixedTime(new Date('2026-03-17T12:00:00Z'));await p.reload();await settled(p)
 const card=p.getByTestId('finished-card-hard75');await card.waitFor();assert.match(await card.innerText(),/Round over — 74\/75/i);assert.doesNotMatch(await card.innerText(),/Challenge complete/i);assert.deepEqual(await snapshot(p),incoming);assert.deepEqual(await exportData(),incoming)
 console.log('PASS incomplete round: Settings-imported 74 complete days / one miss renders Round over 74/75 after day75, no win/counter award, exact state/export')
 console.log('Chromium',browser.version());await ctx.close()
}finally{await browser.close();server.kill()}
