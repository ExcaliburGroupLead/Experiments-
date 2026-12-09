// Package a static candidate without publishing it. Run through npm run release.
import { cpSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
const { version } = JSON.parse(readFileSync('package.json', 'utf8'))
const destination = `release/challenge-tracker-${version}`
// A unique candidate path prevents stale files surviving a repeated package.
const out = `${destination}-${Date.now()}`
mkdirSync(out, { recursive: true })
cpSync('dist', `${out}/site`, { recursive: true })
for (const doc of ['RELEASE.md', 'ACCEPTANCE.md', 'DEVELOPMENT.md', 'PHOTO_STORAGE.md']) cpSync(`docs/${doc}`, `${out}/${doc}`)
function files(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => entry.isDirectory() ? files(path.join(dir, entry.name)) : [path.join(dir, entry.name)]).sort()
}
const hashes = Object.fromEntries(files(`${out}/site`).map((file) => [path.relative(out, file), createHash('sha256').update(readFileSync(file)).digest('hex')]))
const commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()
const dirty = Boolean(execFileSync('git', ['status', '--porcelain', '--', '.'], { encoding: 'utf8' }).trim())
writeFileSync(`${out}/manifest.json`, JSON.stringify({ version, commit, dirty, files: hashes }, null, 2) + '\n')
console.log(`Candidate: ${out}\nSource: ${commit}${dirty ? ' (uncommitted changes present; checkpoint before release)' : ''}\nServe only site/ over HTTPS or localhost. Nothing was deployed.`)
