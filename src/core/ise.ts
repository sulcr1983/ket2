export interface IseWordScore {
  word: string
  score: number | null
  dpMessage: number | null
}

export interface IseResult {
  score: number
  accuracy: number | null
  fluency: number | null
  completeness: number | null
  standard: number | null
  words: IseWordScore[]
}

const TO100 = (value: number): number => Math.max(0, Math.min(100, Math.round(value * 20)))

function attrOf(source: string, name: string): string | null {
  const match = new RegExp(`(?:^|[\\s])${name}="([^"]*)"`).exec(source)
  return match ? match[1] : null
}

function numOf(value: string | null): number | null {
  if (value === null) return null
  const parsed = Number.parseFloat(value)
  return Number.isFinite(parsed) ? parsed : null
}

export function parseIseXml(xml: string): IseResult | null {
  const source = String(xml ?? '')
  const scoreTag = /<(read_\w+)\b([^>]*\btotal_score="[^"]*"[^>]*)>/.exec(source)
  if (!scoreTag) return null
  const attributes = scoreTag[2]
  const total = numOf(attrOf(attributes, 'total_score'))
  if (total === null) return null

  const accuracy = numOf(attrOf(attributes, 'accuracy_score'))
  const fluency = numOf(attrOf(attributes, 'fluency_score'))
  const integrity = numOf(attrOf(attributes, 'integrity_score'))
  const standard = numOf(attrOf(attributes, 'standard_score'))

  const words: IseWordScore[] = []
  const wordPattern = /<word\b([^>]*)>/g
  for (;;) {
    const match = wordPattern.exec(source)
    if (!match) break
    const wordAttributes = match[1]
    const globalIndex = numOf(attrOf(wordAttributes, 'global_index'))
    const hasScore = /(?:^|[\s])total_score="/.test(wordAttributes)
    if (globalIndex === null && !hasScore) continue
    const score = numOf(attrOf(wordAttributes, 'total_score'))
    words.push({
      word: attrOf(wordAttributes, 'content') ?? '',
      score: score === null ? null : TO100(score),
      dpMessage: numOf(attrOf(wordAttributes, 'dp_message')),
    })
  }

  return {
    score: TO100(total),
    accuracy: accuracy === null ? TO100(total) : TO100(accuracy),
    fluency: fluency === null ? null : TO100(fluency),
    completeness: integrity === null ? null : TO100(integrity),
    standard: standard === null ? null : TO100(standard),
    words,
  }
}
