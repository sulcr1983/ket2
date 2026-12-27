import {
  CONTENT_BASE,
  contentUrl,
  createContentUrl,
  normalizeContentBase,
  resolveContentUrl,
} from '@/platform/content-base'
import { describe, expect, it } from 'vitest'

const R2 = 'https://ket2-audio.supersu.ccwu.cc'

describe('normalizeContentBase', () => {
  it('未配置 / 空值回退默认 /content', () => {
    expect(normalizeContentBase(undefined)).toBe('/content')
    expect(normalizeContentBase('')).toBe('/content')
    expect(normalizeContentBase('   ')).toBe('/content')
  })

  it('接受路径型与绝对 URL 型内容根并去掉尾部斜杠', () => {
    expect(normalizeContentBase('/content')).toBe('/content')
    expect(normalizeContentBase(' /content/ ')).toBe('/content')
    expect(normalizeContentBase('/c')).toBe('/c')
    expect(normalizeContentBase(R2)).toBe(R2)
    expect(normalizeContentBase(`${R2}/`)).toBe(R2)
    expect(normalizeContentBase(`${R2}/content/`)).toBe(`${R2}/content`)
  })

  it('非法配置回退 /content', () => {
    expect(normalizeContentBase('//evil.example')).toBe('/content')
    expect(normalizeContentBase('ftp://example.com')).toBe('/content')
    expect(normalizeContentBase('not-a-url')).toBe('/content')
    expect(normalizeContentBase('/')).toBe('/content')
    expect(normalizeContentBase(`${R2}?v=1`)).toBe('/content')
    expect(normalizeContentBase('/content?x=1')).toBe('/content')
    expect(normalizeContentBase('https://exa mple.com')).toBe('/content')
  })
})

describe('默认环境（未配置 VITE_CONTENT_BASE）：输出与改造前逐字一致', () => {
  it('模块级 CONTENT_BASE 为 /content，contentUrl 保持原字符串', () => {
    expect(CONTENT_BASE).toBe('/content')
    expect(contentUrl('/content/pack-catalog.json')).toBe('/content/pack-catalog.json')
    expect(contentUrl('/content/pool/2026.12.22.6.manifest.json')).toBe(
      '/content/pool/2026.12.22.6.manifest.json',
    )
    expect(contentUrl('/content/image-choice-words.json')).toBe('/content/image-choice-words.json')
    expect(contentUrl('/content/images/w/apple.png')).toBe('/content/images/w/apple.png')
    expect(contentUrl('pack-catalog.json')).toBe('/content/pack-catalog.json')
    expect(contentUrl('packs/ket-core/2026.12.22.6/manifest.json')).toBe(
      '/content/packs/ket-core/2026.12.22.6/manifest.json',
    )
  })

  it('绝对 URL 原样返回（media-index 已指向 R2 的地址不会被拼接）', () => {
    expect(contentUrl(`${R2}/img/a_m.webp`)).toBe(`${R2}/img/a_m.webp`)
    expect(contentUrl(`${R2}/w/a.mp3`)).toBe(`${R2}/w/a.mp3`)
    expect(contentUrl('https://example.com/x/y')).toBe('https://example.com/x/y')
    expect(contentUrl('//cdn.example/x')).toBe('//cdn.example/x')
  })

  it('保留 query 与 hash，幂等且不产生双斜杠', () => {
    expect(contentUrl('/content/pack-catalog.json?v=1#top')).toBe('/content/pack-catalog.json?v=1#top')
    expect(contentUrl('/content/pack-catalog.json')).toBe(contentUrl(contentUrl('/content/pack-catalog.json')))
    expect(contentUrl('/content//packs//ket-core//manifest.json')).toBe(
      '/content/packs/ket-core/manifest.json',
    )
    expect(contentUrl('')).toBe('')
  })
})

