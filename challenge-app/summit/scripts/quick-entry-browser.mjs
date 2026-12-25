// Run with PLAYWRIGHT_MODULE pointing to an installed matching controller; no browser downloads.
import { build } from 'esbuild'
import { mkdir, writeFile, readFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import assert from 'node:assert/strict'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const out = new URL('../outputs/quick-entry/', import.meta.url)
await mkdir(out, { recursive: true })
await build({ entryPoints: [new URL('../tests/quick-entry-browser.tsx', import.meta.url).pathname], bundle: true,
  outfile: new URL('app.js', out).pathname, jsx: 'automatic', platform: 'browser' })
await writeFile(new URL('index.html', out), '<div id="root"></div><link rel="stylesheet" href="/app.css"><script src="/app.js"></script>')
const server = createServer(async (req, res) => {
  try { const name = req.url === '/' ? 'index.html' : req.url.slice(1); if (!['index.html','app.js','app.css'].includes(name)) throw Error();
    res.setHeader('Content-Type', name.endsWith('.js') ? 'text/javascript' : name.endsWith('.css') ? 'text/css' : 'text/html'); res.end(await readFile(new URL(name, out)))
  } catch { res.writeHead(404).end() }
})
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve))
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || '/usr/bin/chromium', headless: true })
try {
  for (const width of [390, 1280]) {
    const context = await browser.newContext({ viewport: { width, height: 900 }, timezoneId: 'UTC' })
    const page = await context.newPage()
    await page.clock.install({ time: new Date('2027-01-01T12:00:00Z') })
    await page.goto(`http://127.0.0.1:${server.address().port}`)
    const cases = [
      ['Increase weekly reading by 10 pages', 'Increase weekly reading by 10 pages', '2027-01-01', undefined],
      ['Review notes from Monday', 'Review notes from Monday', '2027-01-01', undefined],
      ['Read 15 pages', 'Read 15 pages', '2027-01-01', undefined],
      ['Read 15 pages tomorrow at 7am', 'Read 15 pages', '2027-01-02', '07:00'],
      ['Review draft by 9:30 AM', 'Review draft', '2027-01-01', '09:30'],
    ]
    for (const [index, [input, title, day, time]] of cases.entries()) {
      await page.getByRole('button', { name: 'Today', exact: true }).click()
      await page.getByRole('textbox', { name: 'New task', exact: true }).fill(input)
      if (input !== title) assert.match(await page.getByRole('status').innerText(), new RegExp(title))
      await page.getByRole('button', { name: 'Add task', exact: true }).click()
      await page.waitForFunction(n => JSON.parse(localStorage.getItem('qa-plan')).planner.tasks.length === n, index + 1)
      await page.reload()
      await page.getByLabel('Plan date', { exact: true }).fill(day)
      assert.equal(await page.getByLabel('Plan date', { exact: true }).inputValue(), day)
      assert.ok(await page.getByRole('button', { name: 'Complete ' + title, exact: true }).first().isVisible())
      const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('qa-plan')).planner.tasks.at(-1))
      assert.deepEqual({ title: saved.title, day: saved.day, time: saved.time }, { title, day, time })
    }
    console.log(`PASS ${width}px: five real quick-entry saves and reloads with exact title/day/time; transformed-title preview`)
    await context.close()
  }
  console.log('Browser:', browser.version())
} finally { await browser.close(); await new Promise(resolve => server.close(resolve)) }
