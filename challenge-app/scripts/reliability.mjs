import { snapshot, fixture } from './browser-storage.mjs'
// Isolated browser contexts and synthetic fixtures; no production/user storage.
import assert from 'node:assert/strict'
import { spawn, execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import { readFileSync, mkdtempSync, rmSync } from 'node:fs'
import { resolve, extname } from 'node:path'
import { chromium } from 'playwright-core'

const port = 4174
const origin = `http://127.0.0.1:${port}`
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', '127.0.0.1', '--port', String(port), '--strictPort'], { stdio: 'pipe' })
let log = ''
server.stdout.on('data', (chunk) => { log += chunk })
server.stderr.on('data', (chunk) => { log += chunk })
// Build a real sandboxed-origin test without weakening the app's Vite server.
execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build'], { stdio: 'pipe' })
const dist = resolve('dist')
const deniedServer = createServer((req, res) => {
  if (req.url === '/') {
    res.setHeader('Content-Type', 'text/html')
    res.end('<iframe title="Storage-denied app" sandbox="allow-scripts" src="/app/index.html" style="width:390px;height:844px"></iframe>')
    return
  }
  const file = resolve(dist, (req.url ?? '').replace(/^\/app\//, '').split('?')[0])
  if (!file.startsWith(dist + '/')) { res.writeHead(404); res.end(); return }
  try {
    res.setHeader('Access-Control-Allow-Origin', '*')
    res.setHeader('Content-Type', ({ '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png' })[extname(file)] ?? 'application/octet-stream')
    res.end(readFileSync(file))
  } catch { res.writeHead(404); res.end() }
})
await new Promise((done) => deniedServer.listen(4175, '127.0.0.1', done))
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN ?? '/usr/bin/chromium' })
let passed = 0
const failures = []
const empty = () => ({ version: 2, instances: {}, goals: [], counters: { tasksCompleted: 0, daysCompleted: 0, challengesFinished: 0 } })
const envelope = (state) => JSON.stringify({ state, version: 2 })

async function context(options = {}) {
  const profile = options.persistent ? mkdtempSync('/tmp/challenge-quota-') : null
  const ctx = profile ? await chromium.launchPersistentContext(profile,{executablePath:process.env.CHROME_BIN ?? '/usr/bin/chromium',timezoneId:'UTC'}) : await browser.newContext({ timezoneId: options.timezone ?? 'UTC', viewport: { width: 390, height: 844 } })
  if(profile) ctx.on('close',()=>rmSync(profile,{recursive:true,force:true}))
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.fulfill({ body: '', contentType: 'text/css' }))
  await ctx.addInitScript((fixture) => {
    if (sessionStorage.getItem('seeded')) return
    for (const [key, value] of Object.entries(fixture)) if (value !== null) localStorage.setItem(key, value)
    sessionStorage.setItem('seeded', 'yes')
  }, { 'challenges.v2': options.state ?? null, 'challenges.photos.v2': options.photos ?? null, 'challenges.restore.pending': options.journal ?? null, 'seventyFiveHard.v1': options.legacy ?? null })
  if (options.setup) await ctx.addInitScript(options.setup)
  const page = await ctx.newPage()
  if(options.quota){ctx.quotaSession=await ctx.newCDPSession(page);await ctx.quotaSession.send('Storage.overrideQuotaForOrigin',{origin,quotaSize:options.quota})}
  page.on('pageerror', (error) => failures.push('pageerror: ' + error.message))
  await page.goto(origin)
  await modules(page)
  return { ctx, page }
}
async function modules(page) {
  await page.evaluate(async () => {
    window.test = { store: (await import('/src/store/useAppStore.ts')).useAppStore,
      dates: await import('/src/lib/dates.ts'), logic: await import('/src/lib/logic.ts'),
      catalog: (await import('/src/lib/challenges.ts')).CATALOG }
  })
  await page.waitForFunction(() => window.test.store.getState().storageAccess !== 'opening')
}
async function check(name, run) {
  if(process.env.TEST_FILTER && !name.includes(process.env.TEST_FILTER)) return
  try { await run(); console.log('PASS', name); passed++ }
  catch (error) { failures.push(`${name}: ${error.stack}`); console.log('FAIL', name, error.stack) }
}

