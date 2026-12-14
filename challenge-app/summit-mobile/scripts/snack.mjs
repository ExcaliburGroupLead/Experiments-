import { snackIcons } from './snack-icons.mjs'
import { build } from 'esbuild'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { basename } from 'node:path'
import { fileURLToPath } from 'node:url'
process.chdir(fileURLToPath(new URL('..', import.meta.url)))
const raw = 'https://raw.githubusercontent.com/ExcaliburGroupLead/Experiments-/'
const folder = '/challenge-app/summit-mobile/'
const mediaRef = '043c4e4bfc215abfca4b6f9d3f874af5a127d344'
const project = JSON.parse(readFileSync('package.json', 'utf8'))
const inlined = ['zod', 'lucide-react-native']
const licenses = inlined.map((p) => readFileSync('node_modules/' + p + '/LICENSE', 'utf8')).join('\n')
mkdirSync('preview', { recursive: true })
const built = await build({
  entryPoints: ['App.tsx'],
  bundle: true,
  // Snack always has a disposable database separate from the regular tracker.
  define: {
    'process.env.EXPO_PUBLIC_SUMMIT_V4_WRITE': JSON.stringify('1'),
    'process.env.EXPO_PUBLIC_SUMMIT_SANDBOX': JSON.stringify('1'),
  },
  format: 'esm',
  target: 'es2019',
  platform: 'neutral',
  conditions: ['react-native', 'import'],
  mainFields: ['module', 'main'],
  treeShaking: true,
  external: Object.keys(project.dependencies).filter((x) => !inlined.includes(x) && x !== 'react-native-svg'),
  jsx: 'transform',
  tsconfigRaw: { compilerOptions: { jsx: 'react' } },
  inject: ['scripts/react-shim.js'],
  minify: true,
  legalComments: 'none',
  lineLimit: 240,
  banner: { js: '/* Generated from App.tsx by npm run snack. Included licenses\n' + licenses + '\n*/' },
  outfile: 'preview/App.js',
  metafile: true,
  write: false,
  plugins: [
    await snackIcons(),
    {
      name: 'public-assets',
      setup(b) {
        b.onLoad({ filter: /\.(jpg|ttf)$/ }, ({ path }) => {
          const url = raw + mediaRef + folder + 'assets/' + basename(path)
          const value = path.endsWith('.jpg') ? { uri: url } : url
          return { contents: 'module.exports=' + JSON.stringify(value), loader: 'js' }
        })
      },
    },
  ],
})
const output = built.outputFiles[0].text
const imports = [...new Set(built.metafile.outputs['preview/App.js'].imports.map((i) => i.path))]
if (imports.some((i) => !(i in project.dependencies)) || /\brequire\(|Dynamic require of /.test(output))
  throw Error('Unresolved module, inspect the build')
writeFileSync('preview/App.js', output)
const deps = [...new Set([...imports, 'expo-asset', 'expo-constants'])]
  .filter((i) => !['react', 'react-native', 'expo'].includes(i))
  .sort()
const ref = process.argv[2] || 'codex/summit-challenges'
const params = new URLSearchParams({
  name: 'Summit Challenges',
  platform: 'mydevice',
  sdkVersion: '58.0.0',
  theme: 'dark',
  preview: 'true',
  deviceAppearance: 'dark',
  supportedPlatforms: 'mydevice,ios,android',
  sourceUrl: raw + ref + folder + 'preview/App.js',
  dependencies: deps.join(','),
})
console.log('https://snack.expo.dev/?' + params)
