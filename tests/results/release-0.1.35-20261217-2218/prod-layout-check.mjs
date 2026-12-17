import { createRequire } from 'node:module';import { mkdtempSync } from 'node:fs';import { tmpdir } from 'node:os';import { join } from 'node:path'
const require=createRequire('D:/test/ket2/tests/');const {chromium}=require('playwright-core')
const OUT='D:/test/ket2/tests/results/release-0.1.35-20261217-2218'
const BASE='https://ket2.pages.dev'
const ctx=await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(),'ket2-prod-')),{executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,viewport:{width:1024,height:768},deviceScaleFactor:1})
const page=ctx.pages()[0]??await ctx.newPage();const errs=[];page.on('console',m=>{if(m.type()==='error')errs.push(m.text())});page.on('pageerror',e=>errs.push(String(e)))
await page.goto(`${BASE}/#/packs`,{waitUntil:'networkidle'}).catch(()=>{});await page.waitForSelector('.pack-card',{timeout:20000}).catch(()=>{});await page.waitForTimeout(1200)
const packs=await page.evaluate(()=>({cols:getComputedStyle(document.querySelector('.packs')).gridTemplateColumns,aside:!!document.querySelector('.col-b--detail'),cards:document.querySelectorAll('.pack-card').length,overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth}))
await page.screenshot({path:join(OUT,'prod-packs-1024.png')})
const out={packs}
await page.goto(`${BASE}/#/stats`,{waitUntil:'domcontentloaded'}).catch(()=>{});await page.waitForTimeout(1800)
out.stats=await page.evaluate(()=>{const r=s=>{const e=document.querySelector(s);if(!e)return null;const x=e.getBoundingClientRect();return {top:Math.round(x.top),bottom:Math.round(x.bottom),h:Math.round(x.height)}};return{trend:r('.stats-trend-card'),mastery:r('.stats-mastery'),heat:r('.stats-heat'),attention:r('.stats-attention-block'),cal:r('.stats-cal'),side:r('.stats-side-stack'),overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth}})
await page.screenshot({path:join(OUT,'prod-stats-1024.png')})
await page.goto(`${BASE}/#/exam`,{waitUntil:'domcontentloaded'}).catch(()=>{});await page.waitForTimeout(1600)
out.exam=await page.evaluate(()=>({aside:!!document.querySelector('.col-b--detail'),help:!!document.querySelector('button[aria-label="模块说明"]'),overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth}))
await page.screenshot({path:join(OUT,'prod-exam-1024.png')})
out.errors=errs.length
console.log(JSON.stringify(out,null,1))
await ctx.close()
