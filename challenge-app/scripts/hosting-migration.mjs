import { snapshot } from './browser-storage.mjs'
// Synthetic-only production rehearsal. Same build, two origins, one fresh context.
// Run from challenge-app/: CHROME_BIN=/usr/bin/chromium npm run test:hosting-migration
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { browserName, requireTestBrowser, launchTestBrowser } from './test-browser.mjs'

requireTestBrowser()
execFileSync('npm', ['run', 'build'], { stdio: 'inherit' })
const origins = ['http://127.0.0.1:4177', 'http://127.0.0.1:4178']
const servers = []
let browser
async function ready(origin, server) {
  for (let attempt = 0; attempt < 100; attempt++) {
    if (server.exitCode !== null) throw new Error(`Preview exited: ${origin}`)
    try { if ((await fetch(origin)).ok) return } catch { /* starting */ }
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  throw new Error(`Preview timeout: ${origin}`)
}
async function ownsLease(page) {
  await page.waitForFunction(async () => (await navigator.locks.query()).held.some((lock) => lock.name === 'challenge-app:storage-writer:v2' && lock.mode === 'exclusive'))
  assert.equal(await page.getByTestId('storage-error').count(), 0)
}
async function history(page) {
  await page.getByTestId('tab-today').click()
  await page.getByTestId('open-detail-hard75').click()
  await page.getByTestId('photo-strip').waitFor()
  const grid = await page.getByTestId('daygrid-hard75').locator('[data-day]').evaluateAll((cells) => cells.map((cell) => ({ day: cell.dataset.day, state: cell.dataset.state, title: cell.title })))
  const photo = page.getByTestId('photo-strip').locator('img')
  await photo.evaluate((img) => img.decode())
  return { grid, photo: await photo.getAttribute('src'), alt: await photo.getAttribute('alt') }
}
try {
  for (const origin of origins) {
    const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', new URL(origin).port, '--strictPort'], { stdio: 'inherit' })
    servers.push(server)
    await ready(origin, server)
  }
  const html = await (await fetch(origins[0])).text()
  assert.equal(await (await fetch(origins[1])).text(), html)
  for (const match of html.matchAll(/(?:src|href)="([^"\s]*assets\/[^"\s]+)"/g)) {
    assert.deepEqual(Buffer.from(await (await fetch(new URL(match[1], origins[0] + '/'))).arrayBuffer()), Buffer.from(await (await fetch(new URL(match[1], origins[1] + '/'))).arrayBuffer()))
  }
  browser = await launchTestBrowser()
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: 'reduce', timezoneId: 'UTC' })
  const errors = []
  context.on('page', (page) => page.on('pageerror', (error) => errors.push(error.message)))
  const a = await context.newPage()
  await a.goto(origins[0])
  await a.getByTestId('empty-hero').waitFor()
  await ownsLease(a)
  assert.equal(await a.evaluate(()=>isSecureContext && !!indexedDB && !!navigator.locks),true)
  await a.getByTestId('go-explore').click()
  await a.getByTestId('explore-card-hard75').click()
  await a.getByTestId('start-hard75').click()
  await a.getByTestId('task-hard75-diet').click()
  await a.getByTestId('add-goal-btn').click()
  await a.getByTestId('goal-name-input').fill('SYNTHETIC migration goal')
  await a.getByTestId('goal-save').click()
  await a.locator('[data-testid^="goal-toggle-"]').click()
  // Unmistakable generated fixture; no camera, network image or personal photo.
  const png = await a.evaluate(() => {
    const canvas = document.createElement('canvas'); canvas.width = 320; canvas.height = 180
    const ctx = canvas.getContext('2d'); ctx.fillStyle = '#ff00ff'; ctx.fillRect(0, 0, 320, 180)
    ctx.fillStyle = '#000'; ctx.font = 'bold 22px sans-serif'; ctx.fillText('SYNTHETIC TEST', 20, 80); ctx.fillText('ORIGIN A → B', 20, 120)
    return canvas.toDataURL('image/png').split(',')[1]
  })
  await a.getByTestId('photo-input-hard75').setInputFiles({ name: 'SYNTHETIC-origin-migration.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') })
  for(let n=0;n<100;n++){if(Object.keys((await snapshot(a)).photos).length===1)break;await a.waitForTimeout(50)}
  const before = await snapshot(a)
  const run = Object.values(before.state.instances)[0]
  const today = await a.evaluate(() => new Date().toISOString().slice(0, 10))
  assert.equal(run.startDate, today)
  assert.equal(run.days[today].diet.done, true)
  assert.equal(run.days[today].photo.done, true)
  assert.equal(before.state.goals[0].days[today], true)
  const originalHistory = await history(a)
  assert.equal(originalHistory.grid.length, 75)
  assert.equal(originalHistory.photo, Object.values(before.photos)[0])
  await a.getByTestId('tab-settings').click()
  const downloaded = a.waitForEvent('download')
  await a.getByTestId('export-btn').click()
  const download = await downloaded
  assert.equal(await download.failure(), null)
  const backupBytes = readFileSync(await download.path())
  const backup = JSON.parse(backupBytes)
  assert.deepEqual({ state: backup.state, photos: backup.photos }, before)
  console.log('PASS A: UI-created run/date/task/goal/synthetic photo/history exported through Settings')

  const b = await context.newPage()
  await b.goto(origins[1])
  await b.getByTestId('empty-hero').waitFor()
  await ownsLease(b)
  const empty = await snapshot(b)
  assert.equal(Object.keys(empty.state?.instances ?? {}).length, 0)
  assert.equal(empty.state?.goals.length ?? 0, 0)
  assert.deepEqual(empty.photos, {})
  await ownsLease(a)
  console.log('PASS B: empty origin and independent exclusive editor lock while A remains open')
  await b.getByTestId('tab-settings').click()
  let confirmations = 0
  b.on('dialog', async (dialog) => {
    assert.match(dialog.message(), /Replace all challenges, goals and photos/)
    confirmations++
    await dialog.accept()
  })
  await b.getByTestId('import-input').setInputFiles({ name: download.suggestedFilename(), mimeType: 'application/json', buffer: backupBytes })
  await b.getByTestId('toast').filter({ hasText: 'Backup restored' }).waitFor()
  assert.equal(confirmations, 1)
  await b.reload()
  await ownsLease(b)
  assert.deepEqual(await snapshot(b), before)
  await b.getByTestId('tab-today').click()
  assert.equal(await b.getByTestId('task-hard75-diet').getAttribute('aria-pressed'), 'true')
  assert.equal(await b.locator('[data-testid^="goal-toggle-"]').getAttribute('aria-pressed'), 'true')
  assert.deepEqual(await history(b), originalHistory)
  console.log('PASS B: Settings import + reload preserves date, task, goal, full history and decodable photo')
  assert.deepEqual(await snapshot(a), before)
  await a.reload()
  await ownsLease(a)
  assert.deepEqual(await snapshot(a), before)
  assert.deepEqual(await history(a), originalHistory)
  await ownsLease(b)
  assert.deepEqual(errors, [])
  console.log(`PASS A: unchanged after B import and own reload; both origins retain editor locks. ${browserName} ${browser.version()}`)
  // Same-origin ownership is separate from the independent-origin rehearsal.
  // This is ordinary navigation/reload, not BFCache or a Chromium CDP test.
  const c=await context.newPage();await c.goto(origins[0]);await c.getByTestId('storage-error').filter({hasText:/read-only/}).waitFor()
  await c.getByTestId('task-hard75-diet').click();await c.getByTestId('toast').filter({hasText:/read-only/}).waitFor();assert.deepEqual(await snapshot(a),before)
  await a.goto('about:blank');await c.reload();await ownsLease(c);assert.deepEqual(await snapshot(c),before)
  await c.getByTestId('counter-plus-hard75-water').click();await c.waitForFunction(()=>document.querySelector('[data-testid="counter-amount-hard75-water"]')?.textContent?.includes('8 /'))
  const changed=structuredClone(before);changed.state.instances[run.id].days[today].water={count:8};assert.deepEqual(await snapshot(c),changed)
  await a.goto(origins[0]);await a.getByTestId('storage-error').filter({hasText:/read-only/}).waitFor();await a.getByTestId('task-hard75-diet').click();await a.getByTestId('toast').filter({hasText:/read-only/}).waitFor();assert.deepEqual(await snapshot(c),changed)
  await c.close();await a.reload();await ownsLease(a);assert.deepEqual(await snapshot(a),changed);assert.equal(await a.getByTestId('task-hard75-diet').getAttribute('aria-pressed'),'true');assert.deepEqual(await history(a),originalHistory)
  await a.getByTestId('tab-settings').click();const takeoverDownload=a.waitForEvent('download');await a.getByTestId('export-btn').click();const takeoverBackup=JSON.parse(readFileSync(await(await takeoverDownload).path(),'utf8'));assert.deepEqual({state:takeoverBackup.state,photos:takeoverBackup.photos},changed)
  assert.deepEqual(await snapshot(b),before);assert.deepEqual(errors,[])
  console.log(`PASS same-origin takeover: blocked secondary/former-writer UI edits preserve exact data; explicit reload/export and other origin remain intact. ${browserName} ${browser.version()}`)
  await context.close()
} finally {
  await browser?.close()
  for (const server of servers) server.kill()
}
