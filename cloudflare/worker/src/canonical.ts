/**
 * 规范化序列化与摘要（D-207 / spec 08 §4.8）。
 *
 * `canonicalJson` 与客户端 `src/core/sync-merge.ts` 的实现逐条一致：
 * 对象键按码点排序、丢弃 undefined、Date 转 ISO。服务端去重键 = `(kind, id, canonical(data))`。
 */

export function canonicalJson(value: unknown): string {
  if (value === undefined) return 'null'
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null'
  if (value instanceof Date) return JSON.stringify(value.toISOString())
  if (Array.isArray(value)) return `[${value.map((item) => canonicalJson(item)).join(',')}]`
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, item]) => item !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
  return `{${entries.map(([key, item]) => `${JSON.stringify(key)}:${canonicalJson(item)}`).join(',')}}`
}

export async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}

function base64url(bytes: Uint8Array): string {
  let binary = ''
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** 随机标识（base64url）；`bytes` 决定熵：familyId 16、设备 8、令牌密钥 32。 */
export function randomId(bytes: number): string {
  const buffer = new Uint8Array(bytes)
  crypto.getRandomValues(buffer)
  return base64url(buffer)
}

/** 绑定码：8 位无歧义字符（去掉 0/1/I/O），显示时在中间加连字符。 */
const BIND_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

export function generateBindCode(): string {
  const buffer = new Uint8Array(8)
  crypto.getRandomValues(buffer)
  let code = ''
  for (const byte of buffer) code += BIND_ALPHABET[byte % BIND_ALPHABET.length]
  return code
}

/** 规范化用户输入的绑定码：去空格/连字符、转大写。 */
export function normalizeBindCode(input: unknown): string {
  return typeof input === 'string' ? input.replace(/[\s-]/g, '').toUpperCase() : ''
}

/** 展示用：`ABCD-EFGH`。 */
export function formatBindCode(code: string): string {
  return code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code
}

/** 定长比较，避免按字节提前返回。 */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}
