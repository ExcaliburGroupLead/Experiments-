import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const source = fileURLToPath(new URL('../lib/core/', import.meta.url))
const target = fileURLToPath(new URL('../../summit/lib/core/', import.meta.url))
const check = process.argv.includes('--check')

function sources(root) {
  return readdirSync(root, { recursive: true })
    .filter((file) => file.endsWith('.ts'))
    .sort()
}

const expected = new Set(sources(source))
const actual = existsSync(target) ? sources(target) : []
const drift = actual.filter((file) => !expected.has(file)).map((file) => 'Extra ' + file)
for (const file of expected) {
  const input = readFileSync(join(source, file))
  const output = join(target, file)
  const present = existsSync(output)
  if (present && input.equals(readFileSync(output))) continue
  if (check) drift.push((present ? 'Changed ' : 'Missing ') + file)
  else {
    mkdirSync(dirname(output), { recursive: true })
    writeFileSync(output, input)
  }
}
if (drift.length) {
  console.error(drift.join('\n'))
  console.error('Remove obsolete files from summit/lib/core and run the mobile scripts/copy-core.mjs.')
  process.exitCode = 1
}
