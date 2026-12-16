import { describe, expect, it } from 'vitest'
import { createHttpTransport, SyncHttpError } from './http-transport'
import { SyncAuthError, SyncRevisionConflictError } from './transport'

interface Call {
  url: string
  init: RequestInit
}

function fakeFetch(handler: (call: Call) => Response): { fetch: typeof globalThis.fetch; calls: Call[] } {
  const calls: Call[] = []
  const fetchImpl: typeof globalThis.fetch = async (input, init) => {
    const call = {
      url: typeof input === 'string' ? input : input instanceof URL ? input.href : input.url,
      init: (init ?? {}) as RequestInit,
    }
    calls.push(call)
    return handler(call)
  }
  return { fetch: fetchImpl, calls }
}

const ok = (body: unknown): Response =>
  new Response(JSON.stringify(body), { status: 200, headers: { 'Content-Type': 'application/json' } })

const headersOf = (init: RequestInit): Record<string, string> =>
  init.headers as Record<string, string>

describe('http transport (T-104b / D-207)', () => {
  it('pulls with the bearer token and parses rev / records / hasMore', async () => {
    const { fetch, calls } = fakeFetch(() =>
      ok({ rev: 5, records: [{ kind: 'event', id: 'op-1', data: { ts: 1 } }], hasMore: true }),
    )
    const transport = createHttpTransport({ baseUrl: 'https://sync.test/', token: 'fam.secret', fetch })
    const result = await transport.pull({ since: 3 })
    expect(result).toEqual({ rev: 5, records: [{ kind: 'event', id: 'op-1', data: { ts: 1 } }], hasMore: true })
    expect(calls[0].url).toBe('https://sync.test/v1/sync/pull?since=3&limit=40')
    expect(headersOf(calls[0].init).Authorization).toBe('Bearer fam.secret')
  })

  it('caps the pull limit at the server maximum of 40 revisions', async () => {
    const { fetch, calls } = fakeFetch(() => ok({ rev: 0, records: [], hasMore: false }))
    const transport = createHttpTransport({ baseUrl: 'https://sync.test', token: 't', fetch, pullLimit: 500 })
    await transport.pull({ since: 0, limit: 500 })
    expect(calls[0].url).toContain('limit=40')
  })

  it('pushes baseRev and records and returns the new revision', async () => {
    const { fetch, calls } = fakeFetch(() => ok({ rev: 7, accepted: 2 }))
    const transport = createHttpTransport({ baseUrl: 'https://sync.test', token: 'fam.secret', fetch })
    const records = [
      { kind: 'review' as const, id: 'op-1', data: { ts: 1 } },
      { kind: 'card' as const, id: 'k', data: { key: 'k' } },
    ]
    const result = await transport.push({ baseRev: 6, records })
    expect(result).toEqual({ rev: 7, accepted: 2 })
    expect(calls[0].init.method).toBe('POST')
    expect(JSON.parse(String(calls[0].init.body))).toEqual({ baseRev: 6, records })
  })

  it('maps 412 to a revision conflict and 401 to an auth failure', async () => {
    const conflict = createHttpTransport({
      baseUrl: 'https://sync.test',
      token: 't',
      fetch: fakeFetch(() => new Response(JSON.stringify({ error: 'conflict', rev: 9 }), { status: 412 })).fetch,
    })
    await expect(conflict.push({ baseRev: 1, records: [] })).rejects.toBeInstanceOf(SyncRevisionConflictError)

    const unauthorized = createHttpTransport({
      baseUrl: 'https://sync.test',
      token: 't',
      fetch: fakeFetch(() => new Response('unauthorized', { status: 401 })).fetch,
    })
    await expect(unauthorized.pull({ since: 0 })).rejects.toBeInstanceOf(SyncAuthError)
    await expect(unauthorized.push({ baseRev: 0, records: [] })).rejects.toBeInstanceOf(SyncAuthError)
  })

  it('raises a typed error with the server code for other failures', async () => {
    const transport = createHttpTransport({
      baseUrl: 'https://sync.test',
      token: 't',
      fetch: fakeFetch(() => new Response(JSON.stringify({ error: 'busy' }), { status: 503 })).fetch,
    })
    await expect(transport.pull({ since: 0 })).rejects.toMatchObject({
      name: 'SyncHttpError',
      status: 503,
      code: 'busy',
      message: 'sync http 503: busy',
    })
    await expect(transport.push({ baseRev: 0, records: [] })).rejects.toBeInstanceOf(SyncHttpError)
  })
})
