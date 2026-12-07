/**
 * RECURRING: real-browser PWA shell smoke (Chrome via playwright-core).
 * Requires: NODE_OPTIONS= npm run build && npm run preview -- --port 4173 --strictPort
 */
import { writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright-core'

const chromePath = 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const baseUrl = 'http://localhost:4173/'
const result = { startedAt: new Date().toISOString(), checks: {} }
let browser

try {
  browser = await chromium.launch({ executablePath: chromePath, headless: true })
  const context = await browser.newContext()
  const page = await context.newPage()
  const consoleErrors = []
  page.on('console', (message) => {
    if (message.type() === 'error') consoleErrors.push(message.text())
  })
  page.on('pageerror', (error) => consoleErrors.push(String(error)))

  await page.goto(baseUrl, { waitUntil: 'load' })
  result.checks.title = await page.title()
  result.checks.manifest = await page
    .$eval('link[rel="manifest"]', (element) => element.getAttribute('href'))
    .catch(() => null)

  const registration = await page.evaluate(async () => {
    const ready = await navigator.serviceWorker.ready
    return { scope: ready.scope, active: Boolean(ready.active) }
  })
  result.checks.serviceWorker = registration

  await page.reload({ waitUntil: 'load' })
  result.checks.controller = await page.evaluate(
    () => navigator.serviceWorker.controller?.scriptURL ?? null,
  )
  result.checks.caches = await page.evaluate(() => caches.keys())

  const manifest = await page.evaluate(async () => {
    const response = await fetch('/manifest.webmanifest')
    return response.ok ? await response.json() : null
  })
  result.checks.manifestName = manifest?.name ?? null

  await context.setOffline(true)
  let offlineReload = false
  try {
    await page.reload({ waitUntil: 'domcontentloaded', timeout: 15000 })
    offlineReload = (await page.title()).length > 0
  } catch (error) {
    result.checks.offlineError = String(error)
  }
  await context.setOffline(false)
  result.checks.offlineReload = offlineReload
  result.checks.consoleErrors = consoleErrors

  result.ok = Boolean(
    registration.active &&
      result.checks.controller &&
      result.checks.caches.length > 0 &&
      offlineReload,
  )
} catch (error) {
  result.ok = false
  result.error = String(error)
} finally {
  if (browser) await browser.close()
  result.finishedAt = new Date().toISOString()
  writeFileSync(resolve('tests/results/pwa-shell-smoke.json'), JSON.stringify(result, null, 2) + '\n')
  console.log(JSON.stringify(result, null, 2))
}
process.exit(result.ok ? 0 : 1)
