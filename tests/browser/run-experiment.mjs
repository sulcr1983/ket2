/**
 * ONE-OFF: real-browser S2 experiment (system Chrome via playwright-core).
 *
 * Real-browser S2 experiment (system Chrome via playwright-core).
 * Serves a local static page; no app business code, no deployment.
 */
import http from 'node:http';
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { chromium } from 'playwright-core';

const __dirname = dirname(fileURLToPath(import.meta.url));
const testsRoot = resolve(__dirname, '..');
const html = readFileSync(resolve(__dirname, 'experiment.html'), 'utf8');

const server = http.createServer((req, res) => {
  if (req.url === '/' || req.url === '/experiment.html') {
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    res.end(html);
  } else {
    res.writeHead(404); res.end('not found');
  }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const port = server.address().port;
const url = `http://127.0.0.1:${port}/`;

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--disable-gpu'] });
const context = await browser.newContext();
const pageA = await context.newPage();
const pageB = await context.newPage();
const result = { url, chrome: await browser.version(), steps: {} };

try {
  await pageA.goto(url);
  await pageB.goto(url);
  await pageA.evaluate(() => window.resetDb());
  await pageA.reload();
  await pageB.reload();

  result.steps.idbAbort = await pageA.evaluate(async () => {
    const r = await window.runAtomic({ fail: true });
    return { result: r, counts: await window.counts() };
  });

  result.steps.idbCommit = await pageA.evaluate(async () => {
    const r = await window.runAtomic({ fail: false });
    return { result: r, counts: await window.counts() };
  });

  result.steps.storage = await pageA.evaluate(() => window.storageInfo());
  result.steps.cache = await pageA.evaluate(() => window.cacheInfo());

  await pageA.evaluate(() => window.acquireLock());
  result.steps.lockHeldByA = await pageB.evaluate(() => window.tryLock());
  await pageA.evaluate(() => window.releaseLock());
  await new Promise((r) => setTimeout(r, 50));
  result.steps.lockAfterRelease = await pageB.evaluate(() => window.tryLock());

  // Real-browser single-record read-modify-write is covered by Node/fake-indexeddb;
  // browser test focuses on Web Locks/storage/cache/transaction abort.
  result.ok = result.steps.idbAbort.counts.cards === 0
    && result.steps.idbAbort.counts.reviews === 0
    && result.steps.idbCommit.counts.cards === 1
    && result.steps.idbCommit.counts.reviews === 1
    && result.steps.lockHeldByA === 'denied'
    && result.steps.lockAfterRelease === 'granted'
    && result.steps.cache.supported === true
    && result.steps.cache.hit === true;
} catch (e) {
  result.error = `${e.name}: ${e.message}`;
  result.ok = false;
} finally {
  await browser.close();
  server.close();
}

writeFileSync(resolve(testsRoot, 'results/browser-experiment.json'), JSON.stringify(result, null, 2));
console.log(JSON.stringify(result, null, 2));
process.exit(result.ok ? 0 : 1);
