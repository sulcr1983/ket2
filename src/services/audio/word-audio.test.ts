import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AudioCache } from '@/platform/cache'
import { closeDatabase, count, deleteDatabase, openDatabase, put } from '@/platform/idb'
import { getWordAudio, prefetchPackWordAudio, wordAudioUrl } from './word-audio'

class MemoryCache implements AudioCache {
  store = new Map<string, Response>()

  async match(url: string): Promise<Response | undefined> {
    return this.store.get(url)?.clone()
  }

  async put(url: string, response: Response): Promise<void> {
    this.store.set(url, response.clone())
  }

  async delete(url: string): Promise<boolean> {
    return this.store.delete(url)
  }

  clear(): void {
    this.store.clear()
  }
}

let name: string
let db: IDBDatabase

beforeEach(async () => {
  name = `ket2-audio-${Date.now()}-${Math.random()}`
  db = await openDatabase(name)
  await put(db, 'entries', { eid: 'e_aaaaaaaa', slug: 'apple', w: 'apple' })
  await put(db, 'entries', { eid: 'e_aaaaaaab', slug: 'ice_cream', w: 'ice cream' })
  await put(db, 'entries', { eid: 'e_aaaaaaac', slug: 'bad slug!', w: 'bad' })
  await put(db, 'packs', {
    packId: 'audio-pack',
    status: 'installed',
    words: [{ eid: 'e_aaaaaaaa' }, { eid: 'e_aaaaaaab' }],
  })
})

afterEach(async () => {
  closeDatabase(db)
  await deleteDatabase(name)
  vi.unstubAllGlobals()
})

function stubFetch(ok = true): { calls: string[]; fetchImpl: typeof fetch } {
  const calls: string[] = []
  const fetchImpl = (async (input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    calls.push(url)
    return ok ? new Response('mp3-bytes', { status: 200 }) : new Response('boom', { status: 500 })
  }) as typeof fetch
  return { calls, fetchImpl }
}

describe('word audio service', () => {
  it('builds the V1-compatible word URL and caches fetched audio', async () => {
    expect(wordAudioUrl({ slug: 'ice_cream' })).toBe('/content/audio/w/ice_cream.mp3')
    expect(wordAudioUrl({ slug: '../evil' })).toBeUndefined()

    const cache = new MemoryCache()
    const { calls, fetchImpl } = stubFetch()
    const first = await getWordAudio(db, 'e_aaaaaaaa', { cache, fetchImpl })
    expect(first.status).toBe('fetched')
    expect(first.url).toBe('/content/audio/w/apple.mp3')
    expect(await first.blob?.text()).toBe('mp3-bytes')
    expect(calls).toEqual(['/content/audio/w/apple.mp3'])

    const second = await getWordAudio(db, 'e_aaaaaaaa', { cache, fetchImpl })
    expect(second.status).toBe('cached')
    expect(calls).toHaveLength(1)
    expect(await count(db, 'cards')).toBe(0)
    expect(await count(db, 'events')).toBe(0)
  })

  it('reports failed and offline states without inventing audio', async () => {
    const cache = new MemoryCache()
    const failed = await getWordAudio(db, 'e_aaaaaaaa', { cache, fetchImpl: stubFetch(false).fetchImpl })
    expect(failed).toMatchObject({ status: 'failed' })
    expect(failed.blob).toBeUndefined()

    vi.stubGlobal('navigator', { onLine: false })
    const offline = await getWordAudio(db, 'e_aaaaaaaa', { cache, fetchImpl: stubFetch().fetchImpl })
    expect(offline).toMatchObject({ status: 'offline' })
    expect(offline.blob).toBeUndefined()
  })

  it('marks entries without a usable slug as missing', async () => {
    const result = await getWordAudio(db, 'e_aaaaaaac', {
      cache: new MemoryCache(),
      fetchImpl: stubFetch().fetchImpl,
    })
    expect(result).toMatchObject({ status: 'missing' })
    expect(result.url).toBeUndefined()
  })

  it('never treats an HTML fallback (200 text/html) as audio', async () => {
    // Cloudflare Pages 无 404.html 时会把未匹配路径兜底成 index.html + 200
    const fetchImpl = (async () =>
      new Response('<!doctype html><html></html>', {
        status: 200,
        headers: { 'content-type': 'text/html; charset=utf-8' },
      })) as unknown as typeof fetch
    const cache = new MemoryCache()
    const result = await getWordAudio(db, 'e_aaaaaaaa', { cache, fetchImpl })
    expect(result.status).toBe('missing')
    expect(result.blob).toBeUndefined()
    // 绝不能把 HTML 写进音频缓存
    expect(cache.store.size).toBe(0)
  })

  it('reports 404 as missing and 5xx as failed', async () => {
    const notFound = (async () => new Response('nope', { status: 404 })) as unknown as typeof fetch
    expect((await getWordAudio(db, 'e_aaaaaaaa', { cache: new MemoryCache(), fetchImpl: notFound })).status).toBe(
      'missing',
    )
    const serverError = (async () => new Response('boom', { status: 503 })) as unknown as typeof fetch
    expect(
      (await getWordAudio(db, 'e_aaaaaaaa', { cache: new MemoryCache(), fetchImpl: serverError })).status,
    ).toBe('failed')
  })

  it('drops a poisoned cache entry that holds HTML instead of audio', async () => {
    const cache = new MemoryCache()
    const url = '/content/audio/w/apple.mp3'
    await cache.put(url, new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } }))
    const { calls, fetchImpl } = stubFetch()
    const result = await getWordAudio(db, 'e_aaaaaaaa', { cache, fetchImpl })
    expect(result.status).toBe('fetched')
    expect(calls).toEqual([url])
    // 旧坏缓存被清掉并替换成真音频
    expect(await cache.store.get(url)?.text()).toBe('mp3-bytes')
  })

  it('prefetches pack word audio and can rebuild the cache', async () => {
    const cache = new MemoryCache()
    const { calls, fetchImpl } = stubFetch()

    const first = await prefetchPackWordAudio(db, 'audio-pack', { cache, fetchImpl })
    expect(first).toMatchObject({ fetched: 2, cached: 0, missing: 0, failed: 0, offline: 0 })
    expect(calls).toHaveLength(2)

    const second = await prefetchPackWordAudio(db, 'audio-pack', { cache, fetchImpl })
    expect(second).toMatchObject({ cached: 2, fetched: 0 })
    expect(calls).toHaveLength(2)

    cache.clear()
    const rebuilt = await prefetchPackWordAudio(db, 'audio-pack', { cache, fetchImpl })
    expect(rebuilt).toMatchObject({ cached: 0, fetched: 2 })
    expect(calls).toHaveLength(4)
  })
})
