import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AudioCache } from '@/platform/cache'
import { getPassageSentenceAudio } from './audio'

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
}

function stubFetch(response: () => Response): { calls: string[]; fetchImpl: typeof fetch } {
  const calls: string[] = []
  const fetchImpl = (async (input: RequestInfo | URL) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    calls.push(url)
    return response()
  }) as typeof fetch
  return { calls, fetchImpl }
}

const audio = (): Response => new Response('mp3-bytes', { status: 200 })
const PATH = 'passage/cefr-a2-1-s1/0.mp3'
const URL_UNDER_ROOT = '/content/audio/passage/cefr-a2-1-s1/0.mp3'

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('passage sentence audio', () => {
  it('fetches from the audio root and serves the cache on the next call', async () => {
    const cache = new MemoryCache()
    const { calls, fetchImpl } = stubFetch(audio)

    const first = await getPassageSentenceAudio(PATH, { cache, fetchImpl })
    expect(first).toMatchObject({ status: 'fetched', url: URL_UNDER_ROOT })
    expect(await first.blob?.text()).toBe('mp3-bytes')
    expect(calls).toEqual([URL_UNDER_ROOT])

    const second = await getPassageSentenceAudio(PATH, { cache, fetchImpl })
    expect(second.status).toBe('cached')
    expect(calls).toHaveLength(1)
  })

  it('reports a text-only sentence as missing without touching the network', async () => {
    const { calls, fetchImpl } = stubFetch(audio)
    expect(await getPassageSentenceAudio('', { cache: new MemoryCache(), fetchImpl })).toEqual({
      path: '',
      status: 'missing',
    })
    expect(calls).toEqual([])
  })

  it('reports 404 as missing, 5xx and network errors as failed', async () => {
    const notFound = stubFetch(() => new Response('nope', { status: 404 }))
    expect((await getPassageSentenceAudio(PATH, { cache: new MemoryCache(), fetchImpl: notFound.fetchImpl })).status).toBe(
      'missing',
    )
    const serverError = stubFetch(() => new Response('boom', { status: 503 }))
    expect(
      (await getPassageSentenceAudio(PATH, { cache: new MemoryCache(), fetchImpl: serverError.fetchImpl })).status,
    ).toBe('failed')
    const network = (async () => {
      throw new Error('offline')
    }) as unknown as typeof fetch
    const failed = await getPassageSentenceAudio(PATH, { cache: new MemoryCache(), fetchImpl: network })
    expect(failed).toMatchObject({ status: 'failed', url: URL_UNDER_ROOT })
    expect(failed.blob).toBeUndefined()
  })

  it('never treats an HTML fallback (200 text/html) as audio', async () => {
    const cache = new MemoryCache()
    const { fetchImpl } = stubFetch(
      () =>
        new Response('<!doctype html><html></html>', {
          status: 200,
          headers: { 'content-type': 'text/html; charset=utf-8' },
        }),
    )
    const result = await getPassageSentenceAudio(PATH, { cache, fetchImpl })
    expect(result.status).toBe('missing')
    expect(result.blob).toBeUndefined()
    expect(cache.store.size).toBe(0)
  })

  it('drops a poisoned cache entry that holds HTML instead of audio', async () => {
    const cache = new MemoryCache()
    await cache.put(URL_UNDER_ROOT, new Response('<!doctype html>', { headers: { 'content-type': 'text/html' } }))
    const { calls, fetchImpl } = stubFetch(audio)
    const result = await getPassageSentenceAudio(PATH, { cache, fetchImpl })
    expect(result.status).toBe('fetched')
    expect(calls).toEqual([URL_UNDER_ROOT])
    expect(await cache.store.get(URL_UNDER_ROOT)?.text()).toBe('mp3-bytes')
  })

  it('serves already cached audio while offline and reports uncached audio as offline (AC-R06)', async () => {
    const cache = new MemoryCache()
    const { calls, fetchImpl } = stubFetch(audio)
    await getPassageSentenceAudio(PATH, { cache, fetchImpl })

    vi.stubGlobal('navigator', { onLine: false })
    const cached = await getPassageSentenceAudio(PATH, { cache, fetchImpl })
    expect(cached.status).toBe('cached')
    expect(calls).toHaveLength(1)

    const uncached = await getPassageSentenceAudio('passage/cefr-a2-2-s1/1.mp3', { cache, fetchImpl })
    expect(uncached).toMatchObject({ status: 'offline' })
    expect(uncached.blob).toBeUndefined()
    expect(calls).toHaveLength(1)
  })
})