describe('自定义 R2 内容根（createContentUrl）', () => {
  const url = createContentUrl(R2)

  it('旧 /content/... 路径映射到 R2 根', () => {
    expect(url('/content/pack-catalog.json')).toBe(`${R2}/pack-catalog.json`)
    expect(url('/content/media-index.json')).toBe(`${R2}/media-index.json`)
    expect(url('/content/pool/2026.12.22.6.manifest.json')).toBe(`${R2}/pool/2026.12.22.6.manifest.json`)
    expect(url('/content/packs/ket-core/2026.12.22.6/manifest.json')).toBe(
      `${R2}/packs/ket-core/2026.12.22.6/manifest.json`,
    )
    expect(url('/content/images/w/apple.png')).toBe(`${R2}/images/w/apple.png`)
  })

  it('相对路径拼到 R2 根，保留 query/hash', () => {
    expect(url('pack-catalog.json')).toBe(`${R2}/pack-catalog.json`)
    expect(url('packs/ket-core/2026.12.22.6/pack.json')).toBe(`${R2}/packs/ket-core/2026.12.22.6/pack.json`)
    expect(url('/content/pack-catalog.json?x=1#h')).toBe(`${R2}/pack-catalog.json?x=1#h`)
    expect(url('packs/x/pack.json?v=2')).toBe(`${R2}/packs/x/pack.json?v=2`)
  })

  it('绝对 URL / 协议相对 URL 原样返回', () => {
    expect(url(`${R2}/img/a_m.webp`)).toBe(`${R2}/img/a_m.webp`)
    expect(url('https://other.example/a.webp')).toBe('https://other.example/a.webp')
    expect(url('//cdn.example/a.webp')).toBe('//cdn.example/a.webp')
  })

  it('幂等：重复调用不重复拼接', () => {
    const once = url('/content/pack-catalog.json')
    expect(url(once)).toBe(once)
    expect(url(url('/content/pool/x.manifest.json'))).toBe(`${R2}/pool/x.manifest.json`)
  })

  it('尾部斜杠与重复斜杠处理', () => {
    expect(createContentUrl(`${R2}/`)('/content/pack-catalog.json')).toBe(`${R2}/pack-catalog.json`)
    expect(url('/content//packs//x//manifest.json')).toBe(`${R2}/packs/x/manifest.json`)
    expect(url('/content/packs/x/')).toBe(`${R2}/packs/x/`)
  })

  it('内容根带子路径时同样映射', () => {
    const sub = createContentUrl(`${R2}/content`)
    expect(sub('/content/pool/a.manifest.json')).toBe(`${R2}/content/pool/a.manifest.json`)
    expect(sub('pool/a.manifest.json')).toBe(`${R2}/content/pool/a.manifest.json`)
    expect(sub(`${R2}/content/pool/a.manifest.json`)).toBe(`${R2}/content/pool/a.manifest.json`)
  })

  it('自定义路径型内容根幂等', () => {
    const c = createContentUrl('/c')
    expect(c('/content/pack-catalog.json')).toBe('/c/pack-catalog.json')
    expect(c('/c/pack-catalog.json')).toBe('/c/pack-catalog.json')
  })
})

describe('resolveContentUrl', () => {
  it('普通相对路径与以 / 开头的相对路径拼到 base 后', () => {
    expect(resolveContentUrl('/content/packs/ket-reading-2026/2026.12.24.1', 'media/img_chess.png')).toBe(
      '/content/packs/ket-reading-2026/2026.12.24.1/media/img_chess.png',
    )
    expect(resolveContentUrl('/content/packs/ket-speaking-2026/2026.12.24.2/', '/img/p2-01.jpg')).toBe(
      '/content/packs/ket-speaking-2026/2026.12.24.2/img/p2-01.jpg',
    )
    expect(resolveContentUrl('/content/packs/x/1', 'manifest.json?v=1#a')).toBe(
      '/content/packs/x/1/manifest.json?v=1#a',
    )
  })

  it('baseUrl 是旧 /content 路径或 R2 绝对地址都能解析', () => {
    const v = contentUrl // 默认环境；R2 前缀由 createContentUrl 测过
    expect(v('/content/packs/x')).toBe('/content/packs/x')
    expect(resolveContentUrl(`${R2}/packs/x/1`, 'media/a.png')).toBe(`${R2}/packs/x/1/media/a.png`)
    expect(resolveContentUrl(`${R2}/packs/x/1/`, '/media/a.png')).toBe(`${R2}/packs/x/1/media/a.png`)
  })

  it('relativePath 本身是绝对 URL 时原样返回，不拼到 baseUrl 后', () => {
    expect(resolveContentUrl('/content/packs/x/1', 'https://cdn.example/a.png')).toBe(
      'https://cdn.example/a.png',
    )
    expect(resolveContentUrl(`${R2}/packs/x/1`, `${R2}/img/a.webp`)).toBe(`${R2}/img/a.webp`)
    expect(resolveContentUrl('/content/packs/x/1', '//cdn.example/a.png')).toBe('//cdn.example/a.png')
  })

  it('relativePath 以 /content/ 开头视为内容根路径（默认内容根=/content）', () => {
    expect(resolveContentUrl('/content/packs/x/1', '/content/pool/2026.12.22.6.manifest.json')).toBe(
      '/content/pool/2026.12.22.6.manifest.json',
    )
    expect(resolveContentUrl(`${R2}/packs/x/1`, '/content/pool/2026.12.22.6.manifest.json')).toBe(
      '/content/pool/2026.12.22.6.manifest.json',
    )
  })

  it('空 relativePath 返回归一化后的 baseUrl；不会产生双斜杠', () => {
    expect(resolveContentUrl('/content/packs/x/1/', '')).toBe('/content/packs/x/1')
    expect(resolveContentUrl('/content/packs/x/1', '?v=1')).toBe('/content/packs/x/1?v=1')
    expect(resolveContentUrl(`${R2}/packs/x/1`, 'media//a.png')).toBe(`${R2}/packs/x/1/media/a.png`)
  })
})
