/**
 * RECURRING: real-browser word-audio playback smoke (fetch + decode).
 * Requires:
 *   node content/scripts/check-word-audio.mjs --copy=public/content/audio
 *   NODE_OPTIONS= npm run build && npm run preview -- --port 4173 --strictPort
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const report = JSON.parse(
  readFileSync(resolve('content/reports/word-audio-coverage.json'), 'utf8'),
)
const slugs = (report.copied ?? []).slice(0, 3)
const result = { startedAt: new Date().toISOString(), slugs, items: [] }
let browser

try {
  browser = await chromium.launch({
    executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
    headless: true,
  })
  const page = await browser.newPage()
  await page.goto('http://localhost:4173/', { waitUntil: 'load' })

  result.items = await page.evaluate(async (list) => {
    const context = new AudioContext()
    const output = []
    for (const slug of list) {
      try {
        const response = await fetch(`/content/audio/w/${slug}.mp3`)
        if (!response.ok) {
          output.push({ slug, ok: false, status: response.status })
          continue
        }
        const bytes = await response.arrayBuffer()
        const decoded = await context.decodeAudioData(bytes.slice(0))
        output.push({
          slug,
          ok: true,
          bytes: bytes.byteLength,
          duration: decoded.duration,
          sampleRate: decoded.sampleRate,
          channels: decoded.numberOfChannels,
        })
      } catch (error) {
        output.push({ slug, ok: false, error: String(error) })
      }
    }
    await context.close()
    return output
  }, slugs)

  result.ok =
    result.items.length > 0 &&
    result.items.every((item) => item.ok === true && item.duration > 0)
} catch (error) {
  result.ok = false
  result.error = String(error)
} finally {
  if (browser) await browser.close()
  result.finishedAt = new Date().toISOString()
  writeFileSync(
    resolve('tests/results/word-audio-playback.json'),
    JSON.stringify(result, null, 2) + '\n',
  )
  console.log(JSON.stringify(result, null, 2))
}
process.exit(result.ok ? 0 : 1)
