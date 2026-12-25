/**
 * 听音选词 / 看图选词的选项与干扰项（借鉴 word-atlas `src/store/session.ts#distractors`，D-284）。
 *
 * 规则（移植自 word-atlas，跨 React→Vue）：
 * - 排除与答案同义（中文释义切片有交集）的候选，避免出现第二个正确答案；
 * - 听音/看图题：优先「同首字母 + 词长接近」的词，更像真干扰项；
 * - 去重后取 3 个干扰项；按 seed 稳定插入答案并打乱。
 */
export interface WordChoiceCandidate {
  eid: string
  w: string
  zh: string
  cefr?: number
  pos?: string
}
export interface WordChoiceOption {
  value: string
  label: string
}

const norm = (s: string) => String(s || '').trim().toLowerCase()

/** 中文释义切成义项集合（去词性前缀、按标点切分）。 */
export function meaningSegments(zh: string): Set<string> {
  return new Set(
    String(zh || '')
      .split(/[｜|；;，,、]/)
      .map((s) => norm(s.replace(/^[a-z.]+\s*/i, '').trim()))
      .filter(Boolean),
  )
}

function hashSeed(s: string): number {
  let h = 2166136261
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  h ^= h >>> 16
  return h >>> 0
}

function shuffle<T>(arr: T[], seed: number): T[] {
  const out = [...arr]
  let s = seed || 1
  for (let i = out.length - 1; i > 0; i -= 1) {
    s = (Math.imul(s, 1103515245) + 12345) >>> 0
    const j = s % (i + 1)
    ;[out[i], out[j]] = [out[j], out[i]]
  }
  return out
}

export function buildWordChoiceOptions(
  answer: WordChoiceCandidate,
  others: readonly WordChoiceCandidate[],
  kind: 'audio' | 'picture',
  seed: number,
): WordChoiceOption[] {
  const target = norm(answer.w)
  const refSenses = meaningSegments(answer.zh)
  const scored: Array<[number, WordChoiceCandidate]> = []
  for (const w of others) {
    const word = norm(w.w)
    if (!word || w.eid === answer.eid || word === target) continue
    if ([...meaningSegments(w.zh)].some((s) => refSenses.has(s))) continue
    let score = hashSeed(w.eid + String(seed)) % 100
    if (word[0] === target[0]) score += 120
    score += Math.max(0, 60 - Math.abs(word.length - target.length) * 20)
    scored.push([score, w])
  }
  scored.sort((a, b) => b[0] - a[0])
  const seen = new Set<string>()
  const picks: string[] = []
  for (const [, w] of scored) {
    const key = norm(w.w)
    if (seen.has(key)) continue
    seen.add(key)
    picks.push(String(w.w))
    if (picks.length === 3) break
  }
  const list = shuffle([String(answer.w), ...picks], seed)
  return list.map((v) => ({ value: v, label: v }))
}
