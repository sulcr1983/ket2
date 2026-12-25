/**
 * 听音选图（imageChoice）选项构建（纯函数，可测试）。
 *
 * 规则（D-278 / D-282）：
 * - 正确答案 + 最多 3 个干扰项；
 * - 干扰项按不同 `image` 去重，避免同图重复；
 * - 按 seed 稳定旋转取样、答案按 seed 稳定插入，保证同一题多次渲染顺序一致；
 * - 干扰项不足时返回可用选项（至少含答案），不编造。
 */
export interface ImageChoiceCandidate {
  eid: string
  label: string
  image: string
}

export function buildImageChoiceOptions(
  answer: ImageChoiceCandidate,
  others: readonly ImageChoiceCandidate[],
  seed: number,
): ImageChoiceCandidate[] {
  const s = Number.isFinite(seed) ? Math.abs(Math.floor(seed)) : 0
  const seenImages = new Set<string>([answer.image])
  const uniq: ImageChoiceCandidate[] = []
  for (const c of others) {
    if (!c.image || !c.eid || c.eid === answer.eid) continue
    if (seenImages.has(c.image)) continue
    seenImages.add(c.image)
    uniq.push(c)
  }
  const start = uniq.length ? s % uniq.length : 0
  const rotated = [...uniq.slice(start), ...uniq.slice(0, start)]
  const picked = rotated.slice(0, 3)
  const list = [...picked]
  list.splice(list.length ? s % (list.length + 1) : 0, 0, answer)
  return list
}