try {
  for (let n = 0; ; n++) {
    try { if ((await fetch(origin)).ok) break } catch { /* server starting */ }
    if (n > 100) throw new Error('Vite startup failed: ' + log)
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
  await check('goal creation date durable guard preserves earlier marks and counters', async () => {
    const state = empty()
    state.goals = [
      { id: 'future-unmarked', name: 'Synthetic future', emoji: '⭐', createdDate: '2026-01-06', archived: false, days: { '2026-01-04': true } },
      { id: 'future-marked', name: 'Synthetic old mark', emoji: '⭐', createdDate: '2026-01-06', archived: false, days: { '2026-01-05': true } },
    ]
    state.counters.tasksCompleted = 7
    const { ctx, page } = await context({ state: envelope(state) })
    try {
      await page.clock.setFixedTime(new Date('2026-01-05T12:00:00Z'))
      const before = await snapshot(page)
      for (const args of [['future-unmarked', '2026-01-05'], ['future-marked', '2026-01-05'], ['future-unmarked']]) {
        await page.evaluate(args => window.test.store.getState().toggleGoal(...args), args)
        assert.deepEqual(await snapshot(page), before)
      }
      await page.reload(); await modules(page); assert.deepEqual(await snapshot(page), before)
      await page.clock.setFixedTime(new Date('2026-01-06T12:00:00Z'))
      await page.evaluate(() => window.test.store.getState().toggleGoal('future-unmarked', '2026-01-06'))
      const after = await snapshot(page)
      const expected = structuredClone(before)
      expected.state.goals[0].days['2026-01-06'] = true
      expected.state.counters.tasksCompleted++
      assert.deepEqual(after, expected)
    } finally { await ctx.close() }
  })
  for (const timezone of ['UTC', 'America/New_York', 'Europe/Berlin', 'Pacific/Apia']) {
    await check(`local date, DST, leap day and Mon–Sun boundaries: ${timezone}`, async () => {
      const { ctx, page } = await context({ timezone })
      try {
        assert.deepEqual(await page.evaluate(() => {
          const d = window.test.dates
          return [d.addDays('2026-03-07', 2), d.dayNumFor('2026-03-07', '2026-03-09'),
            d.addDays('2026-10-31', 2), d.dayNumFor('2026-10-31', '2026-11-02'),
            d.dayNumFor('2026-03-28', '2026-03-30'), d.dayNumFor('2026-10-24', '2026-10-26'),
            d.addDays('2024-02-28', 1), d.mondayOf('2026-11-01'), d.mondayOf('2026-11-02'),
            d.toDateKey(new Date(2026, 10, 3, 0, 1))]
        }), ['2026-03-09', 3, '2026-11-02', 3, 3, 3, '2024-02-29', '2026-10-26', '2026-11-02', '2026-11-03'])
      } finally { await ctx.close() }
    })
  }
  await check('last day, elapsed finish, strict miss and weekly rest boundaries', async () => {
    const { ctx, page } = await context()
    try {
      const result = await page.evaluate(() => {
        const { dates: d, logic: l, catalog } = window.test
        const def = catalog.find((x) => x.id === 'hard75')
        const inst = { id: 'test', defId: def.id, startDate: '2026-01-01', days: {}, archived: false, softMode: false, finishCounted: false }
        const complete = Object.fromEntries(def.tasks.map((task) => [task.id, task.type === 'counter' ? { count: task.target } : { done: true }]))
        for (let day = 1; day <= 75; day++) inst.days[d.keyForDayNum(inst.startDate, day)] = structuredClone(complete)
        const last = d.keyForDayNum(inst.startDate, 75)
        const next = d.addDays(last, 1)
        const before = [l.completedCount(def, inst, last), l.isFinished(def, inst, last), l.isFinished(def, inst, next), l.firstFailDay(def, inst, next)]
        delete inst.days[last]
        const after = [l.completedCount(def, inst, next), l.firstFailDay(def, inst, last), l.firstFailDay(def, inst, next)]
        inst.days = { '2026-11-01': { workout: { rest: true } } }
        return { before, after, rest: [l.restUsedInWeek(inst, 'workout', '2026-11-01'), l.restUsedInWeek(inst, 'workout', '2026-11-02')] }
      })
      assert.deepEqual(result, { before: [75, false, true, null], after: [74, null, 75], rest: ['2026-11-01', null] })
    } finally { await ctx.close() }
  })
  const tiny = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
  const sample = () => {
    const state=empty(); state.instances.test={id:'test',defId:'hard75',startDate:'2026-01-01',softMode:false,archived:true,finishCounted:false,days:{'2026-01-01':{photo:{done:true},diet:{done:true}}}}
    return {state,photos:{'test:2026-01-01':tiny}}
  }
  async function exportUI(page) {
    await page.getByTestId('tab-settings').click();const download=page.waitForEvent('download');await page.getByTestId('export-btn').click()
    return JSON.parse(readFileSync(await (await download).path(),'utf8'))
  }
  async function importUI(page,data) {
    await page.waitForFunction(()=>document.querySelectorAll('[data-testid="toast"]').length===0);await page.getByTestId('tab-settings').click();page.once('dialog',d=>d.accept())
    await page.getByTestId('import-input').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'challenge-app-backup',version:2,...data}))})
    await page.getByTestId('toast').filter({hasText:/restored|not saved/}).last().waitFor()
  }
  for(const kind of ['valid v2','valid v1']) await check(`upgrade ${kind} preserves photos and backup compatibility`,async()=>{
    const source=sample();const legacy=JSON.stringify({startDate:'2026-01-01',softMode:false,days:{'2026-01-01':{photoDone:true,photo:tiny,diet:true,waterOz:8}}})
    const {ctx,page}=await context(kind==='valid v2'?{state:envelope(source.state),photos:JSON.stringify(source.photos)}:{legacy})
    try {
      const saved=await snapshot(page);assert.equal(Object.keys(saved.state.instances).length,1);assert.deepEqual(Object.values(saved.photos),[tiny]);
      if(kind==='valid v2')assert.deepEqual(saved,source)
      const exported=await exportUI(page);assert.deepEqual({state:exported.state,photos:exported.photos},saved)
      await page.reload();await modules(page);assert.deepEqual(await snapshot(page),saved)
      assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('challenges.v2')).version),3)
    }finally{await ctx.close()}
  })
  for(const [label,state,photos] of [['malformed JSON','{broken','{}'],['null state',envelope({...empty(),instances:null}),'{}'],['bad photos',envelope(empty()),'null'],['unknown version',JSON.stringify({state:empty(),version:900}),'{}']]) await check(`unreadable legacy ${label} stays preserved`,async()=>{
    const {ctx,page}=await context({state,photos});try{assert.ok(await page.getByTestId('storage-error').count());assert.deepEqual(await page.evaluate(()=>[localStorage.getItem('challenges.v2'),localStorage.getItem('challenges.photos.v2')]),[state,photos]);const out=await exportUI(page);assert.equal(out.state,state);assert.equal(out.photos,photos)}finally{await ctx.close()}
  })
  await check('interrupted legacy journal exports prior snapshot; explicit UI recovery upgrades atomically',async()=>{
    const source=sample(), journal=JSON.stringify({state:envelope(source.state),photos:JSON.stringify(source.photos)})
    const {ctx,page}=await context({state:envelope(empty()),photos:'{}',journal});try{
      assert.ok(await page.getByTestId('storage-error').count());const out=await exportUI(page);assert.deepEqual({state:out.state,photos:out.photos},source)
      await importUI(page,out);await page.reload();await modules(page);assert.deepEqual(await snapshot(page),source)
    }finally{await ctx.close()}
  })
  await check('aborted upgrade preserves original source and is retryable after reload',async()=>{
    const source=sample();const {ctx,page}=await context({state:envelope(source.state),photos:JSON.stringify(source.photos),setup:()=>{
      const put=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(value,key){if(key==='photos'&&!sessionStorage.getItem('failed')){sessionStorage.setItem('failed','yes');throw new DOMException('injected','QuotaExceededError')}return put.call(this,value,key)}
    }});try{
      assert.ok(await page.getByTestId('storage-error').count());assert.equal((await snapshot(page)).state,null)
      assert.equal(await page.evaluate(()=>localStorage.getItem('challenges.v2')),envelope(source.state));assert.deepEqual((await exportUI(page)).photos,source.photos)
      await page.reload();await modules(page);assert.deepEqual(await snapshot(page),source)
    }finally{await ctx.close()}
  })
  await check('cleanup failure leaves committed database authoritative and retains source',async()=>{
    const source=sample();const {ctx,page}=await context({state:envelope(source.state),photos:JSON.stringify(source.photos),setup:()=>{
      const put=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='challenges.v2'&&JSON.parse(value).version===3)throw new DOMException('injected','QuotaExceededError');return put.call(this,key,value)}
    }});try{assert.deepEqual(await snapshot(page),source);assert.equal(await page.evaluate(()=>localStorage.getItem('challenges.v2')),envelope(source.state));await page.reload();await modules(page);assert.deepEqual(await snapshot(page),source)}finally{await ctx.close()}
  })
  await check('photo transaction request abort preserves state/photos; unrelated goal saves afterward',async()=>{
    const {ctx,page}=await context();try{
      await importUI(page,sample());const before=await snapshot(page)
      await page.evaluate(()=>{const put=IDBObjectStore.prototype.put;window.photoAbortCount=0;window.undo=()=>IDBObjectStore.prototype.put=put;IDBObjectStore.prototype.put=function(value,key){const r=put.call(this,value,key);if(key==='photos')r.addEventListener('success',()=>{window.photoAbortCount++;this.transaction.abort()});return r}})
      await importUI(page,{state:empty(),photos:{}});assert.equal(await page.evaluate(()=>window.photoAbortCount),1,'the transaction abort injection must actually execute');assert.deepEqual(await snapshot(page),before);assert.deepEqual((await exportUI(page)).photos,before.photos)
      await page.evaluate(()=>window.undo());await page.getByTestId('tab-today').click();await page.getByTestId('add-goal-btn').click();await page.getByTestId('goal-name-input').fill('After aborted photo save');await page.getByTestId('goal-save').click();await page.getByRole('dialog').waitFor({state:'detached'})
      const after=await snapshot(page);assert.equal(after.state.goals.length,1);assert.deepEqual(after.photos,before.photos);await page.reload();await modules(page);assert.deepEqual(await snapshot(page),after)
    }finally{await ctx.close()}
  })
  await check('real browser quota enforcement rejects oversized import without losing existing data',async()=>{
    const {ctx,page}=await context({persistent:true,quota:100000});const cdp=ctx.quotaSession;try{
      await importUI(page,sample());const before=await snapshot(page)
      const usage=await cdp.send('Storage.getUsageAndQuota',{origin});assert.equal(usage.overrideActive,true);assert.equal(usage.quota,100000)
      console.log('QUOTA',await cdp.send('Storage.getUsageAndQuota',{origin})); const oversized=sample();oversized.photos['test:2026-01-01']=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=c.height=640;const x=c.getContext('2d'),im=x.createImageData(640,640);let seed=541;for(let i=0;i<im.data.length;i+=4){for(let j=0;j<3;j++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;im.data[i+j]=seed>>>24}im.data[i+3]=255}x.putImageData(im,0,0);return c.toDataURL('image/png')})
      await importUI(page,oversized);console.log('AFTER',await cdp.send('Storage.getUsageAndQuota',{origin}), 'photoLength',Object.values((await snapshot(page)).photos)[0]?.length);assert.match(await page.getByTestId('storage-error').innerText(),/not saved/);assert.deepEqual(await snapshot(page),before);assert.deepEqual((await exportUI(page)).photos,before.photos)
      await page.getByTestId('tab-today').click();await page.getByTestId('add-goal-btn').click();await page.getByTestId('goal-name-input').fill('After quota rejection');await page.getByTestId('goal-save').click();await page.getByRole('dialog').waitFor({state:'detached'});assert.equal((await snapshot(page)).state.goals.length,1)
      await page.getByTestId('tab-explore').click();await page.getByTestId('explore-card-hard75').click();await page.getByTestId('start-hard75').click()
      const now=new Date();await page.clock.setFixedTime(now)
      const png=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=c.height=240;const x=c.getContext('2d'),im=x.createImageData(240,240);let seed=421;for(let i=0;i<im.data.length;i+=4){for(let j=0;j<3;j++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;im.data[i+j]=seed>>>24}im.data[i+3]=255}x.putImageData(im,0,0);return c.toDataURL().split(',')[1]})
      let rejected=false
      for(let day=0;day<8;day++){
        await page.clock.setFixedTime(new Date(now.getTime()+day*86400000));await page.evaluate(()=>document.dispatchEvent(new Event("visibilitychange")));const prior=await snapshot(page)
        await page.getByTestId('photo-input-hard75').setInputFiles({name:'synthetic-quota.png',mimeType:'image/png',buffer:Buffer.from(png,'base64')})
        await page.waitForFunction(()=>!window.test.store.getState().storageSaving)
        const failed=await page.evaluate(()=>window.test.store.getState().storageError)
        if(failed){assert.match(failed,/not saved/);assert.deepEqual(await snapshot(page),prior);const exported=await exportUI(page);assert.deepEqual({state:exported.state,photos:exported.photos},prior);rejected=true;break}
      }
      assert.equal(rejected,true,'real compressor uploads must reach the configured browser quota')
      const beforeGoal=await snapshot(page)
      await page.getByTestId('tab-today').click();await page.getByTestId('add-goal-btn').click();await page.getByTestId('goal-name-input').fill('After actual photo quota failure');await page.getByTestId('goal-save').click()
      await page.waitForFunction(()=>!window.test.store.getState().storageSaving)
      if(await page.getByRole('dialog').count()) {
        assert.match(await page.getByTestId('storage-error').innerText(),/not saved/);assert.deepEqual(await snapshot(page),beforeGoal)
        assert.equal(await page.getByTestId('goal-name-input').inputValue(),'After actual photo quota failure')
        await page.keyboard.press('Escape');await page.getByRole('dialog').waitFor({state:'detached'});const out=await exportUI(page);assert.deepEqual({state:out.state,photos:out.photos},beforeGoal)
        console.log('PASS actual quota also rejects tiny goal: prior state/export/draft preserved; retry after capacity restored')
        await cdp.send('Storage.overrideQuotaForOrigin',{origin})
        await page.getByTestId('tab-today').click();await page.getByTestId('add-goal-btn').click();await page.getByTestId('goal-name-input').fill('After actual photo quota failure');await page.getByTestId('goal-save').click()
      }
      await page.getByRole('dialog').waitFor({state:'detached'})
      const final=await snapshot(page);assert.equal(final.state.goals.length,2)
      await page.reload();await modules(page);assert.deepEqual(await snapshot(page),final)
      await cdp.send('Storage.overrideQuotaForOrigin',{origin})
    }finally{await cdp.send('Storage.overrideQuotaForOrigin',{origin});await ctx.close()}
  })
  await check('close during live photo transaction rolls back and releases writer lock',async()=>{
    const {ctx,page}=await context();try{
      await importUI(page,sample());const before=await snapshot(page)
      await page.evaluate(()=>{const put=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(value,key){const r=put.call(this,value,key);if(key==='photos')r.addEventListener('success',()=>{window.txPending=true;const keep=()=>{const q=this.get('meta');q.onsuccess=keep};keep()});return r}})
      await page.waitForFunction(()=>document.querySelectorAll('[data-testid="toast"]').length===0);await page.getByTestId('tab-settings').click();page.once('dialog',d=>d.accept());await page.getByTestId('import-input').setInputFiles({name:'synthetic.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'challenge-app-backup',version:2,state:empty(),photos:{}}))});await page.waitForFunction(()=>window.txPending);await page.close()
      const next=await ctx.newPage();await next.goto(origin);await modules(next);assert.deepEqual(await snapshot(next),before);assert.deepEqual((await exportUI(next)).photos,before.photos)
    }finally{await ctx.close()}
  })
  await check('same-origin tabs cannot edit concurrently; close and reload transfers ownership',async()=>{
    const {ctx,page}=await context();try{
      await page.evaluate(async()=>await window.test.store.getState().startChallenge('hard75'));const before=await snapshot(page)
      const other=await ctx.newPage();await other.goto(origin);await modules(other);assert.equal(await other.evaluate(()=>window.test.store.getState().storageAccess),'readonly')
      await other.evaluate(async()=>await window.test.store.getState().addGoal('Must not save','x'));assert.deepEqual(await snapshot(other),before)
      await page.close();await other.reload();await modules(other);assert.equal(await other.evaluate(()=>window.test.store.getState().storageAccess),'writer');await other.evaluate(async()=>await window.test.store.getState().addGoal('Now save','x'));assert.equal((await snapshot(other)).state.goals.length,1)
    }finally{await ctx.close()}
  })
  await check('queued duplicate starts and counter increments compute from committed state',async()=>{
    const {ctx,page}=await context();try{
      await page.evaluate(async()=>{const s=window.test.store.getState();await Promise.all([s.startChallenge('hard75'),s.startChallenge('hard75')]);const id=Object.keys(window.test.store.getState().instances)[0];await Promise.all(Array.from({length:20},()=>s.bumpCounter(id,'water',1)))})
      const saved=await snapshot(page);assert.equal(Object.keys(saved.state.instances).length,1);const inst=Object.values(saved.state.instances)[0];assert.equal(Object.values(inst.days)[0].water.count,128)
    }finally{await ctx.close()}
  })
  await check('external database revision blocks stale tab rather than overwriting',async()=>{
    const {ctx,page}=await context();try{const newer=sample();await fixture(page,newer);await page.evaluate(async()=>await window.test.store.getState().addGoal('stale','x'));assert.match(await page.getByTestId('storage-error').innerText(),/another tab/);assert.deepEqual(await snapshot(page),newer)}finally{await ctx.close()}
  })
  await check('invalid IDB snapshot exports raw recovery and never silently resets',async()=>{
    const {ctx,page}=await context();try{await fixture(page,{state:{...empty(),instances:null},photos:{raw:'preserve'}});await page.reload();await modules(page);assert.ok(await page.getByTestId('storage-error').count());const out=await exportUI(page);assert.equal(out.format,'challenge-app-idb-recovery');assert.equal(out.raw.meta.state.instances,null);assert.equal(out.raw.photos.raw,'preserve')}finally{await ctx.close()}
  })
  for(const mode of ['missing','rejected'])await check(`Web Locks ${mode} remains read-only without upgrade`,async()=>{
    const {ctx,page}=await context({setup:mode==='missing'?()=>Object.defineProperty(navigator,'locks',{value:undefined}):()=>Object.defineProperty(navigator,'locks',{value:{request:()=>Promise.reject(new Error('denied'))}})});try{assert.equal(await page.evaluate(()=>window.test.store.getState().storageAccess),'unavailable');assert.equal((await snapshot(page)).state,null)}finally{await ctx.close()}
  })
  await check('failed explicit recovery keeps the original legacy journal export',async()=>{
    const source=sample(),journal=JSON.stringify({state:envelope(source.state),photos:JSON.stringify(source.photos)})
    const {ctx,page}=await context({state:envelope(empty()),photos:'{}',journal});try{
      await page.evaluate(()=>{const put=IDBObjectStore.prototype.put;IDBObjectStore.prototype.put=function(value,key){if(key==='photos')throw new DOMException('injected','QuotaExceededError');return put.call(this,value,key)}})
      await importUI(page,sample());assert.equal(await page.evaluate(()=>localStorage.getItem('challenges.restore.pending')),journal)
      const out=await exportUI(page);assert.deepEqual({state:out.state,photos:out.photos},source)
      await page.reload();await modules(page);assert.equal(await page.evaluate(()=>localStorage.getItem('challenges.restore.pending')),journal)
    }finally{await ctx.close()}
  })
  await check('completed run counted once across queued reconciles and reload; archived writes blocked',async()=>{
    const {ctx,page}=await context();try{
      const source=await page.evaluate(()=>{const {catalog,dates}=window.test,def=catalog[0];const inst={id:'complete',defId:def.id,startDate:'2026-01-01',days:{},archived:false,softMode:false,finishCounted:false};for(let day=1;day<=75;day++)inst.days[dates.keyForDayNum(inst.startDate,day)]=Object.fromEntries(def.tasks.map(t=>[t.id,t.type==='counter'?{count:t.target}:{done:true}]));return {state:{version:2,instances:{complete:inst},goals:[],counters:{tasksCompleted:0,daysCompleted:0,challengesFinished:0}},photos:{}}})
      await fixture(page,source);await page.reload();await modules(page)
      await page.evaluate(async()=>{const s=window.test.store.getState();await Promise.all([s.reconcile(),s.reconcile()]);await s.archiveInstance('complete');await s.toggleTask('complete','diet')})
      const saved=await snapshot(page);assert.equal(saved.state.counters.challengesFinished,1);assert.equal(saved.state.instances.complete.days['2026-01-01'].diet.done,true)
      await page.reload();await modules(page);assert.deepEqual(await snapshot(page),saved)
    }finally{await ctx.close()}
  })
  await check('queued UI import does not confirm after leaving Settings',async()=>{
    const {ctx,page}=await context();try{
      await page.evaluate(async()=>{await window.test.store.getState().startChallenge('hard75');window.OriginalImage=window.Image;window.Image=class{set src(value){window.pendingImage=this}}})
      const before=await snapshot(page)
      await page.getByTestId('photo-input-hard75').setInputFiles({name:'synthetic.png',mimeType:'image/png',buffer:Buffer.from('synthetic')});await page.waitForFunction(()=>!!window.pendingImage)
      await page.getByTestId('tab-settings').click();let confirmations=0;page.on('dialog',d=>{confirmations++;void d.dismiss()})
      await page.getByTestId('import-input').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:'challenge-app-backup',version:2,...before}))})
      await page.getByTestId('tab-today').click();await page.evaluate(()=>{window.pendingImage.onerror();window.Image=window.OriginalImage})
      await page.waitForFunction(()=>!window.test.store.getState().storageSaving);assert.equal(confirmations,0);assert.deepEqual(await snapshot(page),before)
    }finally{await ctx.close()}
  })
  await check('real opaque origin denies storage safely',async()=>{
    const ctx=await browser.newContext();try{const page=await ctx.newPage();await page.goto('http://127.0.0.1:4175');const app=page.frameLocator('iframe');await app.getByTestId('storage-error').waitFor();assert.match(await app.getByTestId('storage-error').innerText(),/preserved|unavailable|blocked/)}finally{await ctx.close()}
  })
} finally { await browser.close(); server.kill(); deniedServer.close() }
console.log(`\n${passed} reliability checks passed; ${failures.length} failures`)
if(failures.length){console.error(failures.join('\n'));process.exitCode=1}
