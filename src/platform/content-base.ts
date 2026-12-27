/**
 * 统一内容资源根地址（Phase 1 / R2 内容迁移）。
 *
 * - `CONTENT_BASE`：唯一读取并规范化 `VITE_CONTENT_BASE` 的地方；
 *   未配置时保持 `/content`（与改造前输出逐字一致）；生产可配置为 R2 自定义域。
 * - `contentUrl(path)`：把内容路径映射到 `CONTENT_BASE`：
 *   1. `http(s)://`、`//` 开头的绝对 URL 原样返回（例如 media-index 中已指向 R2 的地址）；
 *   2. 旧站点绝对路径 `/content/...` 映射到 `CONTENT_BASE` 根（R2 桶内目录与旧 `/content/` 一一对应）；
 *   3. 相对路径拼到 `CONTENT_BASE` 后；
 *   4. 幂等：已是 `CONTENT_BASE` 开头的地址不会重复拼接；query / hash 原样保留。
 * - `resolveContentUrl(baseUrl, relativePath)`：在某个内容包/目录 base 上解析相对子路径
 *   （relativePath 本身是绝对 URL 时原样返回）。
 *
 * 约定：业务页面与服务不得自行拼接内容域名；URL 访问边界统一调用本模块。
 */

type EnvLike = Record<string, string | undefined>

const env = (import.meta as unknown as { env?: EnvLike }).env || {}

const DEFAULT_CONTENT_BASE = '/content'
const ABSOLUTE_URL = /^(?:https?:\/\/|\/\/)/i

interface ParsedContentBase {
  base: string
  configured: boolean
  valid: boolean
}

function parseContentBase(raw: string | undefined): ParsedContentBase {
  const value = typeof raw === 'string' ? raw.trim() : ''
  if (!value) return { base: DEFAULT_CONTENT_BASE, configured: false, valid: true }
  if (/\s/.test(value)) return { base: DEFAULT_CONTENT_BASE, configured: true, valid: false }
  if (/^https?:\/\//i.test(value)) {
    try {
      const url = new URL(value)
      if ((url.protocol !== 'http:' && url.protocol !== 'https:') || !url.host || url.search || url.hash) {
        return { base: DEFAULT_CONTENT_BASE, configured: true, valid: false }
      }
      const path = url.pathname.replace(/\/+$/, '')
      return { base: `${url.origin}${path}`, configured: true, valid: true }
    } catch {
      return { base: DEFAULT_CONTENT_BASE, configured: true, valid: false }
    }
  }
  if (value.startsWith('/') && !value.startsWith('//')) {
    if (value.includes('?') || value.includes('#')) {
      return { base: DEFAULT_CONTENT_BASE, configured: true, valid: false }
    }
    const normalized = value.replace(/\/+$/, '')
    if (!normalized) return { base: DEFAULT_CONTENT_BASE, configured: true, valid: false }
    return { base: normalized, configured: true, valid: true }
  }
  return { base: DEFAULT_CONTENT_BASE, configured: true, valid: false }
}

/** 规范化内容根：未配置 / 非法 → `/content`；去掉尾部斜杠；只接受 `/...` 或 `http(s)://...`。 */
export function normalizeContentBase(raw: string | undefined): string {
  return parseContentBase(raw).base
}

function joinContentPath(base: string, rel: string): string {
  const cleanRel = rel.replace(/^\/+/, '')
  if (!cleanRel) return base
  const joined = base === '/' ? `/${cleanRel}` : `${base}/${cleanRel}`
  // 合并路径内的重复斜杠（保留 `http://` / `https://` 的协议分隔）
  return joined.replace(/(^|[^:/])\/{2,}/g, '$1/')
}

/** 创建绑定到指定内容根的解析函数（纯函数工厂，供单测与模块级 `contentUrl` 使用）。 */
export function createContentUrl(base: string): (path: string) => string {
  const normalizedBase = normalizeContentBase(base)
  return function resolve(path: string): string {
    if (typeof path !== 'string' || path === '') return path ?? ''
    if (ABSOLUTE_URL.test(path)) return path
    // 非默认的路径型 base（如 `/c`）下，已带 base 前缀的输入原样返回，保证幂等
    if (
      normalizedBase !== DEFAULT_CONTENT_BASE &&
      !/^https?:\/\//i.test(normalizedBase) &&
      (path === normalizedBase || path.startsWith(`${normalizedBase}/`))
    ) {
      return path
    }
    const suffixIndex = path.search(/[?#]/)
    const rawPath = suffixIndex >= 0 ? path.slice(0, suffixIndex) : path
    const suffix = suffixIndex >= 0 ? path.slice(suffixIndex) : ''
    if (rawPath === '') return `${normalizedBase}${suffix}`
    let rel: string
    if (rawPath === '/content') rel = ''
    else if (rawPath.startsWith('/content/')) rel = rawPath.slice('/content/'.length)
    else rel = rawPath.replace(/^\/+/, '')
    if (rel === '') return `${normalizedBase}${suffix}`
    return `${joinContentPath(normalizedBase, rel)}${suffix}`
  }
}

const RAW_CONTENT_BASE = env.VITE_CONTENT_BASE
const parsedEnvBase = parseContentBase(RAW_CONTENT_BASE)
if (parsedEnvBase.configured && !parsedEnvBase.valid) {
  console.warn(
    `[content-base] VITE_CONTENT_BASE 配置无效（${JSON.stringify(RAW_CONTENT_BASE)}），已回退 ${DEFAULT_CONTENT_BASE}`,
  )
}

/** 内容资源根地址（唯一读取 `VITE_CONTENT_BASE` 的出口）。 */
export const CONTENT_BASE: string = parsedEnvBase.base

/** 把内容路径（旧 `/content/...`、相对路径、绝对 URL）解析为可访问 URL。 */
export const contentUrl: (path: string) => string = createContentUrl(CONTENT_BASE)

/**
 * 在 baseUrl 上解析相对子路径。
 * - baseUrl 可以是旧 `/content/...` 路径，也可以是 R2 绝对地址；
 * - relativePath 是绝对 URL（`http(s)://` 或 `//`）时原样返回；
 * - relativePath 以 `/content/` 开头视为内容根路径（忽略 baseUrl）；
 * - 其它相对路径（含以 `/` 开头）拼到 baseUrl 后，合并重复斜杠并保留 query/hash。
 */
export function resolveContentUrl(baseUrl: string, relativePath: string): string {
  const base = contentUrl(baseUrl ?? '')
  const rel = typeof relativePath === 'string' ? relativePath : ''
  if (rel === '') return base === '/' ? base : base.replace(/\/+$/, '')
  if (ABSOLUTE_URL.test(rel)) return rel
  if (rel.startsWith('?') || rel.startsWith('#')) return `${base.replace(/\/+$/, '')}${rel}`
  if (rel === '/content' || rel.startsWith('/content/')) return contentUrl(rel)
  const trimmedBase = base === '/' ? '' : base.replace(/\/+$/, '')
  return joinContentPath(trimmedBase || '/', rel)
}
