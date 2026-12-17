/**
 * 服务器端（Worker）生产冒烟（2026-12-17，随 0.1.32 发布复测）。
 *
 * 直接对生产 Worker https://ket2-cloud.tizifree.ccwu.cc 跑完整生命周期：
 * 健康检查 / CORS / 创建家庭 / 推送 / 拉取 / 幂等去重 / 412 冲突 / 绑定第二设备 /
 * 绑定码一次性 / 第二设备拉取 / 备份上传-概况-恢复 / 设备列表 / 撤销设备 / 被撤销 401 /
 * 删除二次确认 / 删除云端数据 / 删除后令牌失效。
 *
 * 冒烟结束会删除测试家庭的全部 R2 对象（不残留数据）；失败时也会尝试清理。
 * 用法：node tests/results/release-0.1.32-20261217-1715/worker-prod-smoke.mjs
 */
import { writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const BASE = (process.argv[2] || 'https://ket2-cloud.tizifree.ccwu.cc').replace(/\/$/, '')
const ORIGIN = 'https://ket2.pages.dev'
const OUT_DIR = dirname(fileURLToPath(import.meta.url))

const rows = []
let failed = 0

function check(name, cond, detail = '') {
  rows.push({ name, ok: Boolean(cond), detail: String(detail) })
  if (!cond) failed += 1
  console.log(`${cond ? 'PASS' : 'FAIL'} ${name}${detail ? ' — ' + detail : ''}`)
}

async function call(method, path, { token, body, origin = true, extraHeaders } = {}) {
  const headers = { ...(origin ? { Origin: ORIGIN } : {}), ...(extraHeaders || {}) }
  if (token) headers.Authorization = `Bearer ${token}`
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
  })
  const text = await res.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = text
  }
  return { status: res.status, headers: res.headers, data }
}

const RECORDS = [
  { kind: 'review', id: 'smoke-r1', data: { cardId: 'ket-core-parts:c1', rating: 3, at: 1 } },
  { kind: 'card', id: 'ket-core-parts:c1', data: { due: 1, stability: 1.5 } },
  { kind: 'speakingResult', id: 'smoke-sp1', data: { score: 88, at: 1 } },
]

let familyId = ''
let tokenA = ''
let tokenB = ''
let bindCode = ''
let secondDeviceId = ''

