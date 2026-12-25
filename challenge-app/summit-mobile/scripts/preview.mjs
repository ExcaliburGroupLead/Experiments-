import { existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { createInterface } from 'node:readline/promises'
process.chdir(fileURLToPath(new URL('..', import.meta.url)))

const [major, minor] = process.versions.node.split('.').map(Number)
if (!((major === 22 && minor >= 13) || (major === 24 && minor >= 3) || major >= 26)) {
  console.error(
    'Summit requires a supported Node.js release. Install Node.js 24 LTS (24.3 or later) from https://nodejs.org/ then try again.',
  )
  process.exit(1)
}
const cli = 'node_modules/expo/bin/cli'
const command = (cmd, args, options = {}) => spawnSync(cmd, args, { stdio: 'inherit', ...options })
const expo = (args, options) => command(process.execPath, [cli, ...args], options)
if (!existsSync(cli)) {
  console.log('Installing pinned project packages with npm ci…')
  const init = process.env.npm_execpath
    ? command(process.execPath, [process.env.npm_execpath, 'ci', '--no-audit', '--no-fund'])
    : command('npm', ['ci', '--no-audit', '--no-fund'], { shell: process.platform === 'win32' })
  if (init.status !== 0) process.exit(1)
}
const args = process.argv.slice(2).filter((arg) => arg !== '--challenges' && arg !== '--planner')
if (process.argv.includes('--challenges') || process.argv.includes('--planner')) {
  process.env.EXPO_PUBLIC_SUMMIT_V4_WRITE = '1'
  process.env.EXPO_PUBLIC_SUMMIT_SANDBOX = '1'
  console.log('Summit preview · separate test database. Open Today → Daily plan.')
}
if (!args.includes('--offline')) {
  const signed = expo(['whoami'], { stdio: 'pipe', encoding: 'utf8' })
  if (signed.status === 0 && signed.stdout?.trim() && !/not logged in/i.test(signed.stdout))
    console.log('Expo CLI account', signed.stdout.trim())
  else if (process.stdin.isTTY) {
    const prompt = createInterface({ input: process.stdin, output: process.stdout })
    const answer = await prompt.question(
      'iPhone requires the same Expo account on this computer and in Expo Go. Sign in via Expo CLI now? [Y/n] ',
    )
    prompt.close()
    if (!answer.toLowerCase().startsWith('n') && expo(['login']).status !== 0) process.exit(1)
  }
}
console.log(
  'Keep this window open. Connect your computer and phone to the same Wi-Fi, then scan the QR with iPhone Camera or Expo Go on Android.',
)
process.exitCode = expo(['start', '--go', ...args]).status ?? 1
