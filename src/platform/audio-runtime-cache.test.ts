import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  AUDIO_RUNTIME_CACHE_PATH_PREFIXES,
  createAudioRuntimeCachePattern,
  createContentImagesRuntimeCachePattern,
  createContentImagesRuntimeCachingRule,
  normalizeContentBaseForRuntimeCache,
} from '../../vite.config'

// Phase 4B / 4B.2：Service Worker 运行时缓存的 urlPattern 白名单测试。
// R2 公共域（生产 .env.local 的 VITE_AUDIO_BASE，此处用同形域名做纯函数测试）。
const AUDIO_BASE = 'https://ket2-audio.supersu.ccwu.cc'
const pattern = createAudioRuntimeCachePattern(AUDIO_BASE)
const at = (path: string): string => `${AUDIO_BASE}${path}`

describe('SW runtime cache pattern for audioBase (Phase 4B)', () => {
  it('匹配白名单六个目录下的资源 URL', () => {
    for (const path of [
      '/w/a.mp3',
      '/e2/a_0.mp3',
      '/passage/example/0.mp3',
      '/s/p1-01.mp3',
      '/q/a2mt-p1-001.mp3',
      '/img/a_m.webp',
    ]) {
      expect(pattern.test(at(path)), path).toBe(true)
    }
  })

  it('匹配白名单目录下的深层路径与带 query/hash 的 URL', () => {
    expect(pattern.test(at('/passage/example/1/2/3.mp3'))).toBe(true)
    expect(pattern.test(at('/w/a.mp3?v=2'))).toBe(true)
    expect(pattern.test(at('/w/a.mp3#t=1'))).toBe(true)
  })

  it('不匹配根目录的五个 catalog（不能被音频 CacheFirst 长期缓存）', () => {
    for (const path of [
      '/pack-catalog.json',
      '/reading-catalog.json',
      '/speaking-catalog.json',
      '/media-index.json',
      '/image-choice-words.json',
    ]) {
      expect(pattern.test(at(path)), path).toBe(false)
    }
  })

  it('不匹配 /packs/、/pool/ 以及其他不在白名单内的路径', () => {
    for (const path of [
      '/packs/example/pack.json',
      '/packs/ket-core/2026.12.22.6/pack.json',
      '/pool/example.json.gz',
      '/pool/2026.12.22.6.json',
      '/images/w/a.svg',
      '/other/a.mp3',
      '/',
      '/w',
      '/w/',
      '/e/among.mp3',
      '/w2/a.mp3',
      '/words/a.mp3',
      '/img2/a.webp',
      '/images/a.webp',
      '/passage2/x.mp3',
      '/s2/x.mp3',
      '/q2/x.mp3',
      '/e2x/x.mp3',
    ]) {
      expect(pattern.test(at(path)), path).toBe(false)
    }
  })

  it('不匹配非预期 origin（协议/主机/端口不同）下的同名路径', () => {
    for (const url of [
      'https://other.example/w/a.mp3',
      'https://other.example/img/a_m.webp',
      'http://ket2-audio.supersu.ccwu.cc/w/a.mp3',
      'https://ket2-audio.supersu.ccwu.cc.evil.example/w/a.mp3',
      'https://evil.example/?u=https://ket2-audio.supersu.ccwu.cc/w/a.mp3',
      'https://ket2-audio.supersu.ccwu.cc:8443/w/a.mp3',
      'https://ket2-audio.supersu.ccwu.cc@evil.example/w/a.mp3',
    ]) {
      expect(pattern.test(url), url).toBe(false)
    }
  })

  it('audioBase 带子路径时也按 origin + pathname 边界匹配', () => {
    const sub = createAudioRuntimeCachePattern('https://cdn.example.com/audio')
    expect(sub.test('https://cdn.example.com/audio/w/a.mp3')).toBe(true)
    expect(sub.test('https://cdn.example.com/audio/img/a.webp')).toBe(true)
    expect(sub.test('https://cdn.example.com/audio2/w/a.mp3')).toBe(false)
    expect(sub.test('https://cdn.example.com/w/a.mp3')).toBe(false)
    expect(sub.test('https://cdn.example.com/audio/pack-catalog.json')).toBe(false)
  })

  it('audioBase 末尾带斜杠时不会产生双斜杠或漏匹配', () => {
    const withSlash = createAudioRuntimeCachePattern('https://ket2-audio.supersu.ccwu.cc/')
    expect(withSlash.test(at('/w/a.mp3'))).toBe(true)
    expect(withSlash.test(at('/pack-catalog.json'))).toBe(false)
  })

  it('白名单仅包含指定的六个目录', () => {
    expect([...AUDIO_RUNTIME_CACHE_PATH_PREFIXES]).toEqual(['w', 'e2', 'passage', 's', 'q', 'img'])
  })

  it('vite.config.ts 的 audioBase 规则使用新白名单函数，不再使用整域正则', () => {
    const vite = readFileSync(resolve(process.cwd(), 'vite.config.ts'), 'utf8')
    expect(vite).toContain('urlPattern: createAudioRuntimeCachePattern(audioBase)')
    expect(vite).not.toContain('new RegExp(audioBase.replace')
    // 原有站内 /content/(images|audio)/ 规则与缓存容量/过期时间保持不变
    expect(vite).toContain('urlPattern: /\\/content\\/(images|audio)\\//')
    expect(vite).toContain('maxEntries: 8000')
    expect(vite).toContain('maxEntries: 20000')
  })
})

