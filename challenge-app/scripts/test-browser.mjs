// Use the installed controller's matching Firefox, never an arbitrary system
// Firefox executable. Chromium retains the repository's existing system path.
import { chromium, firefox } from 'playwright-core'
import { existsSync } from 'node:fs'
export const browserName = process.env.TRACKER_BROWSER ?? 'chromium'
if (!['chromium','firefox'].includes(browserName)) throw new Error('TRACKER_BROWSER must be chromium or firefox')
const executable = browserName === 'firefox' ? firefox.executablePath() : process.env.CHROME_BIN ?? '/usr/bin/chromium'
export function requireTestBrowser() {
  if (!existsSync(executable)) throw new Error(`${browserName} acceptance unavailable: matching executable not found at ${executable}. No browser checks ran.`)
}
export async function launchTestBrowser() {
  requireTestBrowser()
  return browserName === 'firefox' ? firefox.launch() : chromium.launch({ executablePath: executable })
}
