/**
 * RECURRING: verify the generated Workbox SW precaches only the application shell.
 * D-083: content, packs, audio and generated illustrations must not be precached.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const swPath = resolve('dist/sw.js')
const source = readFileSync(swPath, 'utf8')
const forbidden = ['assets/generated/', '/content/pool/', '/content/packs/', '/content/audio/']
const hits = forbidden.filter((token) => source.includes(token))
const entries = [...source.matchAll(/\{url:"([^"]+)",revision:/g)].map((match) => match[1])
const generated = entries.filter((url) => url.includes('assets/generated/'))
const result = {
  ok: hits.length === 0 && generated.length === 0 && entries.length > 0 && entries.length < 80,
  entries: entries.length,
  forbiddenHits: hits,
  generatedEntries: generated,
  hasRoot: entries.includes('/'),
}
console.log(JSON.stringify(result, null, 2))
process.exit(result.ok ? 0 : 1)
