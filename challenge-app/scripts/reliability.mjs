// Isolated browser contexts and synthetic fixtures; no production/user storage.
import assert from 'node:assert/strict'
import { spawn, execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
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
  const ctx = await browser.newContext({ timezoneId: options.timezone ?? 'UTC', viewport: { width: 390, height: 844 } })
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.fulfill({ body: '', contentType: 'text/css' }))
  await ctx.addInitScript((fixture) => {
    if (sessionStorage.getItem('seeded')) return
    for (const [key, value] of Object.entries(fixture)) if (value !== null) localStorage.setItem(key, value)
    sessionStorage.setItem('seeded', 'yes')
  }, { 'challenges.v2': options.state ?? null, 'challenges.photos.v2': options.photos ?? null, 'challenges.restore.pending': options.journal ?? null, 'seventyFiveHard.v1': options.legacy ?? null })
  if (options.setup) await ctx.addInitScript(options.setup)
  const page = await ctx.newPage()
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
  try { await run(); console.log('PASS', name); passed++ }
  catch (error) { failures.push(`${name}: ${error.stack}`); console.log('FAIL', name) }
}

try {
  for (let n = 0; ; n++) {
    try { if ((await fetch(origin)).ok) break } catch { /* server starting */ }
    if (n > 100) throw new Error('Vite startup failed: ' + log)
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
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
  await check('ordinary save failure preserves memory/disk and reports failure; reload retries', async () => {
    const { ctx, page } = await context()
    try {
      const result = await page.evaluate(() => {
        const { store } = window.test
        const original = Storage.prototype.setItem
        Storage.prototype.setItem = function(key, value) { if (key === 'challenges.v2') throw new DOMException('full', 'QuotaExceededError'); original.call(this, key, value) }
        store.getState().startChallenge('hard75')
        const s = store.getState()
        return { count: Object.keys(s.instances).length, disk: localStorage.getItem('challenges.v2'), error: s.storageError, toast: s.toast.msg }
      })
      assert.equal(result.count, 0); assert.equal(result.disk, null)
      assert.match(result.error, /not saved/); assert.match(result.toast, /not saved/)
      await page.reload(); await modules(page)
      assert.equal(await page.evaluate(() => { window.test.store.getState().startChallenge('hard75'); return Object.keys(window.test.store.getState().instances).length }), 1)
    } finally { await ctx.close() }
  })
  for (const [label, state, photos] of [
    ['malformed JSON', '{broken', '{}'], ['null nested state', envelope({ ...empty(), instances: null }), '{}'],
    ['corrupt photos', envelope(empty()), 'null'], ['unknown version', JSON.stringify({ state: empty(), version: 900 }), '{}'],
  ]) {
    await check(`preserve unreadable storage: ${label}`, async () => {
      const { ctx, page } = await context({ state, photos })
      try {
        const result = await page.evaluate(async () => {
          const s = window.test.store.getState()
          s.startChallenge('hard75'); s.navigate({ tab: 'settings' }); s.showToast('Ephemeral')
          return { error: window.test.store.getState().storageError, raw: localStorage.getItem('challenges.v2'), photos: localStorage.getItem('challenges.photos.v2'), recovery: JSON.parse(await s.exportRecoveryBlob().text()) }
        })
        assert.match(result.error, /could not be read/)
        assert.equal(result.raw, state); assert.equal(result.photos, photos)
        assert.equal(result.recovery.state, state); assert.equal(result.recovery.photos, photos)
      } finally { await ctx.close() }
    })
  }
  await check('duplicate starts/counter limits/unknown goals and archived runs are safe', async () => {
    const { ctx, page } = await context()
    try {
      const result = await page.evaluate(() => {
        const { store } = window.test
        store.getState().startChallenge('hard75'); store.getState().startChallenge('hard75')
        const id = Object.keys(store.getState().instances)[0]
        for (let i = 0; i < 40; i++) store.getState().bumpCounter(id, 'water', 1)
        store.getState().toggleGoal('missing')
        const before = store.getState().counters.tasksCompleted
        store.getState().archiveInstance(id)
        store.getState().toggleTask(id, 'diet')
        const inst = store.getState().instances[id]
        return { count: Object.keys(store.getState().instances).length, before, after: store.getState().counters.tasksCompleted, water: inst.days[store.getState().today].water.count, diet: inst.days[store.getState().today].diet ?? null }
      })
      assert.deepEqual(result, { count: 1, before: 1, after: 1, water: 128, diet: null })
    } finally { await ctx.close() }
  })
  await check('finished challenge counted once across duplicate reconcile and reload', async () => {
    const { ctx, page } = await context()
    try {
      const count = await page.evaluate(() => {
        const { store, dates, catalog } = window.test
        store.getState().startChallenge('hard75')
        const s = store.getState(), inst = Object.values(s.instances)[0], def = catalog.find((x) => x.id === 'hard75')
        inst.startDate = dates.addDays(s.today, -75)
        for (let day = 1; day <= 75; day++) inst.days[dates.keyForDayNum(inst.startDate, day)] = Object.fromEntries(def.tasks.map((task) => [task.id, task.type === 'counter' ? { count: task.target } : { done: true }]))
        // A fixture enters through the same validated import path as user data.
        const backup = { format: 'challenge-app-backup', version: 2, state: { version: 2, instances: s.instances, goals: s.goals, counters: s.counters }, photos: {} }
        store.getState().importBackupText(JSON.stringify(backup), () => true)
        store.getState().reconcile(); store.getState().reconcile()
        return store.getState().counters.challengesFinished
      })
      assert.equal(count, 1)
      await page.reload(); await modules(page)
      assert.equal(await page.evaluate(() => window.test.store.getState().counters.challengesFinished), 1)
    } finally { await ctx.close() }
  })
  await check('stale tab cannot overwrite newer progress', async () => {
    const { ctx, page } = await context()
    try {
      await page.evaluate(() => window.test.store.getState().startChallenge('hard75'))
      const other = await ctx.newPage(); await other.goto(origin); await modules(other)
      await page.evaluate(() => { const s = window.test.store.getState(); s.toggleTask(Object.keys(s.instances)[0], 'diet') })
      const result = await other.evaluate(() => {
        const s = window.test.store.getState(), id = Object.keys(s.instances)[0]
        s.navigate({ tab: 'settings' }); s.showToast('Navigation does not save')
        s.toggleTask(id, 'read')
        return { error: window.test.store.getState().storageError, persisted: JSON.parse(localStorage.getItem('challenges.v2')).state.instances[id].days[s.today] }
      })
      assert.match(result.error, /read-only|another tab/); assert.deepEqual(result.persisted, { diet: { done: true } })
      await page.close()
      await other.reload(); await modules(other)
      assert.equal(await other.evaluate(() => window.test.store.getState().storageError), null)
    } finally { await ctx.close() }
  })
  await check('interrupted multi-key save preserves bytes and exports prior backup for explicit restore', async () => {
    const prior = { state: envelope(empty()), photos: '{}' }
    const during = { ...empty(), goals: [{ id: 'goal', name: 'Synthetic', emoji: 'x', createdDate: '2026-01-01', archived: false, days: {} }] }
    const journal = JSON.stringify(prior)
    const { ctx, page } = await context({ state: envelope(during), photos: '{}', journal })
    try {
      const result = await page.evaluate(async () => {
        const { store } = window.test, s = store.getState()
        s.startChallenge('hard75')
        const pending = localStorage.getItem('challenges.restore.pending')
        const disk = localStorage.getItem('challenges.v2')
        const text = await s.exportRecoveryBlob().text()
        const restored = s.importBackupText(text, () => true)
        return { pending, disk, restored, after: store.getState().goals.length, journal: localStorage.getItem('challenges.restore.pending'), error: store.getState().storageError }
      })
      assert.equal(result.pending, journal); assert.equal(result.disk, envelope(during))
      assert.equal(result.restored.ok, true); assert.equal(result.after, 0); assert.equal(result.journal, null); assert.equal(result.error, null)
    } finally { await ctx.close() }
  })
  await check('restart failure preserves prior photo and run; journal removed after rollback', async () => {
    const { ctx, page } = await context()
    try {
      const result = await page.evaluate(() => {
        const { store } = window.test
        store.getState().startChallenge('hard75')
        const s = store.getState(), id = Object.keys(s.instances)[0]
        const state = { version: 2, instances: structuredClone(s.instances), goals: [], counters: s.counters }
        state.instances[id].days[s.today] = { diet: { done: true } }
        s.importBackupText(JSON.stringify({ format: 'challenge-app-backup', version: 2, state, photos: { [`${id}:${s.today}`]: 'data:image/png;base64,AA==' } }), () => true)
        const before = [localStorage.getItem('challenges.v2'), localStorage.getItem('challenges.photos.v2')]
        const original = Storage.prototype.setItem
        Storage.prototype.setItem = function(key, value) { if (key === 'challenges.v2') throw new DOMException('full', 'QuotaExceededError'); original.call(this, key, value) }
        store.getState().restartInstance(id)
        return { before, after: [localStorage.getItem('challenges.v2'), localStorage.getItem('challenges.photos.v2')], journal: localStorage.getItem('challenges.restore.pending'), done: store.getState().instances[id].days[s.today].diet.done, error: store.getState().storageError }
      })
      assert.deepEqual(result.before, result.after); assert.equal(result.journal, null); assert.equal(result.done, true); assert.match(result.error, /not saved/)
    } finally { await ctx.close() }
  })
  await check('upload completing after day rollover does not mark a different day', async () => {
    const { ctx, page } = await context()
    try {
      const result = await page.evaluate(async () => {
        const { store, dates } = window.test
        store.getState().startChallenge('hard75')
        const id = Object.keys(store.getState().instances)[0]
        const OriginalImage = window.Image
        window.Image = class { set src(_value) { window.pendingImage = this } }
        const upload = store.getState().attachPhoto(id, 'photo', new File(['synthetic'], 'test.png'))
        store.setState({ today: dates.addDays(store.getState().today, 1) })
        window.pendingImage.onerror()
        await upload
        window.Image = OriginalImage
        return { days: store.getState().instances[id].days, photos: localStorage.getItem('challenges.photos.v2'), toast: store.getState().toast.msg }
      })
      assert.deepEqual(result.days, {}); assert.equal(result.photos, null); assert.match(result.toast, /changed while reading/)
    } finally { await ctx.close() }
  })
  await check('failed rollback retains recovery journal through reload', async () => {
    const { ctx, page } = await context()
    try {
      const result = await page.evaluate(async () => {
        const { store } = window.test
        store.getState().startChallenge('hard75')
        const s = store.getState(), id = Object.keys(s.instances)[0]
        const state = { version: 2, instances: s.instances, goals: [], counters: s.counters }
        s.importBackupText(JSON.stringify({ format: 'challenge-app-backup', version: 2, state, photos: { [`${id}:${s.today}`]: 'data:image/png;base64,AA==' } }), () => true)
        const before = [localStorage.getItem('challenges.v2'), localStorage.getItem('challenges.photos.v2')]
        const original = Storage.prototype.setItem
        let photoWrites = 0
        Storage.prototype.setItem = function(key, value) {
          if (key === 'challenges.v2' || (key === 'challenges.photos.v2' && ++photoWrites > 1)) throw new DOMException('full', 'QuotaExceededError')
          original.call(this, key, value)
        }
        store.getState().deleteInstance(id)
        const journal = JSON.parse(localStorage.getItem('challenges.restore.pending'))
        return { before, journal, stillInMemory: !!store.getState().instances[id] }
      })
      assert.equal(result.journal.state, result.before[0]); assert.equal(result.journal.photos, result.before[1]); assert.equal(result.stillInMemory, true)
      await page.reload(); await modules(page)
      const recovered = await page.evaluate(async () => {
        const s = window.test.store.getState(), message = s.storageError
        const restored = s.importBackupText(await s.exportRecoveryBlob().text(), () => true)
        return { message, restored, state: localStorage.getItem('challenges.v2'), photos: localStorage.getItem('challenges.photos.v2') }
      })
      assert.match(recovered.message, /interrupted save/); assert.equal(recovered.restored.ok, true)
      assert.equal(recovered.state, result.before[0]); assert.equal(recovered.photos, result.before[1])
    } finally { await ctx.close() }
  })
  await check('user action refreshes a stale local day before writing', async () => {
    const { ctx, page } = await context()
    try {
      const result = await page.evaluate(() => {
        const { store, dates } = window.test
        store.getState().startChallenge('hard75')
        const id = Object.keys(store.getState().instances)[0], today = dates.todayKey()
        store.setState({ today: dates.addDays(today, -1) })
        store.getState().toggleTask(id, 'diet')
        return { today, key: Object.keys(store.getState().instances[id].days)[0] }
      })
      assert.equal(result.today, result.key)
    } finally { await ctx.close() }
  })
  await check('rest control keyboard activation and dialog focus/escape', async () => {
    const { ctx, page } = await context()
    try {
      await page.evaluate(() => window.test.store.getState().startChallenge('soft75'))
      const rest = page.getByTestId('rest-soft75')
      await rest.focus(); await page.keyboard.press('Space')
      assert.equal(await rest.getAttribute('aria-pressed'), 'true')
      assert.equal(await page.getByTestId('task-soft75-workout').getAttribute('aria-pressed'), 'true')
      await rest.focus(); await page.keyboard.press('Enter')
      assert.equal(await rest.getAttribute('aria-pressed'), 'false')
      await page.getByTestId('add-goal-btn').click()
      const sheet = page.getByRole('dialog', { name: 'New goal' })
      await sheet.waitFor()
      assert.equal(await page.getByRole('textbox', { name: 'Goal name' }).evaluate((e) => e === document.activeElement), true)
      await page.getByRole('button', { name: 'Close dialog' }).focus()
      await page.keyboard.press('Shift+Tab')
      assert.equal(await sheet.evaluate((e) => e.contains(document.activeElement)), true)
      await page.keyboard.press('Escape')
      await sheet.waitFor({ state: 'detached' })
      assert.equal(await page.getByTestId('add-goal-btn').evaluate((e) => e === document.activeElement), true)
    } finally { await ctx.close() }
  })

  await check('failed explicit recovery retains the original recovery journal', async () => {
    const prior = { state: envelope(empty()), photos: '{"old:2026-01-01":"data:image/png;base64,AA=="}' }
    const journal = JSON.stringify(prior)
    const during = { ...empty(), goals: [{ id: 'goal', name: 'Synthetic', emoji: 'x', createdDate: '2026-01-01', archived: false, days: {} }] }
    const { ctx, page } = await context({ state: envelope(during), photos: '{}', journal })
    try {
      const result = await page.evaluate(async () => {
        const s = window.test.store.getState()
        const text = await s.exportRecoveryBlob().text()
        const original = Storage.prototype.setItem
        Storage.prototype.setItem = function(key, value) { if (key === 'challenges.v2') throw new DOMException('full', 'QuotaExceededError'); original.call(this, key, value) }
        const response = s.importBackupText(text, () => true)
        return { response, journal: localStorage.getItem('challenges.restore.pending'), state: localStorage.getItem('challenges.v2'), photos: localStorage.getItem('challenges.photos.v2') }
      })
      assert.equal(result.response.ok, false); assert.equal(result.journal, journal)
      assert.equal(result.state, envelope(during)); assert.equal(result.photos, '{}')
    } finally { await ctx.close() }
  })
  await check('failed goal save retains the editable draft and announces error', async () => {
    const { ctx, page } = await context()
    try {
      await page.getByTestId('add-goal-btn').click()
      await page.getByTestId('goal-name-input').fill('Keep this draft')
      await page.evaluate(() => {
        const original = Storage.prototype.setItem
        Storage.prototype.setItem = function(key, value) { if (key === 'challenges.v2') throw new DOMException('full', 'QuotaExceededError'); original.call(this, key, value) }
      })
      await page.getByTestId('goal-save').click()
      assert.equal(await page.getByTestId('goal-name-input').inputValue(), 'Keep this draft')
      assert.equal(await page.getByRole('dialog', { name: 'New goal' }).count(), 1)
      assert.equal(await page.evaluate(() => document.getElementById('root').inert), true)
      assert.match(await page.getByRole('dialog').getByRole('alert').textContent(), /not saved/)
      await page.keyboard.press('Escape')
      assert.equal(await page.evaluate(() => document.getElementById('root').inert), false)
    } finally { await ctx.close() }
  })

  await check('malformed legacy imports cannot replace progress or create invalid state', async () => {
    const { ctx, page } = await context()
    try {
      const result = await page.evaluate(() => {
        const { store } = window.test
        store.getState().startChallenge('hard75')
        const before = localStorage.getItem('challenges.v2')
        const variants = [
          '{"startDate":"2026-01-01","days":{"2026-01-01":{"waterOz":1e400}}}',
          JSON.stringify({ startDate: '2026-01-01', days: { '2026-01-01': { diet: 'yes' } } }),
          JSON.stringify({ startDate: '2026-01-01', days: { '2026-02-30': {} } }),
        ]
        const rejected = variants.map((text) => !store.getState().importBackupText(text, () => true).ok)
        return { before, after: localStorage.getItem('challenges.v2'), rejected }
      })
      assert.deepEqual(result.rejected, [true, true, true]); assert.equal(result.before, result.after)
    } finally { await ctx.close() }
  })
  await check('snapshot comparison detects external writes without a storage event', async () => {
    const { ctx, page } = await context()
    try {
      const result = await page.evaluate(() => {
        const { store } = window.test
        store.getState().startChallenge('hard75')
        const s = store.getState(), id = Object.keys(s.instances)[0]
        const raw = JSON.parse(localStorage.getItem('challenges.v2'))
        raw.state.instances[id].days[s.today] = { diet: { done: true } }
        // Same-document writes generate no storage event for this document.
        localStorage.setItem('challenges.v2', JSON.stringify(raw))
        s.toggleTask(id, 'read')
        return { error: store.getState().storageError, days: JSON.parse(localStorage.getItem('challenges.v2')).state.instances[id].days[s.today] }
      })
      assert.match(result.error, /another tab/); assert.deepEqual(result.days, { diet: { done: true } })
    } finally { await ctx.close() }
  })

  await check('real Web Locks contention serializes simultaneous tabs and transfers after close', async () => {
    const ctx = await browser.newContext()
    try {
      await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.fulfill({ body: '', contentType: 'text/css' }))
      const pages = await Promise.all([ctx.newPage(), ctx.newPage()])
      await Promise.all(pages.map((page) => page.goto(origin)))
      await Promise.all(pages.map(modules))
      const access = await Promise.all(pages.map((page) => page.evaluate(() => window.test.store.getState().storageAccess)))
      assert.deepEqual([...access].sort(), ['readonly', 'writer'])
      const owner = pages[access.indexOf('writer')], reader = pages[access.indexOf('readonly')]
      await Promise.all(pages.map((page) => page.evaluate(() => window.test.store.getState().startChallenge('hard75'))))
      await reader.reload(); await modules(reader)
      const result = await Promise.all(pages.map((page) => page.evaluate(() => {
        const s = window.test.store.getState(), id = Object.keys(s.instances)[0]
        for (let i = 0; i < 16; i++) window.test.store.getState().bumpCounter(id, 'water', 1)
        return { access: window.test.store.getState().storageAccess, error: window.test.store.getState().storageError }
      })))
      assert.equal(result.filter((r) => r.access === 'writer').length, 1)
      const denied = await reader.evaluate(() => {
        const s = window.test.store.getState()
        let exportBlocked = false
        try { s.exportRecoveryBlob() } catch { exportBlocked = true }
        let confirmations = 0
        const imported = s.importBackupText(JSON.stringify({ format: 'challenge-app-backup', version: 2,
          state: { version: 2, instances: {}, goals: [], counters: { tasksCompleted: 0, daysCompleted: 0, challengesFinished: 0 } }, photos: {} }), () => { confirmations++; return true }).ok
        return { exportBlocked, confirmations, erased: s.eraseAll(), imported }
      })
      assert.deepEqual(denied, { exportBlocked: true, confirmations: 0, erased: false, imported: false })
      const held = await owner.evaluate(async () => (await navigator.locks.query()).held.filter((lock) => lock.name === 'challenge-app:storage-writer:v2').length)
      assert.equal(held, 1)
      await owner.close()
      await reader.reload(); await modules(reader)
      const after = await reader.evaluate(() => {
        const s = window.test.store.getState(), id = Object.keys(s.instances)[0]
        s.toggleTask(id, 'diet')
        return { access: s.storageAccess, count: Object.keys(s.instances).length, day: window.test.store.getState().instances[id].days[s.today] }
      })
      assert.equal(after.access, 'writer'); assert.equal(after.count, 1)
      assert.deepEqual(after.day, { water: { count: 128 }, diet: { done: true } })
    } finally { await ctx.close() }
  })
  await check('real opaque-origin sandbox denies storage without crashing or accepting writes', async () => {
    const ctx = await browser.newContext()
    try {
      await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.fulfill({ body: '', contentType: 'text/css' }))
      const page = await ctx.newPage()
      page.on('pageerror', (error) => failures.push('sandbox pageerror: ' + error.message))
      await page.goto('http://127.0.0.1:4175/')
      const app = page.frameLocator('iframe')
      await app.getByTestId('storage-error').waitFor()
      const frame = page.frames().find((candidate) => candidate !== page.mainFrame())
      assert.equal(await frame.evaluate(() => { try { localStorage.getItem('x'); return 'allowed' } catch (error) { return error.name } }), 'SecurityError')
      assert.match(await app.getByTestId('storage-error').textContent(), /storage is blocked/)
      await app.getByTestId('tab-explore').click()
      await app.getByTestId('explore-card-hard75').click()
      await app.getByTestId('start-hard75').click()
      assert.equal(await app.getByTestId('section-hard75').count(), 0)
      await app.getByTestId('tab-settings').click()
      await app.getByTestId('export-btn').click()
      await app.getByRole('status').filter({ hasText: 'cannot be read' }).waitFor()
    } finally { await ctx.close() }
  })
  for (const target of ['challenges.restore.pending', 'challenges.photos.v2', 'challenges.v2', 'seventyFiveHard.v1.migrated', 'remove-legacy']) {
    await check(`simulated migration failure preserves source and retries: ${target}`, async () => {
      const legacy = JSON.stringify({ startDate: '2026-11-03', softMode: true, days: { '2026-11-03': { diet: true, photoDone: true, photo: 'data:image/png;base64,AA==' } } })
      const { ctx, page } = await context()
      // This case needs fault injection before migration, so recreate the page
      // with an init script and clean synthetic storage in the same context.
      try {
        await page.close()
        const testPage = await ctx.newPage()
        await testPage.addInitScript(({ target, legacy }) => {
          if (sessionStorage.getItem('disableFault')) return
          localStorage.clear()
          localStorage.setItem('seventyFiveHard.v1', legacy)
          const set = Storage.prototype.setItem, remove = Storage.prototype.removeItem
          Storage.prototype.setItem = function(key, value) {
            if (key === target) throw new DOMException('synthetic quota', 'QuotaExceededError')
            return set.call(this, key, value)
          }
          Storage.prototype.removeItem = function(key) {
            if (target === 'remove-legacy' && key === 'seventyFiveHard.v1') throw new DOMException('synthetic denial', 'SecurityError')
            return remove.call(this, key)
          }
        }, { target, legacy })
        await testPage.goto(origin); await modules(testPage)
        const result = await testPage.evaluate(() => ({ source: localStorage.getItem('seventyFiveHard.v1'), state: localStorage.getItem('challenges.v2'), error: window.test.store.getState().storageError }))
        assert.equal(result.source, legacy)
        if (target.startsWith('challenges.')) { assert.equal(result.state, null); assert.match(result.error, /not saved/) }
        else assert.equal(Object.keys(JSON.parse(result.state).state.instances).length, 1)
        await testPage.evaluate(() => sessionStorage.setItem('disableFault', 'yes'))
        await testPage.reload(); await modules(testPage)
        const after = await testPage.evaluate(() => ({ count: Object.keys(window.test.store.getState().instances).length,
          archive: localStorage.getItem('seventyFiveHard.v1.migrated'), source: localStorage.getItem('seventyFiveHard.v1'), error: window.test.store.getState().storageError }))
        assert.equal(after.count, 1); assert.equal(after.error, null)
        if (target === 'seventyFiveHard.v1.migrated') assert.equal(after.source, legacy)
        else assert.equal(after.archive, legacy)
      } finally { await ctx.close() }
    })
  }

  for (const mode of ['missing', 'rejected']) {
    await check(`simulated ${mode} Web Locks stays read-only without migrating or replacing data`, async () => {
      const legacy = JSON.stringify({ startDate: '2026-11-03', days: {} })
      const { ctx, page } = await context({ legacy, setup: mode === 'missing'
        ? () => Object.defineProperty(navigator, 'locks', { value: undefined })
        : () => Object.defineProperty(navigator, 'locks', { value: { request: () => Promise.reject(new DOMException('denied', 'SecurityError')) } }) })
      try {
        const result = await page.evaluate(() => {
          const s = window.test.store.getState()
          s.startChallenge('hard75')
          const erased = s.eraseAll()
          return { access: s.storageAccess, erased, state: localStorage.getItem('challenges.v2'), source: localStorage.getItem('seventyFiveHard.v1'), message: window.test.store.getState().storageError }
        })
        assert.equal(result.access, 'unavailable'); assert.equal(result.erased, false)
        assert.equal(result.state, null); assert.equal(result.source, legacy); assert.match(result.message, /read-only/)
      } finally { await ctx.close() }
    })
  }
  await check('malformed legacy migration preserves raw source and blocks ordinary replacement', async () => {
    const legacy = '{broken legacy source'
    const { ctx, page } = await context({ legacy })
    try {
      const result = await page.evaluate(async () => {
        const s = window.test.store.getState()
        s.startChallenge('hard75')
        return { state: localStorage.getItem('challenges.v2'), source: localStorage.getItem('seventyFiveHard.v1'),
          message: window.test.store.getState().storageError, recovery: JSON.parse(await s.exportRecoveryBlob().text()) }
      })
      assert.equal(result.state, null); assert.equal(result.source, legacy)
      assert.match(result.message, /could not be migrated/); assert.equal(result.recovery.legacy, legacy)
    } finally { await ctx.close() }
  })
  await check('pagehide revokes writer permission before releasing the lock', async () => {
    const { ctx, page } = await context()
    try {
      const result = await page.evaluate(() => {
        const { store } = window.test
        store.getState().startChallenge('hard75')
        const before = localStorage.getItem('challenges.v2')
        // Synthetic lifecycle event; real close/takeover is covered separately.
        window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }))
        store.getState().eraseAll()
        return { before, after: localStorage.getItem('challenges.v2'), access: store.getState().storageAccess }
      })
      assert.equal(result.before, result.after); assert.equal(result.access, 'readonly')
    } finally { await ctx.close() }
  })

  await check('simulated interrupted first migration exports legacy source rather than an empty backup', async () => {
    const legacy = JSON.stringify({ startDate: '2026-11-03', softMode: true, days: { '2026-11-03': { diet: true } } })
    const state = empty()
    state.instances.migrating = { id: 'migrating', defId: 'hard75', startDate: '2026-11-03', softMode: true, archived: false, finishCounted: false, days: {} }
    const journal = JSON.stringify({ state: null, photos: null })
    const { ctx, page } = await context({ state: envelope(state), photos: '{}', legacy, journal })
    try {
      const result = await page.evaluate(async () => {
        const s = window.test.store.getState(), recovery = await s.exportRecoveryBlob().text()
        const restored = s.importBackupText(recovery, () => true)
        return { recovery, restored, source: localStorage.getItem('seventyFiveHard.v1'), journal: localStorage.getItem('challenges.restore.pending'),
          done: Object.values(window.test.store.getState().instances)[0].days['2026-11-03']?.diet?.done }
      })
      assert.equal(result.recovery, legacy); assert.equal(result.source, legacy)
      assert.equal(result.restored.ok, true); assert.equal(result.done, true); assert.equal(result.journal, null)
    } finally { await ctx.close() }
  })

  await check('self-review: a one-shot photo read failure cannot delete unrelated photos', async () => {
    const { ctx, page } = await context()
    try {
      const result = await page.evaluate(() => {
        const { store } = window.test
        store.getState().startChallenge('hard75')
        const s = store.getState(), id = Object.keys(s.instances)[0]
        const state = { version: 2, instances: s.instances, goals: [], counters: s.counters }
        s.importBackupText(JSON.stringify({ format: 'challenge-app-backup', version: 2, state,
          photos: { [`${id}:${s.today}`]: 'data:image/png;base64,AA==', 'other:2026-01-01': 'data:image/png;base64,BB==' } }), () => true)
        const before = [localStorage.getItem('challenges.v2'), localStorage.getItem('challenges.photos.v2')]
        const get = Storage.prototype.getItem
        let failed = false
        Storage.prototype.getItem = function(key) {
          if (key === 'challenges.photos.v2' && !failed) { failed = true; throw new DOMException('synthetic read denial', 'SecurityError') }
          return get.call(this, key)
        }
        store.getState().restartInstance(id)
        return { before, after: [localStorage.getItem('challenges.v2'), localStorage.getItem('challenges.photos.v2')], error: store.getState().storageError }
      })
      assert.deepEqual(result.before, result.after); assert.match(result.error, /Photos could not be read/)
    } finally { await ctx.close() }
  })
  await check('self-review: recovery export after a failed save is directly restorable when stored data is valid', async () => {
    const { ctx, page } = await context()
    try {
      const result = await page.evaluate(async () => {
        const { store } = window.test
        store.getState().startChallenge('hard75')
        const before = localStorage.getItem('challenges.v2')
        const set = Storage.prototype.setItem
        Storage.prototype.setItem = function(key, value) { if (key === 'challenges.v2') throw new DOMException('full', 'QuotaExceededError'); return set.call(this, key, value) }
        store.getState().addGoal('Should not save', 'x')
        const text = await store.getState().exportRecoveryBlob().text()
        Storage.prototype.setItem = set
        const restored = store.getState().importBackupText(text, () => true)
        return { before, after: localStorage.getItem('challenges.v2'), format: JSON.parse(text).format, restored }
      })
      assert.equal(result.format, 'challenge-app-backup'); assert.equal(result.restored.ok, true)
      assert.equal(result.before, result.after)
    } finally { await ctx.close() }
  })

} finally {
  await browser.close()
  server.kill()
  deniedServer.close()
}
console.log(`\n${passed} reliability checks passed; ${failures.length} failures`)
if (failures.length) { console.error(failures.join('\n')); process.exitCode = 1 }
