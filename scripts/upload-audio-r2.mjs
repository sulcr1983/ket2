/**
 * D-257：把 public/content/audio 下的音频上传到 Cloudflare R2。
 *
 * 使用 S3 兼容接口 + SigV4（Node 内置 crypto + fetch，无第三方依赖）。
 * 读取 .env 的 CLOUDFLARE_R2_ENDPOINT / CLOUDFLARE_R2_ACCESS_KEY_ID / CLOUDFLARE_R2_SECRET_ACCESS_KEY。
 *
 * 用法：
 *   node scripts/upload-audio-r2.mjs --dry-run
 *   node scripts/upload-audio-r2.mjs --bucket=ket2-cloud-packs --prefix=audio/ --concurrency=8
 *   node scripts/upload-audio-r2.mjs --limit=3            # 只传前 3 个，做连通性测试
 */
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'

const root = process.cwd()
const args = process.argv.slice(2)
const arg = (name, dflt) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`))
  return hit ? hit.slice(name.length + 3) : dflt
}
const has = (flag) => args.includes(`--${flag}`)

function loadEnv() {
  const out = {}
  const p = path.join(root, '.env')
  if (!fs.existsSync(p)) return out
  for (const line of fs.readFileSync(p, 'utf8').split(/\r?\n/)) {
    const t = line.trim()
    if (!t || t.startsWith('#') || !t.includes('=')) continue
    const i = t.indexOf('=')
    out[t.slice(0, i).trim()] = t.slice(i + 1).trim().replace(/^["']|["']$/g, '')
  }
  return out
}

const env = loadEnv()
const endpoint = (env.CLOUDFLARE_R2_ENDPOINT || '').replace(/\/+$/, '')
const accessKey = env.CLOUDFLARE_R2_ACCESS_KEY_ID || ''
const secretKey = env.CLOUDFLARE_R2_SECRET_ACCESS_KEY || ''
const bucket = arg('bucket', 'ket2-cloud-packs')
const prefix = arg('prefix', '').replace(/^\/+/, '')
const audioDir = path.resolve(root, arg('dir', 'public/content/audio'))
const concurrency = Number(arg('concurrency', '8'))
const limit = Number(arg('limit', '0'))
const dryRun = has('dry-run')

if (!dryRun && (!endpoint || !accessKey || !secretKey)) {
  console.error('缺少 R2 凭据（CLOUDFLARE_R2_ENDPOINT / ACCESS_KEY_ID / SECRET_ACCESS_KEY）')
  process.exit(1)
}

function walk(dir, base = dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name)
    if (e.isDirectory()) walk(p, base, out)
    else out.push({ abs: p, rel: path.relative(base, p).split(path.sep).join('/') })
  }
  return out
}

const files = walk(audioDir)
const only = arg('only', '')
if (only) {
  const matched = files.filter((f) => f.rel.startsWith(only))
  files.length = 0
  files.push(...matched)
}
if (limit > 0) files.length = Math.min(files.length, limit)
if (dryRun) {
  const total = files.reduce((s, f) => s + fs.statSync(f.abs).size, 0)
  console.log(JSON.stringify({ dryRun: true, bucket, prefix, files: files.length, bytes: total, sample: files.slice(0, 5) }, null, 2))
  process.exit(0)
}

const host = endpoint.replace(/^https?:\/\//, '')
const baseUrl = endpoint
const sha256 = (b) => crypto.createHash('sha256').update(b).digest('hex')
const hmac = (k, d) => crypto.createHmac('sha256', k).update(d).digest()
const enc = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase())

function signedHeaders(key, body, contentType) {
  const now = new Date()
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '')
  const dateStamp = amzDate.slice(0, 8)
  const payloadHash = sha256(body)
  const canonicalUri = '/' + bucket + '/' + key.split('/').map(enc).join('/')
  const canonicalHeaders = `host:${host}\nx-amz-content-sha256:${payloadHash}\nx-amz-date:${amzDate}\n`
  const signed = 'host;x-amz-content-sha256;x-amz-date'
  const canonicalRequest = ['PUT', canonicalUri, '', canonicalHeaders, signed, payloadHash].join('\n')
  const scope = `${dateStamp}/auto/s3/aws4_request`
  const stringToSign = ['AWS4-HMAC-SHA256', amzDate, scope, sha256(canonicalRequest)].join('\n')
  let k = hmac('AWS4' + secretKey, dateStamp)
  k = hmac(k, 'auto')
  k = hmac(k, 's3')
  k = hmac(k, 'aws4_request')
  const signature = crypto.createHmac('sha256', k).update(stringToSign).digest('hex')
  return {
    'content-type': contentType,
    'cache-control': 'public, max-age=31536000, immutable',
    'x-amz-content-sha256': payloadHash,
    'x-amz-date': amzDate,
    authorization: `AWS4-HMAC-SHA256 Credential=${accessKey}/${scope}, SignedHeaders=${signed}, Signature=${signature}`,
  }
}

function contentTypeFor(file) {
  if (file.endsWith('.mp3')) return 'audio/mpeg'
  if (file.endsWith('.json')) return 'application/json'
  if (file.endsWith('.webp')) return 'image/webp'
  if (file.endsWith('.png')) return 'image/png'
  if (file.endsWith('.jpg') || file.endsWith('.jpeg')) return 'image/jpeg'
  if (file.endsWith('.svg')) return 'image/svg+xml'
  return 'application/octet-stream'
}

let done = 0
let failed = 0
let bytes = 0
const started = Date.now()

async function uploadOne(f) {
  const body = fs.readFileSync(f.abs)
  const key = (prefix + f.rel).replace(/\/{2,}/g, '/')
  const headers = signedHeaders(key, body, contentTypeFor(f.abs))
  const url = `${baseUrl}/${bucket}/${key.split('/').map(enc).join('/')}`
  const res = await fetch(url, { method: 'PUT', headers, body })
  if (!res.ok) {
    failed += 1
    console.error('FAIL', res.status, key)
    return
  }
  done += 1
  bytes += body.length
  if (done % 200 === 0 || done === files.length) {
    const mb = (bytes / 1048576).toFixed(1)
    console.log(`uploaded ${done}/${files.length}  ${mb}MB  ${((Date.now() - started) / 1000).toFixed(0)}s`)
  }
}

async function run() {
  let idx = 0
  const workers = Array.from({ length: concurrency }, async () => {
    while (idx < files.length) {
      const f = files[idx++]
      try {
        await uploadOne(f)
      } catch (e) {
        failed += 1
        console.error('ERR', f.rel, e.message)
      }
    }
  })
  await Promise.all(workers)
  console.log(JSON.stringify({ done, failed, files: files.length, bytes, seconds: ((Date.now() - started) / 1000).toFixed(0) }))
  if (failed) process.exitCode = 1
}
run()
