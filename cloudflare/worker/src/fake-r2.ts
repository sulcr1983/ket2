/**
 * 测试替身：内存假 R2（含条件写语义）。仅供 Worker 单测与端到端测试使用，不进部署包。
 *
 * 条件写按 S3 语义模拟：`If-None-Match: *` 要求键不存在；`If-Match: <etag>` 要求当前 etag 匹配；
 * 条件不满足时抛出与真实绑定相同的 `(10031)` 错误。
 */
import type { R2BucketLike, R2ObjectLike } from './store'

export const PRECONDITION_MESSAGE =
  'put: At least one of the pre-conditions you specified did not hold. (10031)'

export class FakeR2 implements R2BucketLike {
  readonly objects = new Map<string, { body: string; etag: string }>()
  private counter = 0
  /** 测试钩子：在下一次 `put` 之前让别的写入者推进 etag（模拟并发提交）。 */
  onBeforePut: ((key: string) => void) | null = null

  async get(key: string): Promise<R2ObjectLike | null> {
    const item = this.objects.get(key)
    if (!item) return null
    return {
      key,
      etag: item.etag,
      size: item.body.length,
      uploaded: new Date(0),
      text: async () => item.body,
    }
  }

  async head(key: string): Promise<{ etag: string; size: number } | null> {
    const item = this.objects.get(key)
    return item ? { etag: item.etag, size: item.body.length } : null
  }

  async put(key: string, value: string, options?: { onlyIf?: Headers }): Promise<{ etag: string }> {
    this.onBeforePut?.(key)
    const current = this.objects.get(key)
    const onlyIf = options?.onlyIf
    if (onlyIf) {
      if (onlyIf.get('If-None-Match') === '*' && current) throw new Error(PRECONDITION_MESSAGE)
      const match = onlyIf.get('If-Match')
      if (match !== null && (!current || current.etag !== match.replace(/"/g, ''))) {
        throw new Error(PRECONDITION_MESSAGE)
      }
    }
    this.counter += 1
    const etag = `etag-${this.counter}`
    this.objects.set(key, { body: value, etag })
    return { etag }
  }

  async delete(keys: string | string[]): Promise<void> {
    for (const key of Array.isArray(keys) ? keys : [keys]) this.objects.delete(key)
  }

  async list(options?: { prefix?: string; cursor?: string; limit?: number }): Promise<{
    objects: Array<{ key: string }>
    truncated: boolean
    cursor?: string
  }> {
    const prefix = options?.prefix ?? ''
    const keys = [...this.objects.keys()].filter((key) => key.startsWith(prefix)).sort()
    // 用「上一页最后一个 key」当游标（与真实 R2 的不透明游标一致）：
    // 删除前几页的对象后剩余 key 会前移，数字偏移会跳读，key 游标不会。
    const found = options?.cursor ? keys.findIndex((key) => key > options.cursor!) : 0
    const start = found < 0 ? keys.length : found
    const limit = options?.limit ?? 1000
    const page = keys.slice(start, start + limit)
    const truncated = start + limit < keys.length
    return {
      objects: page.map((key) => ({ key })),
      truncated,
      ...(truncated && page.length ? { cursor: page[page.length - 1] } : {}),
    }
  }
}