describe('SW runtime cache for content images (Phase 4B.2)', () => {
  const CONTENT_BASE = 'https://ket2-audio.supersu.ccwu.cc'
  const images = createContentImagesRuntimeCachePattern(CONTENT_BASE)
  const img = (path: string): string => `${CONTENT_BASE}${path}`

  it('匹配 /images/ 下的图片文件', () => {
    expect(images.test(img('/images/w/a.svg'))).toBe(true)
    expect(images.test(img('/images/w/b.png'))).toBe(true)
  })

  it('匹配深层路径与带 query/hash 的 URL', () => {
    expect(images.test(img('/images/w/nested/a.webp'))).toBe(true)
    expect(images.test(img('/images/w/a.svg?v=1'))).toBe(true)
    expect(images.test(img('/images/w/a.svg#preview'))).toBe(true)
  })

  it('不匹配 /images/ 目录本身、相似前缀、packs、pool 与根目录 catalog', () => {
    for (const path of [
      '/images/',
      '/images',
      '/images2/w/a.svg',
      '/images-old/w/a.svg',
      '/packs/example/pack.json',
      '/packs/ket-core/2026.12.22.6/pack.json',
      '/pool/example.json.gz',
      '/pool/2026.12.22.6.json',
      '/pack-catalog.json',
      '/reading-catalog.json',
      '/speaking-catalog.json',
      '/media-index.json',
      '/image-choice-words.json',
    ]) {
      expect(images.test(img(path)), path).toBe(false)
    }
  })

  it('不匹配其它 origin 的 /images/ 同名路径', () => {
    for (const url of [
      'https://other.example/images/w/a.svg',
      'http://ket2-audio.supersu.ccwu.cc/images/w/a.svg',
      'https://ket2-audio.supersu.ccwu.cc.evil.example/images/w/a.svg',
      'https://ket2-audio.supersu.ccwu.cc:8443/images/w/a.svg',
      'https://evil.example/?u=https://ket2-audio.supersu.ccwu.cc/images/w/a.svg',
    ]) {
      expect(images.test(url), url).toBe(false)
    }
  })

  it('内容 base 带子路径时按 origin + pathname 边界匹配', () => {
    const sub = createContentImagesRuntimeCachePattern('https://cdn.example.com/app/content')
    expect(sub.test('https://cdn.example.com/app/content/images/w/a.svg')).toBe(true)
    expect(sub.test('https://cdn.example.com/app/content2/images/w/a.svg')).toBe(false)
    expect(sub.test('https://cdn.example.com/images/w/a.svg')).toBe(false)
    expect(sub.test('https://cdn.example.com/app/content/images2/w/a.svg')).toBe(false)
  })

  it('规则独立使用 8000 条、30 天、CacheFirst、content-media-v1', () => {
    const rule = createContentImagesRuntimeCachingRule(CONTENT_BASE)
    expect(rule.handler).toBe('CacheFirst')
    expect(rule.options.cacheName).toBe('content-media-v1')
    expect(rule.options.expiration).toEqual({ maxEntries: 8000, maxAgeSeconds: 60 * 60 * 24 * 30 })
    expect(rule.options.cacheableResponse).toEqual({ statuses: [0, 200] })
    expect(rule.urlPattern.test(img('/images/w/a.svg'))).toBe(true)
    expect(rule.urlPattern.test(img('/packs/example/pack.json'))).toBe(false)
    expect(rule.urlPattern.test(img('/pool/example.json.gz'))).toBe(false)
  })

  it('图片规则不会与音频规则交叉匹配，六个音频白名单路径仍然匹配', () => {
    const audio = createAudioRuntimeCachePattern(CONTENT_BASE)
    expect(audio.test(img('/images/w/a.svg'))).toBe(false)
    expect(images.test(img('/w/a.mp3'))).toBe(false)
    for (const path of [
      '/w/a.mp3',
      '/e2/a_0.mp3',
      '/passage/example/0.mp3',
      '/s/p1-01.mp3',
      '/q/a2mt-p1-001.mp3',
      '/img/a_m.webp',
    ]) {
      expect(audio.test(img(path)), path).toBe(true)
    }
  })

  it('内容域与音频域不同时不会互相套用', () => {
    const contentOnly = createContentImagesRuntimeCachePattern('https://content.example.com')
    expect(contentOnly.test('https://content.example.com/images/w/a.svg')).toBe(true)
    expect(contentOnly.test('https://audio.example.com/images/w/a.svg')).toBe(false)
    expect(contentOnly.test('https://content.example.com/w/a.mp3')).toBe(false)

    const audio = createAudioRuntimeCachePattern('https://audio.example.com')
    expect(audio.test('https://audio.example.com/w/a.mp3')).toBe(true)
    expect(audio.test('https://content.example.com/images/w/a.svg')).toBe(false)
  })

  it('VITE_CONTENT_BASE 规范化：只接受绝对 http(s)、去尾斜杠；相对/非法/query/hash 返回 null', () => {
    expect(normalizeContentBaseForRuntimeCache(undefined)).toBeNull()
    expect(normalizeContentBaseForRuntimeCache('')).toBeNull()
    expect(normalizeContentBaseForRuntimeCache('   ')).toBeNull()
    expect(normalizeContentBaseForRuntimeCache('/content')).toBeNull()
    expect(normalizeContentBaseForRuntimeCache('https://ket2-audio.supersu.ccwu.cc/')).toBe(
      'https://ket2-audio.supersu.ccwu.cc',
    )
    expect(normalizeContentBaseForRuntimeCache('https://ket2-audio.supersu.ccwu.cc/app/content/')).toBe(
      'https://ket2-audio.supersu.ccwu.cc/app/content',
    )
    expect(normalizeContentBaseForRuntimeCache('https://ket2-audio.supersu.ccwu.cc/app/content?x=1')).toBeNull()
    expect(normalizeContentBaseForRuntimeCache('https://ket2-audio.supersu.ccwu.cc/app/content#x')).toBeNull()
    expect(normalizeContentBaseForRuntimeCache('ftp://ket2-audio.supersu.ccwu.cc/content')).toBeNull()
  })

  it('vite.config.ts 使用基于 VITE_CONTENT_BASE 的独立规则，没有把 images 塞进音频白名单', () => {
    const vite = readFileSync(resolve(process.cwd(), 'vite.config.ts'), 'utf8')
    expect(vite).toContain('normalizeContentBaseForRuntimeCache(env.VITE_CONTENT_BASE)')
    expect(vite).toContain('createContentImagesRuntimeCachingRule(contentBase)')
    expect([...AUDIO_RUNTIME_CACHE_PATH_PREFIXES]).toEqual(['w', 'e2', 'passage', 's', 'q', 'img'])
  })
})
