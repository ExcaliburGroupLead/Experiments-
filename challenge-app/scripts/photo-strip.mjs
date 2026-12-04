// Synthetic archived photos via Settings; real Tab/arrows, CDP touch emulation.
import assert from 'node:assert/strict'
import {execFileSync,spawn} from 'node:child_process'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {chromium} from 'playwright-core'
import {snapshot,settled} from './browser-storage.mjs'
execFileSync('npm',['run','build'],{stdio:'pipe'})
const origin='http://127.0.0.1:4191',server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port','4191','--strictPort'])
try{
 for(let i=0;;i++){try{if((await fetch(origin)).ok)break}catch{}if(i>100)throw Error('preview unavailable');await new Promise(r=>setTimeout(r,50))}
 {
 const browser=await chromium.launch({executablePath:process.env.CHROME_BIN??'/usr/bin/chromium',args:[]})
 try{for(const count of [6,2]){
 const ctx=await browser.newContext({viewport:{width:320,height:760},hasTouch:true,reducedMotion:'reduce'}),p=await ctx.newPage();p.on('dialog',d=>d.accept())
 await p.goto(origin);await settled(p);await p.getByTestId('tab-explore').click();await p.getByTestId('explore-card-hard75').click();await p.getByTestId('start-hard75').click();await p.getByTestId('section-hard75').waitFor()
 const base=await snapshot(p),id=Object.keys(base.state.instances)[0],state=structuredClone(base.state),run=state.instances[id];run.startDate='2026-01-01';run.archived=true;run.days={}
 const photos=await p.evaluate(({id,count})=>Object.fromEntries(Array.from({length:count},(_,i)=>{const c=document.createElement('canvas');c.width=200;c.height=140;const x=c.getContext('2d');x.fillStyle=`hsl(${i*60} 90% 65%)`;x.fillRect(0,0,200,140);x.fillStyle='#000';x.font='bold 18px sans-serif';const date=`2026-01-0${i+1}`;x.fillText('SYNTHETIC '+(i+1),10,55);x.fillText(date,10,90);return [id+':'+date,c.toDataURL()]})),{id,count})
 for(let i=1;i<=count;i++)run.days[`2026-01-0${i}`]={photo:{done:true}}
 const expected={state,photos}
 mkdirSync('.smoke',{recursive:true});writeFileSync(`.smoke/photo-strip-${count===6?'six':'two'}.json`,JSON.stringify({format:'challenge-app-backup',version:2,...expected},null,2))
 await p.getByTestId('tab-settings').click();await p.getByTestId('import-input').setInputFiles({name:'synthetic-photo-strip.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'challenge-app-backup',version:2,...expected}))});await p.getByTestId('toast').filter({hasText:'Backup restored'}).waitFor()
 const tabTo=async(target)=>{for(let i=0;i<30;i++){if(await target.evaluate(e=>e===document.activeElement))return;await p.keyboard.press('Tab')}throw Error('Tab target not reachable')}
 await p.getByTestId('tab-settings').click();const history=p.getByRole('button',{name:/View history — 75 Hard/});await tabTo(history);await p.keyboard.press('Enter')
 const strip=p.getByTestId('photo-strip').locator('.strip');await strip.waitFor();await strip.scrollIntoViewIfNeeded()
 const sizes=await strip.evaluate(e=>({client:e.clientWidth,scroll:e.scrollWidth,page:document.documentElement.scrollWidth,viewport:innerWidth}));assert.equal(sizes.scroll>sizes.client,count===6);assert.ok(sizes.page<=sizes.viewport)
 const figures=strip.locator('figure');assert.equal(await figures.count(),count)
 for(let i=0;i<count;i++){const img=figures.nth(i).locator('img');await img.evaluate(e=>e.decode());assert.equal(await img.getAttribute('src'),photos[id+`:2026-01-0${i+1}`]);assert.equal(await img.getAttribute('alt'),`Progress 2026-01-0${i+1}`);assert.equal(await figures.nth(i).locator('figcaption').innerText(),`Day ${i+1}`)}
 await tabTo(p.getByTestId('detail-back'));await p.keyboard.press('Tab');const focused=await strip.evaluate(e=>e===document.activeElement)
 assert.equal(focused,count===6)
 const focusStyle=await strip.evaluate(e=>({style:getComputedStyle(e).outlineStyle,width:getComputedStyle(e).outlineWidth}))
 if(focused){assert.notEqual(focusStyle.style,'none');assert.ok(parseFloat(focusStyle.width)>0)}
 console.log('OBSERVED',count,'photos','focused',focused,'sizes',sizes,'outline',focusStyle)
 assert.equal(await figures.locator('button,a,input,[tabindex]').count(),0)
 if(focused){for(let i=0;i<25;i++)await p.keyboard.press('ArrowRight');await p.waitForFunction(()=>{const e=document.querySelector('[data-testid="photo-strip"] .strip');return e.scrollLeft+e.clientWidth>=e.scrollWidth-0.5});const last=figures.last().locator('figcaption');assert.equal(await last.evaluate(e=>{const r=e.getBoundingClientRect(),s=e.closest('.strip').getBoundingClientRect();return r.left>=s.left&&r.right<=s.right+1}),true);await p.keyboard.press('Tab');assert.equal(await strip.evaluate(e=>e===document.activeElement),false)}
 if(count===6){
  await strip.evaluate(e=>{e.scrollLeft=0;e.scrollIntoView({block:'center'})});const r=await strip.boundingBox(),cdp=await ctx.newCDPSession(p)
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:r.x+r.width*0.85,y:r.y+35}]})
  for(let n=1;n<=10;n++){await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:r.x+r.width*(0.85-n*0.07),y:r.y+35}]});await p.waitForTimeout(20)}
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await p.waitForFunction(()=>document.querySelector('[data-testid="photo-strip"] .strip').scrollLeft>0);await cdp.detach()
  assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true)
 }
 await p.getByTestId('tab-settings').click();const download=p.waitForEvent('download');await p.getByTestId('export-btn').click();const out=JSON.parse(readFileSync(await(await download).path(),'utf8'));assert.deepEqual({state:out.state,photos:out.photos},expected);await p.reload();await settled(p);assert.deepEqual(await snapshot(p),expected)
 console.log('PASS','default Chromium',count,'photos: order/captions/exact export/reload,',focused?'Tab/arrows/Tab-away':'no strip focus',count===6?'touch scroll':'fitting list')
 await ctx.close()
 }console.log('Chromium',browser.version())}finally{await browser.close()}
 }
}finally{server.kill()}
