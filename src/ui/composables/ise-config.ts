export interface ParsedIseConfig {
  appid?: string
  apikey?: string
  apisecret?: string
}

type IseField = keyof ParsedIseConfig

function fieldOfKey(raw: string): IseField | undefined {
  const key = raw.toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (!key) return undefined
  if (key.includes('APISECRET')) return 'apisecret'
  if (key.includes('APIKEY')) return 'apikey'
  if (key.includes('APPID')) return 'appid'
  return undefined
}

const LABEL_ONLY_RE = /^(?:[A-Za-z0-9]+[_-])*(?:app[\s_-]*id|api[\s_-]*key|api[\s_-]*secret)$/i

function labelFieldOf(line: string): IseField | undefined {
  const candidate = line.replace(/[:=]\s*$/, '').trim().replace(/^["']|["']$/g, '')
  return LABEL_ONLY_RE.test(candidate) ? fieldOfKey(candidate) : undefined
}

function assign(out: ParsedIseConfig, field: IseField | undefined, rawValue: string): void {
  if (!field || out[field]) return
  const value = cleanValue(rawValue)
  if (value) out[field] = value
}

function cleanValue(raw: string): string {
  let value = raw.trim()
  // 去掉行尾注释、引号与分隔符
  value = value.replace(/\s+(#|\/\/).*$/, '')
  value = value.replace(/[,;，；]+$/, '').trim()
  const quote = value[0]
  if (quote && '"\'`“‘'.includes(quote)) {
    const close = quote === '“' ? '”' : quote === '‘' ? '’' : quote
    const end = value.indexOf(close, 1)
    value = end > 0 ? value.slice(1, end) : value.slice(1)
    value = value.replace(/[,;，；]+$/, '').trim()
    return value
  }
  return value.replace(/^["'`]+|["'`]+$/g, '').trim()
}

function collectJson(value: unknown, out: ParsedIseConfig): void {
  if (Array.isArray(value)) {
    for (const item of value) collectJson(item, out)
    return
  }
  if (!value || typeof value !== 'object') return
  for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
    if (typeof item === 'string') {
      assign(out, fieldOfKey(key), item)
    } else {
      collectJson(item, out)
    }
  }
}

/**
 * 从粘贴的整段内容里识别讯飞 ISE 三项配置。
 *
 * 兼容常见来源格式：`.env`（KEY=VALUE，可带 export / const）、控制台逐行
 * `APPID：xxx` / `APPID: xxx` / `APPID xxx`、JSON（"appId": "xxx"）、
 * `const APPID = 'xxx'`，以及「标签一行、值下一行」的整页复制文本。
 */
export function parseIseConfig(text: string): ParsedIseConfig {
  const out: ParsedIseConfig = {}
  if (!text) return out
  const trimmed = text.trim()
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      collectJson(JSON.parse(trimmed), out)
      if (out.appid && out.apikey && out.apisecret) return out
    } catch {
      // 不是合法 JSON，继续按行识别
    }
  }

  const normalized = text.replace(/：/g, ':').replace(/＝/g, '=')
  let pending: IseField | undefined
  for (const rawLine of normalized.split(/\r?\n/)) {
    let line = rawLine.trim()
    if (!line || line.startsWith('#') || line.startsWith('//')) continue
    line = line.replace(/^(?:export|const|let|var)\s+/i, '')

    if (pending) {
      if (!labelFieldOf(line)) {
        assign(out, pending, line)
        pending = undefined
        continue
      }
      pending = undefined
    }

    // 标签单独一行（APPID / APIKey: / "apiKey":）
    const labelField = labelFieldOf(line)
    if (labelField) {
      pending = labelField
      continue
    }

    // KEY=VALUE / KEY: VALUE / "apiKey": "value"
    const sepMatch = line.match(/^([^:=]+?)\s*[:=]\s*(.+)$/)
    if (sepMatch) {
      const field = fieldOfKey(sepMatch[1].replace(/^["']|["']$/g, ''))
      if (field) {
        assign(out, field, sepMatch[2])
        continue
      }
    }

    // APPID 12345678（空白分隔）
    const spaceMatch = line.match(/^(.*?(?:app[\s_-]*id|api[\s_-]*key|api[\s_-]*secret))\s+(.+)$/i)
    if (spaceMatch) {
      assign(out, fieldOfKey(spaceMatch[1]), spaceMatch[2])
    }
  }
  return out
}
