// Production-browser keyboard/layout checks. Reflow and text scaling are
// explicit proxies, not native browser-menu zoom or physical-device testing.
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { chromium } from 'playwright-core'

const origin = 'http://127.0.0.1:4176'
execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build'], { stdio: 'pipe' })
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', '4176', '--strictPort'], { stdio: 'pipe' })
const browser = await chromium.launch({ executablePath: process.env.CHROME_BIN ?? '/usr/bin/chromium' })
const failures = []
let passed = 0
async function check(name, fn) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' })
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (route) => route.fulfill({ body: '', contentType: 'text/css' }))
  const page = await ctx.newPage()
  page.on('pageerror', (error) => failures.push(`${name}: pageerror ${error.message}`))
  try { await page.goto(origin); await page.getByTestId('empty-hero').waitFor(); await page.getByTestId('storage-error').waitFor({ state: 'detached' }); await fn(page); passed++; console.log('PASS', name) }
  catch (error) { failures.push(`${name}: ${error.stack}`); console.log('FAIL', name) }
  finally { await ctx.close() }
}
async function start(page, id = 'hard75') {
  await page.getByTestId('tab-explore').click()
  await page.getByTestId(`explore-card-${id}`).click()
  await page.getByTestId(`start-${id}`).click()
  await page.getByTestId(`section-${id}`).waitFor()
}
async function snapshot(page) {
  return page.evaluate(() => [localStorage.getItem('challenges.v2'), localStorage.getItem('challenges.photos.v2')])
}
async function fit(page, label) {
  const result = await page.evaluate(() => ({ width: innerWidth, scroll: document.documentElement.scrollWidth }))
  const overflowing = result.scroll > result.width ? await page.evaluate(() => [...document.querySelectorAll('body *')].filter((e) => e.getBoundingClientRect().right > innerWidth + 1).slice(0, 8).map((e) => ({ tag: e.tagName, text: e.textContent.slice(0, 50), right: e.getBoundingClientRect().right }))) : []
  assert.ok(result.scroll <= result.width, `${label}: ${result.scroll} exceeds ${result.width}: ${JSON.stringify(overflowing)}`)
}
try {
  for (let n = 0; ; n++) {
    try { if ((await fetch(origin)).ok) break } catch { /* preview starting */ }
    if (n > 100) throw new Error('Preview did not start')
    await new Promise((done) => setTimeout(done, 50))
  }
  for (const scenario of [
    { width: 320, height: 600, name: '400% reflow equivalent of 1280px' },
    { width: 640, height: 480, name: '200% reflow equivalent of 1280px' },
    { width: 844, height: 390, name: 'landscape viewport' },
    { width: 390, height: 844, font: 32, name: '200% root text scaling proxy' },
  ]) {
    await check(scenario.name + ': core screens and reachable dialogs', async (page) => {
      await page.setViewportSize({ width: scenario.width, height: scenario.height })
      if (scenario.font) await page.addStyleTag({ content: `html { font-size: ${scenario.font}px; }` })
      await start(page)
      await page.getByTestId('add-goal-btn').click()
      await page.getByTestId('goal-name-input').fill('LongGoalNameWithoutSpacesForReflowReview123456789')
      await page.getByTestId('goal-save').click()
      for (const tab of ['today', 'explore', 'settings']) {
        await page.getByTestId(`tab-${tab}`).click()
        await fit(page, tab)
        assert.equal(await page.getByTestId(`tab-${tab}`).getAttribute('aria-current'), 'page')
      }
      await page.getByTestId('tab-today').click()
      await page.getByTestId('open-detail-hard75').click()
      await fit(page, 'detail')
      await page.getByTestId('detail-back').click()
      for (let attempt = 0; attempt < 3; attempt++) {
        await page.getByTestId('add-goal-btn').click()
        const dialog = page.getByRole('dialog', { name: 'New goal' })
        await dialog.waitFor()
        // Wait for the sheet's entry animation before geometry assertions.
        await page.waitForTimeout(450)
        const bounds = await dialog.boundingBox()
        assert.ok(bounds.y >= -1 && bounds.y + bounds.height <= scenario.height + 1, JSON.stringify(bounds))
        assert.ok(await dialog.evaluate((e) => e.scrollWidth <= e.clientWidth), 'Dialog horizontal overflow')
        await page.getByTestId('goal-name-input').fill('Landscape goal')
        const save = page.getByTestId('goal-save')
        await save.focus()
        await save.scrollIntoViewIfNeeded()
        const saveBounds = await save.boundingBox()
        assert.ok(saveBounds.y >= 0 && saveBounds.y + saveBounds.height <= scenario.height, 'Save cannot be reached')
        await page.keyboard.press('Tab')
        assert.equal(await page.getByRole('button', { name: 'Close dialog' }).evaluate((e) => e === document.activeElement), true)
        await page.keyboard.press('Escape')
        await dialog.waitFor({ state: 'detached' })
        assert.equal(await page.evaluate(() => document.getElementById('root').inert), false)
        assert.equal(await page.getByTestId('add-goal-btn').evaluate((e) => e === document.activeElement), true)
      }
    })
  }
  await check('keyboard goal editing does not toggle completion; canceled deletion keeps draft', async (page) => {
    await page.getByTestId('add-goal-btn').click()
    await page.getByTestId('goal-name-input').fill('Keyboard goal')
    await page.getByTestId('goal-name-input').press('Enter')
    await page.getByRole('dialog').waitFor({ state: 'detached' })
    const toggle = page.locator('[data-testid^="goal-toggle-"]').first()
    assert.equal(await toggle.getAttribute('aria-pressed'), 'false')
    const edit = page.getByRole('button', { name: 'Edit Keyboard goal' })
    await edit.focus(); await page.keyboard.press('Space')
    await page.getByRole('dialog', { name: 'Edit goal' }).waitFor()
    await page.getByTestId('goal-name-input').fill('Renamed goal')
    page.once('dialog', (dialog) => dialog.dismiss())
    await page.getByTestId('goal-delete').click()
    assert.equal(await page.getByTestId('goal-name-input').inputValue(), 'Renamed goal')
    await page.getByTestId('goal-save').click()
    await page.getByRole('dialog').waitFor({ state: 'detached' })
    assert.equal(await toggle.getAttribute('aria-pressed'), 'false')
    await toggle.focus(); await page.keyboard.press('Enter')
    assert.equal(await toggle.getAttribute('aria-pressed'), 'true')
    await page.reload()
    assert.equal(await page.getByRole('button', { name: 'Edit Renamed goal' }).count(), 1)
    assert.equal(await toggle.getAttribute('aria-pressed'), 'true')
  })
  await check('file controls have visible focus and keyboard file choosers; repeat import cancel is safe', async (page) => {
    await start(page)
    // File inputs expose a browser-dependent role; use their stable test id.
    const input = page.getByTestId('photo-input-hard75')
    await input.focus()
    assert.equal(await input.evaluate((e) => getComputedStyle(e.closest('label')).outlineStyle), 'solid')
    const photoChooser = page.waitForEvent('filechooser')
    await input.press('Space')
    await (await photoChooser).setFiles([])
    await page.getByTestId('tab-settings').click()
    const saved = await snapshot(page)
    const backup = await page.evaluate(() => ({ format: 'challenge-app-backup', version: 2,
      state: JSON.parse(localStorage.getItem('challenges.v2')).state, photos: JSON.parse(localStorage.getItem('challenges.photos.v2') ?? '{}') }))
    for (let attempt = 0; attempt < 2; attempt++) {
      const importer = page.getByTestId('import-input')
      await importer.focus()
      assert.equal(await importer.evaluate((e) => getComputedStyle(e.closest('label')).outlineStyle), 'solid')
      const picker = page.waitForEvent('filechooser')
      await importer.press('Space')
      page.once('dialog', (dialog) => dialog.dismiss())
      await (await picker).setFiles({ name: 'same-backup.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(backup)) })
      await page.getByTestId('toast').filter({ hasText: 'Import canceled' }).last().waitFor()
      assert.deepEqual(await snapshot(page), saved)
      assert.equal(await importer.inputValue(), '')
      await page.waitForFunction(() => document.querySelectorAll('[data-testid="toast"]').length === 0)
    }
  })
  await check('failed/interrupted file reads cannot overwrite progress or trigger late confirmation', async (page) => {
    await start(page)
    await page.getByTestId('tab-settings').click()
    const before = await snapshot(page)
    let dialogs = 0
    page.on('dialog', (dialog) => { dialogs++; void dialog.dismiss() })
    await page.evaluate(() => {
      window.readers = []
      const current = JSON.parse(localStorage.getItem('challenges.v2')).state
      const backup = { format: 'challenge-app-backup', version: 2, state: { ...current,
        goals: [{ id: 'late-goal', name: 'Must not import', emoji: 'x', createdDate: '2026-11-03', archived: false, days: {} }] }, photos: {} }
      window.FileReader = class {
        result = JSON.stringify(backup)
        readAsText() { window.readers.push(this) }
        abort() { this.aborted = true }
      }
    })
    const file = { name: 'test.json', mimeType: 'application/json', buffer: Buffer.from('{}') }
    await page.getByTestId('import-input').setInputFiles(file)
    await page.evaluate(() => window.readers[0].onerror())
    await page.getByTestId('toast').filter({ hasText: 'Could not read' }).waitFor()
    assert.deepEqual(await snapshot(page), before)
    await page.getByTestId('import-input').setInputFiles(file)
    await page.getByTestId('import-input').setInputFiles(file)
    assert.equal(await page.evaluate(() => window.readers[1].aborted), true)
    await page.getByTestId('tab-today').click()
    await page.evaluate(() => {
      for (const reader of window.readers.slice(1)) reader.onload()
    })
    await page.getByTestId('section-hard75').waitFor()
    assert.equal(dialogs, 0)
    assert.deepEqual(await snapshot(page), before)
  })
  await check('release completion and archived history preserve saved data', async (page) => {
    await start(page)
    await page.evaluate(() => {
      const raw = JSON.parse(localStorage.getItem('challenges.v2'))
      const inst = Object.values(raw.state.instances)[0]
      const date = new Date(); date.setDate(date.getDate() - 75)
      const key = (d) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`
      inst.startDate = key(date)
      for (let n = 0; n < 75; n++) {
        inst.days[key(date)] = { diet: { done: true }, workout1: { done: true }, workout2: { done: true }, water: { count: 128 }, read: { done: true }, photo: { done: true } }
        date.setDate(date.getDate() + 1)
      }
      localStorage.setItem('challenges.v2', JSON.stringify(raw))
    })
    await page.reload()
    await page.getByTestId('finished-card-hard75').filter({ hasText: 'Challenge complete' }).waitFor()
    assert.match(await page.getByTestId('tasks-left').innerText(), /All done/)
    assert.equal((await page.getByTestId('today-ring-hard75').innerText()).trim(), '75/75')
    await page.getByTestId('finished-card-hard75').getByRole('button', { name: 'Archive', exact: true }).click()
    const archived = await snapshot(page)
    await page.getByTestId('tab-settings').click()
    await page.getByRole('button', { name: 'View 75 Hard history' }).click()
    await page.getByText('Archived run ·', { exact: false }).waitFor()
    assert.equal(await page.getByTestId('detail-restart').count(), 0)
    assert.equal(await page.getByTestId('detail-archive').count(), 0)
    assert.match(await page.getByTestId('detail-ring').innerText(), /75/)
    await page.getByTestId('detail-back').click()
    await page.getByRole('heading', { name: 'Your data' }).waitFor()
    assert.deepEqual(await snapshot(page), archived)
  })
  await check('release guidance and same-origin startup requests', async (page) => {
    const external = []
    page.on('request', (request) => { if (new URL(request.url()).origin !== origin) external.push(request.url()) })
    await page.reload()
    await page.getByTestId('tab-settings').click()
    await page.getByRole('heading', { name: 'Storage & privacy' }).waitFor()
    assert.match(await page.locator('body').innerText(), /Backups include photos and are not encrypted/)
    assert.match(await page.locator('body').innerText(), /v1\.0\.0-rc\.1/)
    assert.deepEqual(external, [])
  })
} finally { await browser.close(); server.kill() }
console.log(`\n${passed} UI review checks passed; ${failures.length} failures`)
if (failures.length) { console.error(failures.join('\n')); process.exitCode = 1 }
