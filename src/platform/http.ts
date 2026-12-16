export interface FetchProgress {
  loaded: number
  total: number
}

/**
 * 下载字节。可选 `onProgress` 用于真实进度反馈（首页首次下载离线资源）。
 * 不传时行为与之前完全一致（一次性 arrayBuffer）。
 */
export async function fetchBytes(
  url: string,
  onProgress?: (p: FetchProgress) => void,
  signal?: AbortSignal,
): Promise<Uint8Array> {
  if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
  const response = await fetch(url, signal ? { signal } : undefined)
  if (!response.ok) throw new Error(`fetch failed ${response.status}: ${url}`)

  if (!onProgress || !response.body) {
    return new Uint8Array(await response.arrayBuffer())
  }

  const total = Number(response.headers.get('content-length') ?? 0)
  const reader = response.body.getReader()
  const chunks: Uint8Array[] = []
  let loaded = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    if (value) {
      chunks.push(value)
      loaded += value.byteLength
      onProgress({ loaded, total })
    }
  }
  const out = new Uint8Array(loaded)
  let offset = 0
  for (const chunk of chunks) {
    out.set(chunk, offset)
    offset += chunk.byteLength
  }
  return out
}

export async function fetchJson<T>(url: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(url, signal ? { signal } : undefined)
  if (!response.ok) throw new Error(`fetch failed ${response.status}: ${url}`)
  return (await response.json()) as T
}

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes as unknown as BufferSource)
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('')
}