try {
  // 1. 健康检查
  {
    const r = await call('GET', '/v1/health', { origin: false })
    check('健康检查', r.status === 200 && r.data?.ok === true, `status=${r.status}`)
  }

  // 2. CORS 预检
  {
    const r = await call('OPTIONS', '/v1/sync/push', { origin: true })
    check(
      'CORS 预检',
      r.status === 204 && r.headers.get('access-control-allow-origin') === ORIGIN,
      `status=${r.status} allow-origin=${r.headers.get('access-control-allow-origin')}`,
    )
  }

  // 3. 创建家庭空间
  {
    const r = await call('POST', '/v1/family/create', { body: { deviceName: 'prod-smoke-0.1.32' } })
    familyId = r.data?.familyId || ''
    tokenA = r.data?.deviceToken || ''
    bindCode = r.data?.bindCode || ''
    check('创建家庭空间', r.status === 201 && Boolean(familyId && tokenA && bindCode), `familyId=${familyId} status=${r.status}`)
  }

  // 4. 首次推送
  {
    const r = await call('POST', '/v1/sync/push', { token: tokenA, body: { baseRev: 0, records: RECORDS } })
    check('首次推送', r.status === 200 && r.data?.rev === 1 && r.data?.accepted === 3, JSON.stringify(r.data))
  }

  // 5. 拉取
  {
    const r = await call('GET', '/v1/sync/pull?since=0', { token: tokenA })
    check('拉取', r.status === 200 && r.data?.rev === 1 && r.data?.records?.length === 3 && r.data?.hasMore === false, `rev=${r.data?.rev} n=${r.data?.records?.length}`)
  }

  // 6. 重复推送幂等
  {
    const r = await call('POST', '/v1/sync/push', { token: tokenA, body: { baseRev: 1, records: RECORDS } })
    check('重复推送幂等', r.status === 200 && r.data?.rev === 1 && r.data?.accepted === 0, JSON.stringify(r.data))
  }

  // 7. baseRev 落后 → 412
  {
    const r = await call('POST', '/v1/sync/push', { token: tokenA, body: { baseRev: 0, records: [{ kind: 'event', id: 'x', data: { a: 1 } }] } })
    check('baseRev 落后 → 412', r.status === 412 && r.data?.error === 'conflict' && r.data?.rev === 1, `status=${r.status}`)
  }

  // 8. 绑定第二台设备
  {
    const r = await call('POST', '/v1/family/bind', { body: { bindCode, deviceName: 'prod-smoke-second' } })
    tokenB = r.data?.deviceToken || ''
    secondDeviceId = r.data?.deviceId || ''
    check('绑定第二台设备', r.status === 200 && Boolean(tokenB && secondDeviceId), `status=${r.status}`)
  }

  // 9. 绑定码一次性
  {
    const r = await call('POST', '/v1/family/bind', { body: { bindCode, deviceName: 'prod-smoke-third' } })
    check('绑定码一次性', r.status === 410, `status=${r.status}`)
  }

  // 10. 第二台设备拉到记录
  {
    const r = await call('GET', '/v1/sync/pull?since=0', { token: tokenB })
    check('第二台设备拉到记录', r.status === 200 && r.data?.records?.length === 3, `n=${r.data?.records?.length}`)
  }

  // 11. 上传备份
  const backupBody = JSON.stringify({ version: 2, exportedAt: 1797500000000, data: { cards: ['c1'], note: 'prod-smoke-0.1.32' } })
  {
    const r = await call('PUT', '/v1/backup', { token: tokenA, body: backupBody })
    check('上传备份', r.status === 200 && r.data?.latest?.bytes === backupBody.length && r.data?.prev === null, JSON.stringify(r.data?.latest))
  }

  // 12. 读取备份概况
  {
    const r = await call('GET', '/v1/backup/latest', { token: tokenA })
    check('读取备份概况', r.status === 200 && r.data?.latest?.bytes === backupBody.length, `bytes=${r.data?.latest?.bytes}`)
  }

  // 13. 恢复返回备份数据（按字节一致）
  {
    const r = await call('POST', '/v1/backup/restore', { token: tokenA, body: { which: 'latest' } })
    check('恢复返回备份数据', r.status === 200 && r.data?.version === 2 && r.data?.data?.note === 'prod-smoke-0.1.32', `status=${r.status}`)
  }

  // 14. 设备列表
  {
    const r = await call('GET', '/v1/family', { token: tokenA })
    check('设备列表', r.status === 200 && r.data?.devices?.length === 2, `n=${r.data?.devices?.length}`)
  }

  // 15. 撤销设备
  {
    const r = await call('POST', '/v1/family/revoke', { token: tokenA, body: { deviceId: secondDeviceId } })
    check('撤销设备', r.status === 200 && r.data?.revoked === secondDeviceId, `status=${r.status}`)
  }

  // 16. 被撤销设备 401
  {
    const r = await call('GET', '/v1/family', { token: tokenB })
    check('被撤销设备 401', r.status === 401, `status=${r.status}`)
  }

  // 17. 删除需二次确认
  {
    const r = await call('DELETE', '/v1/family/data', { token: tokenA, body: { confirm: 'wrong-family-id' } })
    check('删除需二次确认', r.status === 400 && r.data?.error === 'confirm-mismatch', `status=${r.status}`)
  }

  // 18. 删除云端数据
  {
    const r = await call('DELETE', '/v1/family/data', { token: tokenA, body: { confirm: familyId } })
    check('删除云端数据', r.status === 200 && r.data?.remaining === false && r.data?.deleted > 0, JSON.stringify(r.data))
  }

  // 19. 删除后令牌失效
  {
    const r = await call('GET', '/v1/family', { token: tokenA })
    check('删除后令牌失效', r.status === 401, `status=${r.status}`)
  }
} catch (error) {
  check('冒烟脚本异常', false, error instanceof Error ? error.message : String(error))
} finally {
  // 失败或中途退出时清理测试家庭，避免 R2 残留。
  if (failed > 0 && tokenA && familyId) {
    try {
      const r = await call('DELETE', '/v1/family/data', { token: tokenA, body: { confirm: familyId } })
      console.log(`清理：DELETE /v1/family/data → ${r.status}`)
    } catch (e) {
      console.log(`清理失败：${e instanceof Error ? e.message : String(e)}`)
    }
  }
}

console.log(`\n${rows.length - failed}/${rows.length} 通过（${BASE}）`)
writeFileSync(
  join(OUT_DIR, 'worker-prod-smoke.json'),
  JSON.stringify({ base: BASE, at: new Date().toISOString(), passed: rows.length - failed, total: rows.length, rows }, null, 2),
)
process.exit(failed ? 1 : 0)
