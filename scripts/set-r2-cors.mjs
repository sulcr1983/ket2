/**
 * D-257：给 R2 桶设置 CORS（允许网页 GET/HEAD 拉取音频并缓存）。
 * 用法：node scripts/set-r2-cors.mjs
 * 读取 .env 的 CLOUDFLARE_R2_ENDPOINT / ACCESS_KEY_ID / SECRET_ACCESS_KEY。
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const root = process.cwd()
const env = {}
for (const line of fs.readFileSync(path.join(root, '.env'), 'utf8').split(/\r?\n/)) {
  const t = line.trim()
  if (!t || t.startsWith('#') || !t.includes('=')) continue
  const i = t.indexOf('=')
  env[t.slice(0, i).trim()] = t.slice(i + 1).trim().replace(/^["']|["']$/g, '')
}
const endpoint = (env.CLOUDFLARE_R2_ENDPOINT || '').replace(/\/+$/, '')
const accessKey = env.CLOUDFLARE_R2_ACCESS_KEY_ID || ''
const secretKey = env.CLOUDFLARE_R2_SECRET_ACCESS_KEY || ''
const bucket = process.argv.find((a) => a.startsWith('--bucket='))?.slice(9) || 'ket2-cloud-packs'
const host = endpoint.replace(/^https?:\/\//, '')

const xml = `<?xml version="1.0" encoding="UTF-8"?>
<CORSConfiguration>
  <CORSRule>
    <AllowedOrigin>*</AllowedOrigin>
    <AllowedMethod>GET</AllowedMethod>
    <AllowedMethod>HEAD</AllowedMethod>
    <AllowedHeader>*</AllowedHeader>
    <ExposeHeader>Content-Length</ExposeHeader>
    <ExposeHeader>Content-Range</ExposeHeader>
    <ExposeHeader>Accept-Ranges</ExposeHeader>
    <MaxAgeSeconds>86400</MaxAgeSeconds>
  </CORSRule>
</CORSConfiguration>`

const body = Buffer.from(xml, 'utf8')
const sha256 = (b) => crypto.createHash('sha256').update(b).digest('hex')
const hmac = (k, d) => crypto.createHmac('sha256', k).update(d).digest()
const now = new Date()
const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '')
const dateStamp = amzDate.slice(0, 8)
const payloadHash = sha256(body)
const canonicalUri = '/' + bucket
const canonicalQuery = 'cors='
const canonicalHeaders = `host:${host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`
const signed = 'host;x-amz-content-sha256;x-amz-date'
const canonicalRequest = ['PUT', canonicalUri, canonicalQuery, canonicalHeaders, signed, payloadHash].join('\n')
const scope = `${dateStamp}/auto/s3/aws4_request`
const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256(canonicalRequest)].join('\n')
let k = hmac('AWS4' + secretKey, dateStamp)
k = hmac(k, 'auto')
k = hmac(k, 's3')
k = hmac(k, 'aws4_request')
const signature = crypto.createHmac('sha256', k).update(stringToSign).digest('hex')

const res = await fetch(`${endpoint}/${bucket}?cors=`, {
  method: 'PUT',
  headers: {
    'content-type': 'application/xml',
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
    authorization: `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${signed}, Signature=${signature}`,
  },
  body,
})
console.log('set_cors_status', res.status)
console.log((await res.text()).slice(0, 500))
