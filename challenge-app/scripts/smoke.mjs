// End-to-end smoke suite: builds the app, serves the production bundle with
// `vite preview`, and drives it in headless Chromium. Nonzero exit on failure.
// Screenshots land in challenge-app/.smoke/ (gitignored).

import { execSync, spawn } from 'node:child_process'
import { mkdirSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { chromium } from 'playwright-core'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SHOTS = path.join(ROOT, '.smoke')
const CHROME = process.env.CHROME_BIN ?? '/opt/pw-browsers/chromium-1194/chrome-linux/chrome'
const PORT = 4173
const URL_BASE = `http://127.0.0.1:${PORT}/`

mkdirSync(SHOTS, { recursive: true })

console.log('· building…')
execSync('npx vite build', { cwd: ROOT, stdio: 'pipe' })

// spawn vite's bin directly (no npx wrapper) so preview.kill() actually kills it
const preview = spawn(
  process.execPath,
  [path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'), 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'],
  { cwd: ROOT, stdio: 'pipe' },
)
preview.on('error', (e) => {
  console.error('preview failed to start:', e)
  process.exit(1)
})
let previewLog = ''
await new Promise((resolve, reject) => {
  const t = setTimeout(
    () => reject(new Error('preview server timeout\n--- preview output ---\n' + previewLog)),
    20000,
  )
  const onData = (d) => {
    previewLog += String(d)
    if (previewLog.includes('http')) {
      clearTimeout(t)
      resolve()
    }
  }
  preview.stdout.on('data', onData)
  preview.stderr.on('data', onData)
})

/* ---------------- helpers ---------------- */

const dateKeyOffset = (deltaDays) => {
  const d = new Date()
  const dt = new Date(d.getFullYear(), d.getMonth(), d.getDate() + deltaDays)
  return (
    dt.getFullYear() +
    '-' +
    String(dt.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(dt.getDate()).padStart(2, '0')
  )
}
const isMonday = new Date().getDay() === 1

const TINY_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
)

const problems = []
let browser

const run = async () => {
  browser = await chromium.launch({ executablePath: CHROME })
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
  // keep the suite hermetic — serve empty CSS instead of external fonts
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) =>
    r.fulfill({ status: 200, contentType: 'text/css', body: '' }),
  )
  const page = await ctx.newPage()
  page.on('console', (m) => {
    if (m.type() === 'error') problems.push('console error: ' + m.text())
  })
  page.on('pageerror', (e) => problems.push('page error: ' + e.message))
  page.on('dialog', (d) => d.accept())
  page.setDefaultTimeout(6000)

  const check = async (name, fn) => {
    try {
      await fn()
      console.log('PASS', name)
    } catch (e) {
      problems.push(`FAIL ${name}: ${String(e.message).split('\n')[0]}`)
      console.log('FAIL', name)
      await page.screenshot({ path: path.join(SHOTS, `FAIL-${name.replace(/\W+/g, '-')}.png`) }).catch(() => {})
    }
  }
  const $ = (tid) => page.locator(`[data-testid="${tid}"]`)
  const shot = (name) => page.screenshot({ path: path.join(SHOTS, name), fullPage: true })

  await page.goto(URL_BASE, { waitUntil: 'domcontentloaded', timeout: 15000 })

  await check('1 fresh load shows empty hero', async () => {
    await $('empty-hero').waitFor()
  })
  await shot('01-empty.png')

  await check('2 start 75 Hard from Explore', async () => {
    await $('tab-explore').click()
    await $('explore-card-hard75').click()
    await $('start-hard75').click()
    await $('section-hard75').waitFor()
    const pill = (await $('day-pill-hard75').textContent()).replace(/\s+/g, ' ')
    if (!/DAY\s*1\s*\/\s*75/.test(pill)) throw new Error('day pill: ' + pill)
  })

  await check('3 start 75 Soft — both run concurrently', async () => {
    await $('tab-explore').click()
    await $('in-progress-hard75').waitFor()
    await $('explore-card-soft75').click()
    await $('start-soft75').click()
    await $('section-soft75').waitFor()
    await $('section-hard75').waitFor()
  })
  await shot('02-today-both.png')

  await check('4 complete the full 75 Hard day', async () => {
    for (const t of ['diet', 'workout1', 'workout2', 'read']) {
      await $(`task-hard75-${t}`).click()
    }
    for (let i = 0; i < 16; i++) await $('counter-plus-hard75-water').click()
    const amount = await $('counter-amount-hard75-water').textContent()
    if (!amount.includes('128 / 128')) throw new Error('water: ' + amount)
    await $('photo-input-hard75').setInputFiles({ name: 'p.png', mimeType: 'image/png', buffer: TINY_PNG })
    await $('day-complete-hard75').waitFor()
  })
  await shot('03-hard-complete.png')

  await check('5 75 Soft rest day satisfies the workout', async () => {
    await $('rest-soft75').click()
    await page.locator('[data-testid="rest-soft75"]', { hasText: 'Resting' }).waitFor()
  })

  await check('6 add a goal and check it', async () => {
    await $('add-goal-btn').click()
    await $('goal-name-input').fill('Meditate')
    await $('goal-emoji-🧘').click()
    await $('goal-save').click()
    await page.locator('[data-testid^="goal-toggle-"]').first().click()
    const streak = await page.locator('[data-testid^="goal-streak-"]').first().textContent()
    if (!streak.includes('1')) throw new Error('streak: ' + streak)
  })
  await shot('04-goals.png')

  await check('7 everything survives a reload', async () => {
    await page.reload()
    await $('day-complete-hard75').waitFor()
    await page.locator('[data-testid="rest-soft75"]', { hasText: 'Resting' }).waitFor()
    const streak = await page.locator('[data-testid^="goal-streak-"]').first().textContent()
    if (!streak.includes('1')) throw new Error('streak lost: ' + streak)
  })

  await check('8 strict fail banners only the strict challenge', async () => {
    await page.evaluate((startKey) => {
      const raw = JSON.parse(localStorage.getItem('challenges.v2'))
      for (const inst of Object.values(raw.state.instances)) {
        if (inst.defId === 'hard75') inst.startDate = startKey
      }
      localStorage.setItem('challenges.v2', JSON.stringify(raw))
    }, dateKeyOffset(-3))
    await page.reload()
    await $('fail-banner-hard75').waitFor()
    if ((await page.locator('[data-testid="fail-banner-soft75"]').count()) !== 0) {
      throw new Error('soft75 should never show a fail banner')
    }
    await shot('05-fail-banner.png')
    await $('soft-mode-btn-hard75').click()
    await page.locator('[data-testid="fail-banner-hard75"]').waitFor({ state: 'detached' })
    await page.reload()
    if ((await page.locator('[data-testid="fail-banner-hard75"]').count()) !== 0) {
      throw new Error('softMode did not persist')
    }
  })

  if (isMonday) {
    console.log('SKIP 9 rest-day weekly limit (today is Monday — no earlier day in this week)')
  } else {
    await check('9 rest day is limited to one per week', async () => {
      await page.evaluate((yesterdayKey) => {
        const raw = JSON.parse(localStorage.getItem('challenges.v2'))
        for (const inst of Object.values(raw.state.instances)) {
          if (inst.defId !== 'soft75') continue
          const today = Object.keys(inst.days).sort().at(-1)
          if (today && inst.days[today]?.workout) delete inst.days[today].workout
          inst.days[yesterdayKey] = { ...(inst.days[yesterdayKey] ?? {}), workout: { rest: true } }
        }
        localStorage.setItem('challenges.v2', JSON.stringify(raw))
      }, dateKeyOffset(-1))
      await page.reload()
      await page.locator('[data-testid="rest-soft75"]', { hasText: 'Rest used' }).waitFor()
      // the chip is aria-disabled; force the click — the blocked-tap toast IS the assertion
      await $('rest-soft75').click({ force: true })
      const toast = await $('toast').textContent()
      if (!toast.includes('already used')) throw new Error('toast: ' + toast)
    })
  }

  await check('10 old 75 Hard backup imports', async () => {
    const v1 = {
      startDate: dateKeyOffset(-10),
      softMode: true,
      days: {
        [dateKeyOffset(-10)]: {
          diet: true,
          workout1: true,
          workout2: true,
          read: true,
          photoDone: true,
          waterOz: 128,
          photo: 'data:image/png;base64,' + TINY_PNG.toString('base64'),
        },
      },
    }
    await $('tab-settings').click()
    await $('import-input').setInputFiles({
      name: 'backup.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(v1)),
    })
    await page.locator('[data-testid="toast"]', { hasText: 'imported' }).waitFor()
    await $('section-hard75').waitFor()
    const pill = (await $('day-pill-hard75').textContent()).replace(/\s+/g, ' ')
    if (!/DAY\s*11\s*\/\s*75/.test(pill)) throw new Error('imported day pill: ' + pill)
    await $('open-detail-hard75').click()
    await $('photo-strip').waitFor()
    await shot('06-imported.png')
    await $('detail-back').click()
  })

  const saved = await page.evaluate(() => ({
    state: JSON.parse(localStorage.getItem('challenges.v2')).state,
    photos: JSON.parse(localStorage.getItem('challenges.photos.v2') ?? '{}'),
  }))
  const backup = { format: 'challenge-app-backup', version: 2, ...saved }
  const importFile = async (data) => {
    await page.locator('[data-testid="toast"]').waitFor({ state: 'detached' })
    await $('tab-settings').click()
    await $('import-input').setInputFiles({ name: 'backup.json', mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(data)) })
  }
  const assertUnchanged = async () => {
    const actual = await page.evaluate(() => ({
      state: JSON.parse(localStorage.getItem('challenges.v2')).state,
      photos: JSON.parse(localStorage.getItem('challenges.photos.v2') ?? '{}'),
    }))
    assert.deepEqual(actual, saved, 'Existing data changed')
  }

  await check('13 malformed backups leave all data unchanged', async () => {
    const variants = [
      { instances: null }, { instances: [] }, { counters: null },
      { counters: { ...saved.state.counters, tasksCompleted: -1 } },
      { goals: [null] },
      { instances: { broken: { ...Object.values(saved.state.instances)[0], id: 'broken', startDate: '2026-02-30' } } },
      { instances: { broken: { ...Object.values(saved.state.instances)[0], id: 'broken', days: { '2026-01-01': { diet: null } } } } },
    ]
    for (const patch of variants) {
      await importFile({ ...backup, state: { ...saved.state, ...patch } })
      await page.locator('[data-testid="toast"]', { hasText: "isn't a recognized backup" }).last().waitFor()
      await assertUnchanged()
    }
    await importFile({ ...backup, photos: { bad: 42 } })
    await page.locator('[data-testid="toast"]', { hasText: "isn't a recognized backup" }).last().waitFor()
    await assertUnchanged()
  })

  await check('14 cancel replacement preserves progress and photos', async () => {
    page.removeAllListeners('dialog')
    page.once('dialog', (dialog) => dialog.dismiss())
    await importFile(backup)
    await page.locator('[data-testid="toast"]', { hasText: 'Import canceled' }).waitFor()
    await assertUnchanged()
    page.on('dialog', (dialog) => dialog.accept())
  })

  await check('15 full photo storage rejects restore without replacing progress', async () => {
    await page.evaluate(() => {
      window.originalSetItem = Storage.prototype.setItem
      Storage.prototype.setItem = function (key, value) {
        if (key === 'challenges.photos.v2') throw new DOMException('Full', 'QuotaExceededError')
        return window.originalSetItem.call(this, key, value)
      }
    })
    try {
      await importFile({ ...backup, state: { ...saved.state, goals: [] }, photos: {} })
      await page.locator('[data-testid="toast"]', { hasText: 'Changes were not saved' }).waitFor()
      await assertUnchanged()
      await importFile({ startDate: dateKeyOffset(-1), days: {} })
      await page.locator('[data-testid="toast"]', { hasText: 'Changes were not saved' }).waitFor()
      await assertUnchanged()
    } finally {
      await page.evaluate(() => { Storage.prototype.setItem = window.originalSetItem })
    }
  })

  await check('18 full state storage leaves photos and progress unchanged', async () => {
    await page.evaluate(() => {
      window.originalSetItem = Storage.prototype.setItem
      Storage.prototype.setItem = function (key, value) {
        if (key === 'challenges.v2' && JSON.parse(value).state.counters.tasksCompleted === 123456) {
          throw new DOMException('Full', 'QuotaExceededError')
        }
        return window.originalSetItem.call(this, key, value)
      }
    })
    try {
      await importFile({ ...backup, state: { ...saved.state,
        counters: { ...saved.state.counters, tasksCompleted: 123456 } }, photos: {} })
      await page.locator('[data-testid="toast"]', { hasText: 'Changes were not saved' }).last().waitFor()
      await assertUnchanged()
    } finally {
      await page.evaluate(() => { Storage.prototype.setItem = window.originalSetItem })
    }
  })

  await check('16 v2 round trip preserves data and cannot overwrite store actions', async () => {
    await importFile({ ...backup, state: { ...saved.state, navigate: null, today: '1900-01-01' } })
    await page.locator('[data-testid="toast"]', { hasText: 'Backup restored' }).waitFor()
    await assertUnchanged()
    await page.reload()
    await $('section-hard75').waitFor()
    await $('tab-explore').click()
    await $('tab-today').click()
    await assertUnchanged()
  })

  await check('17 mobile screens fit narrow viewports', async () => {
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 844 })
      for (const tab of ['today', 'explore', 'settings']) {
        await $(`tab-${tab}`).click()
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)
        if (overflow) throw new Error(`${tab} overflows at ${width}px`)
      }
    }
  })

  await check('19 export downloads a restorable backup with photos', async () => {
    await $('tab-settings').click()
    const downloadPromise = page.waitForEvent('download')
    await $('export-btn').click()
    const download = await downloadPromise
    const exported = JSON.parse(readFileSync(await download.path(), 'utf8'))
    if (exported.format !== backup.format || exported.version !== 2) throw new Error('Wrong export format')
    if (JSON.stringify(exported.state) !== JSON.stringify(saved.state) ||
      JSON.stringify(exported.photos) !== JSON.stringify(saved.photos)) throw new Error('Export lost data')
    await importFile(exported)
    await page.locator('[data-testid="toast"]', { hasText: 'Backup restored' }).last().waitFor()
    await assertUnchanged()
  })

  await check('20 strict restart clears only the selected run and its photos', async () => {
    await page.locator('[data-testid="toast"]').waitFor({ state: 'detached' })
    await page.evaluate(() => {
      const raw = JSON.parse(localStorage.getItem('challenges.v2'))
      Object.values(raw.state.instances).find((i) => i.defId === 'hard75').softMode = false
      localStorage.setItem('challenges.v2', JSON.stringify(raw))
    })
    await page.reload()
    await $('restart-btn-hard75').click()
    await page.reload()
    const actual = await page.evaluate(() => ({
      state: JSON.parse(localStorage.getItem('challenges.v2')).state,
      photos: JSON.parse(localStorage.getItem('challenges.photos.v2') ?? '{}'),
    }))
    const hard = Object.values(actual.state.instances).find((i) => i.defId === 'hard75')
    if (hard.startDate !== dateKeyOffset(0) || Object.keys(hard.days).length) throw new Error('Run was not reset')
    if (Object.keys(actual.photos).some((key) => key.startsWith(hard.id + ':'))) throw new Error('Old photos remain')
    const soft = Object.values(saved.state.instances).find((i) => i.defId === 'soft75')
    if (JSON.stringify(actual.state.instances[soft.id]) !== JSON.stringify(soft) ||
      JSON.stringify(actual.state.goals) !== JSON.stringify(saved.state.goals)) throw new Error('Unrelated progress changed')
  })

  await check('11 same-origin auto-migration from the old app', async () => {
    const v1 = await page.evaluate(() => {
      const migrated = localStorage.getItem('seventyFiveHard.v1.migrated')
      localStorage.clear()
      return migrated
    })
    void v1
    await page.evaluate((fixture) => {
      localStorage.setItem('seventyFiveHard.v1', JSON.stringify(fixture))
    }, {
      startDate: dateKeyOffset(-2),
      softMode: false,
      days: { [dateKeyOffset(-2)]: { diet: true, waterOz: 64 } },
    })
    await page.reload()
    await $('section-hard75').waitFor()
    const keys = await page.evaluate(() => ({
      old: localStorage.getItem('seventyFiveHard.v1'),
      moved: localStorage.getItem('seventyFiveHard.v1.migrated'),
      v2: localStorage.getItem('challenges.v2'),
    }))
    if (keys.old !== null) throw new Error('old key not renamed')
    if (!keys.moved || !keys.v2) throw new Error('migration missing keys')
  })

  await check('12 reduced motion still functions', async () => {
    const rctx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      reducedMotion: 'reduce',
    })
    await rctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) =>
      r.fulfill({ status: 200, contentType: 'text/css', body: '' }),
    )
    const rpage = await rctx.newPage()
    rpage.on('pageerror', (e) => problems.push('reduced-motion page error: ' + e.message))
    await rpage.goto(URL_BASE, { waitUntil: 'domcontentloaded', timeout: 15000 })
    await rpage.locator('[data-testid="go-explore"]').click()
    await rpage.locator('[data-testid="explore-card-hard75"]').click()
    await rpage.locator('[data-testid="start-hard75"]').click()
    await rpage.locator('[data-testid="task-hard75-diet"]').click()
    await rpage.locator('[data-testid="section-hard75"]').waitFor()
    await rctx.close()
  })

  await ctx.close()
}

try {
  await run()
} catch (e) {
  problems.push('suite crashed: ' + e.message)
} finally {
  await browser?.close().catch(() => {})
  preview.kill()
}

if (problems.length) {
  console.log('\nPROBLEMS:\n' + problems.join('\n'))
  process.exit(1)
}
console.log('\nALL CHECKS PASSED')
