import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  APP_CHANGELOG,
  CHANGELOG_URL,
  compareVersion,
  fetchRemoteChangelog,
  type ChangelogEntry,
} from './changelog'

const remoteEntries: ChangelogEntry[] = [
  {
    version: '9.9.9',
    date: '2026-12-24',
    title: '服务器最新记录',
    items: ['条目一', '条目二'],
  },
  {
    version: '9.9.8',
    date: '2026-12-23',
    title: '上一版',
    items: ['条目'],
  },
]

function mockFetch(result: { ok?: boolean; payload?: unknown; throwError?: boolean }) {
  const fn = vi.fn(async () => {
    if (result.throwError) throw new Error('network down')
    return {
      ok: result.ok ?? true,
      json: async () => result.payload,
    } as Response
  })
  vi.stubGlobal('fetch', fn)
  return fn
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('changelog server feed (D-258)', () => {
  it('keeps the built-in changelog as offline fallback and points at the server JSON', () => {
    expect(CHANGELOG_URL).toBe('/content/changelog.json')
    expect(APP_CHANGELOG.length).toBeGreaterThan(0)
  })

  it('fetches and validates server entries with no-store', async () => {
    const fetchMock = mockFetch({ payload: remoteEntries })
    const result = await fetchRemoteChangelog(50)
    expect(result).toEqual(remoteEntries)
    expect(fetchMock).toHaveBeenCalledWith(
      '/content/changelog.json',
      expect.objectContaining({ cache: 'no-store' }),
    )
  })

  it('returns null on HTTP errors, malformed payloads, and network failures', async () => {
    mockFetch({ ok: false, payload: remoteEntries })
    expect(await fetchRemoteChangelog(50)).toBeNull()

    mockFetch({ payload: [] })
    expect(await fetchRemoteChangelog(50)).toBeNull()

    mockFetch({ payload: [{ version: '1.0.0', date: '2026-01-01', title: '缺条目', items: [] }] })
    expect(await fetchRemoteChangelog(50)).toBeNull()

    mockFetch({ throwError: true })
    expect(await fetchRemoteChangelog(50)).toBeNull()
  })

  it('aborts a slow request and returns null so callers keep the built-in data', async () => {
    const fetchMock = vi.fn(
      (_url: string, init?: { signal?: AbortSignal }) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => reject(new Error('aborted')))
        }),
    )
    vi.stubGlobal('fetch', fetchMock)
    expect(await fetchRemoteChangelog(5)).toBeNull()
  })

  it('compares x.y.z versions numerically', () => {
    expect(compareVersion('0.1.53', '0.1.53')).toBe(0)
    expect(compareVersion('0.1.53', '0.1.52')).toBeGreaterThan(0)
    expect(compareVersion('0.1.9', '0.1.10')).toBeLessThan(0)
    expect(compareVersion('1.0.0', '0.9.9')).toBeGreaterThan(0)
  })
})
