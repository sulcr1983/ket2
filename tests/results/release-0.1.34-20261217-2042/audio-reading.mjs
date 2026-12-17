import { createRequire } from 'node:module'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
const require = createRequire('D:/test/ket2/tests/')
const { chromium } = require('playwright-core')
const { seedReading } = await import('file:///D:/test/ket2/scripts/lib/fixture-seed.mjs')
const OUT='D:/test/ket2/tests/results/audio-sim-20261217'
const BASE='http://127.0.0.1:5173'
const wav='D:/test/ket2/tests/results/audio-sim-20261217/tone.wav%noloop'
const scratch=mkdtempSync(join(tmpdir(),'ket2-audio3-'))
const ctx=await chromium.launchPersistentContext(join(scratch,'profile'),{executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,viewport:{width:1024,height:768},args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream',`--use-file-for-fake-audio-capture=${wav}`,'--autoplay-policy=no-user-gesture-required']})
const page=ctx.pages()[0]??await ctx.newPage()
const errs=[];page.on('console',m=>{if(m.type()==='error')errs.push(m.text())});page.on('pageerror',e=>errs.push(String(e)))
const xml=`<read_sentence total_score="86" accuracy_score="88" fluency_score="84" integrity_score="90" standard_score="85"><word content="Hard" total_score="86" global_index="1" dp_message="0"/></read_sentence>`
const payload=Buffer.from(xml,'utf8').toString('base64')
let frames=0
await page.routeWebSocket(/ise-api\.xfyun\.cn/,ws=>{ws.onMessage(()=>{frames++;ws.send(JSON.stringify({code:0,message:'success',data:{status:2,data:payload}}))})})
await page.goto(`${BASE}/#/`,{waitUntil:'networkidle'}).catch(()=>{})
await page.waitForTimeout(2000)
await seedReading(page)
await page.goto(`${BASE}/#/me/xunfei`,{waitUntil:'domcontentloaded'}).catch(()=>{})
await page.waitForSelector('button.link:has-text("手动填写")',{timeout:15000});await page.click('button.link:has-text("手动填写")')
await page.fill('#ise-appid','fake');await page.fill('#ise-apikey','fake');await page.fill('#ise-apisecret','fake')
await page.click('button:has-text("保存并测试")');await page.waitForTimeout(800)
await page.goto(`${BASE}/#/reading/passage/ket-passages-2026/cefr-a2-1-s3`,{waitUntil:'domcontentloaded'}).catch(()=>{})
await page.waitForTimeout(2000)
console.log('page text before mic:', (await page.locator('body').innerText()).replace(/\n/g,' | '))
const mic=page.locator('button.mic')
console.log('mic count',await mic.count())
await mic.first().click({force:true})
await page.waitForTimeout(5200)
const text=(await page.locator('body').innerText()).replace(/\n/g,' | ')
console.log('reading:',text.slice(-420))
await page.screenshot({path:join(OUT,'reading-follow-score.png')})
console.log('ISE frames',frames,'errors',errs.length,errs.slice(0,3).join(' | '))
await ctx.close()
