// Capture gallery screenshots of screens the smoke suite doesn't shoot:
// Explore, the rules sheet, Settings, and the goal editor.

import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const SHOTS = path.join(ROOT, '.smoke')
const CHROME = process.env.CHROME_BIN ?? '/opt/pw-browsers/chromium-1194/chrome-linux/chrome'
const PORT = 4174

mkdirSync(SHOTS, { recursive: true })

const preview = spawn(
  process.execPath,
  [path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'), 'preview', '--port', String(PORT), '--strictPort'],
  { cwd: ROOT, stdio: 'pipe' },
)
let log = ''
await new Promise((resolve, reject) => {
  const t = setTimeout(() => reject(new Error('preview timeout\n' + log)), 20000)
  const onData = (d) => {
    log += String(d)
    if (log.includes('http')) {
      clearTimeout(t)
      resolve()
    }
  }
  preview.stdout.on('data', onData)
  preview.stderr.on('data', onData)
})

let browser
try {
  browser = await chromium.launch({ executablePath: CHROME })
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 })
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, (r) =>
    r.fulfill({ status: 200, contentType: 'text/css', body: '' }),
  )
  const page = await ctx.newPage()
  page.setDefaultTimeout(8000)
  const $ = (tid) => page.locator(`[data-testid="${tid}"]`)

  await page.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: 'domcontentloaded' })

  // seed: both challenges running + a couple of goals with progress
  await $('empty-hero').waitFor()
  await $('tab-explore').click()
  await $('explore-card-hard75').click()
  await $('start-hard75').click()
  await $('section-hard75').waitFor()
  await $('tab-explore').click()
  await $('explore-card-soft75').click()
  await $('start-soft75').click()
  await $('section-soft75').waitFor()
  for (const t of ['diet', 'workout1']) await $(`task-hard75-${t}`).click()
  for (let i = 0; i < 8; i++) await $('counter-plus-hard75-water').click()
  await $('add-goal-btn').click()
  await $('goal-name-input').fill('Meditate 10 min')
  await $('goal-emoji-🧘').click()
  await $('goal-save').click()
  await $('add-goal-btn').click()
  await $('goal-name-input').fill('No soda')
  await $('goal-emoji-📵').click()
  await $('goal-save').click()
  await page.locator('[data-testid^="goal-toggle-"]').first().click()
  await page.waitForTimeout(700)

  // 07 — Explore with in-progress chips
  await $('tab-explore').click()
  await $('in-progress-hard75').waitFor()
  await page.waitForTimeout(500)
  await page.screenshot({ path: path.join(SHOTS, '07-explore.png'), fullPage: true })

  // 08 — rules sheet
  await $('explore-card-hard75').click()
  await $('explore-sheet').waitFor()
  await page.waitForTimeout(500)
  await page.screenshot({ path: path.join(SHOTS, '08-rules-sheet.png') })
  await page.mouse.click(195, 60) // tap the scrim above the sheet to close it
  await page.locator('[data-testid="explore-sheet"]').waitFor({ state: 'detached' })

  // 09 — Settings
  await $('tab-settings').click()
  await $('export-btn').waitFor()
  await page.waitForTimeout(500)
  await page.screenshot({ path: path.join(SHOTS, '09-settings.png'), fullPage: true })

  // 10 — goal sheet (edit mode with delete)
  await $('tab-today').click()
  await $('add-goal-btn').waitFor()
  await $('add-goal-btn').click()
  await $('goal-sheet').waitFor()
  await $('goal-name-input').fill('Cold shower')
  await page.waitForTimeout(500)
  await page.screenshot({ path: path.join(SHOTS, '10-goal-sheet.png') })

  await ctx.close()
  console.log('SHOTS OK')
} finally {
  await browser?.close().catch(() => {})
  preview.kill()
}
