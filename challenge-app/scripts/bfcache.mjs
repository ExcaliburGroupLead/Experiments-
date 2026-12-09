// Exact production bundle, regular disposable profile; no Playwright launch flags.
// A cache miss is reported separately and is never counted as restoration.
import assert from 'node:assert/strict'
import {execFileSync,spawn} from 'node:child_process'
import {createServer} from 'node:http'
import {readFileSync,mkdtempSync,rmSync,mkdirSync,writeFileSync} from 'node:fs'
import {resolve,extname} from 'node:path'
import {chromium} from 'playwright-core'
import {snapshot,settled} from './browser-storage.mjs'
execFileSync('npm',['run','build'],{stdio:'pipe'})
const root=resolve('dist'),origin='http://127.0.0.1:4181',away='http://localhost:4181/away'
const server=createServer((req,res)=>{
 if(req.url==='/away'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><title>Synthetic away page</title><p>Local synthetic navigation target</p>');return}
 const path=resolve(root,req.url==='/'?'index.html':req.url.slice(1).split('?')[0]);if(!path.startsWith(root+'/')){res.writeHead(404);res.end();return}
 try{res.setHeader('Content-Type',({'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png'})[extname(path)]??'application/octet-stream');res.end(readFileSync(path))}catch{res.writeHead(404);res.end()}
})
await new Promise(r=>server.listen(4181,'127.0.0.1',r))
const profile=mkdtempSync('/tmp/tracker-bfcache-')
const flags=['--headless=new','--no-sandbox','--disable-dev-shm-usage','--no-first-run','--no-default-browser-check','--remote-debugging-address=127.0.0.1','--remote-debugging-port=0',`--user-data-dir=${profile}`,'about:blank']
const processBrowser=spawn(process.env.CHROME_BIN??'/usr/bin/chromium',flags,{stdio:['ignore','ignore','pipe']});let stderr='';processBrowser.stderr.on('data',b=>stderr+=b)
let browser
const report={flags:flags.map(f=>f.startsWith('--user-data-dir')?'--user-data-dir=<disposable regular profile>':f),notRestored:[],navigations:[],checks:[]}
try{
 // Read the endpoint from this freshly created profile only; never attach to
 // an unrelated browser that happens to occupy a fixed debugging port.
 let endpoint;for(let n=0;n<100;n++){try{const port=Number(readFileSync(profile+'/DevToolsActivePort','utf8').split('\n')[0]);if(Number.isInteger(port)&&port>0){const candidate=`http://127.0.0.1:${port}`;if((await fetch(candidate+'/json/version')).ok){endpoint=candidate;break}}}catch{}await new Promise(r=>setTimeout(r,100))}if(!endpoint)throw Error(stderr)
 browser=await chromium.connectOverCDP(endpoint);report.browser=browser.version();const ctx=browser.contexts()[0],a=ctx.pages()[0]
 await a.addInitScript(()=>{window.bfcacheEvidence={documentId:crypto.randomUUID(),shows:[],hides:[]};addEventListener('pageshow',e=>window.bfcacheEvidence.shows.push(e.persisted));addEventListener('pagehide',e=>window.bfcacheEvidence.hides.push(e.persisted))})
 const cdp=await ctx.newCDPSession(a);await cdp.send('Page.enable');cdp.on('Page.backForwardCacheNotUsed',e=>report.notRestored.push(e));cdp.on('Page.frameNavigated',e=>report.navigations.push({type:e.type,url:e.frame.url}))
 await a.goto(origin);await settled(a);await a.getByTestId('go-explore').click();await a.getByTestId('explore-card-hard75').click();await a.getByTestId('start-hard75').click();await a.getByTestId('task-hard75-diet').click();await a.waitForFunction(()=>document.querySelector('[data-testid="task-hard75-diet"]')?.getAttribute('aria-pressed')==='true')
 const initial=await snapshot(a),documentId=await a.evaluate(()=>window.bfcacheEvidence.documentId);const run=Object.keys(initial.state.instances)[0],day=initial.state.instances[run].startDate
 assert.equal(initial.state.instances[run].days[day].diet.done,true)
 await cdp.send('Page.navigate',{url:away});await a.waitForURL(away);await a.getByText('Local synthetic navigation target').waitFor()
 const b=await ctx.newPage();await b.goto(origin);await settled(b);assert.deepEqual(await snapshot(b),initial)
 await b.getByTestId('counter-plus-hard75-water').click();await b.waitForFunction(()=>document.querySelector('[data-testid="counter-amount-hard75-water"]')?.textContent?.includes('8 /'))
 const combined=await snapshot(b);assert.equal(combined.state.instances[run].days[day].diet.done,true);assert.equal(combined.state.instances[run].days[day].water.count,8);report.checks.push('A UI task retained; B acquired released lease and saved distinct water edit')
 const history=await cdp.send('Page.getNavigationHistory');await cdp.send('Page.navigateToHistoryEntry',{entryId:history.entries[history.currentIndex-1].id})
 // Avoid goBack/waitForLoadState: BFCache does not replay a cold load lifecycle.
 await a.waitForFunction(()=>location.host==='127.0.0.1:4181'&&window.bfcacheEvidence?.shows.length>0)
 report.evidence=await a.evaluate(()=>window.bfcacheEvidence);report.sameDocument=report.evidence.documentId===documentId
 report.restored=report.sameDocument&&report.evidence.shows.includes(true)
 if(!report.restored){report.result='BFCache MISS — restoration acceptance remains open';report.performance=await a.evaluate(()=>performance.getEntriesByType('navigation').map(n=>({type:n.type,notRestoredReasons:n.notRestoredReasons?.toJSON?.()})));console.log(JSON.stringify(report,null,2));process.exitCode=2}
 else{
 await a.getByTestId('storage-error').filter({hasText:/read-only/}).waitFor();await a.getByTestId('task-hard75-diet').click();await a.getByTestId('toast').filter({hasText:/read-only/}).waitFor();assert.deepEqual(await snapshot(b),combined);report.checks.push('True persisted restoration stays read-only; attempted UI edit preserves B and A data')
 await b.close();await a.reload();await settled(a);assert.deepEqual(await snapshot(a),combined);assert.equal(await a.getByTestId('task-hard75-diet').getAttribute('aria-pressed'),'true');assert.match(await a.getByTestId('counter-amount-hard75-water').innerText(),/8 \/ 128/)
 await a.getByTestId('task-hard75-workout1').click();await a.waitForFunction(()=>document.querySelector('[data-testid="task-hard75-workout1"]')?.getAttribute('aria-pressed')==='true');const edited=await snapshot(a);assert.equal(edited.state.instances[run].days[day].diet.done,true);assert.equal(edited.state.instances[run].days[day].water.count,8);assert.equal(edited.state.instances[run].days[day].workout1.done,true);assert.deepEqual(edited.photos,combined.photos)
 await a.getByTestId('tab-settings').click();const pending=a.waitForEvent('download');await a.getByTestId('export-btn').click();const out=JSON.parse(readFileSync(await(await pending).path(),'utf8'));assert.deepEqual({state:out.state,photos:out.photos},edited)
 await a.reload();await settled(a);assert.deepEqual(await snapshot(a),edited);report.checks.push('After B closes, explicit A reload preserves combined data, permits edit, and exports/reloads exactly');report.result='PASS genuine BFCache restoration and ownership recovery';console.log(JSON.stringify(report,null,2))
 }
}finally{
 mkdirSync('.smoke',{recursive:true});writeFileSync('.smoke/bfcache.json',JSON.stringify(report,null,2)+'\n');await browser?.close();processBrowser.kill();await new Promise(r=>server.close(r));rmSync(profile,{recursive:true,force:true})
}
