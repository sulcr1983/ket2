import { describe, expect, it } from 'vitest'
import { parseIseXml } from './ise'

const XML = `<?xml version="1.0" encoding="utf-8"?>
<xml>
  <read_word version="1.1" total_score="4.5" accuracy_score="4.2" fluency_score="4.7" integrity_score="4.0" standard_score="4.3" word_count="1">
    <word content="apple" total_score="4.5" global_index="0" dp_message="0" beg_pos="10" end_pos="55"/>
    <word content="sil" beg_pos="0" end_pos="10"/>
  </read_word>
</xml>`

describe('iFlytek ISE parser', () => {
  it('parses word-level scores and skips silence nodes', () => {
    expect(parseIseXml(XML)).toEqual({
      score: 90,
      accuracy: 84,
      fluency: 94,
      completeness: 80,
      standard: 86,
      words: [{ word: 'apple', score: 90, dpMessage: 0 }],
    })
  })

  it('returns null when there is no total score', () => {
    expect(parseIseXml('<xml><read_word version="1.1"></read_word></xml>')).toBeNull()
    expect(parseIseXml('')).toBeNull()
  })

  it('keeps missing sub-scores as null', () => {
    const parsed = parseIseXml(
      '<read_word version="1.1" total_score="3.9"><word content="pear" total_score="3.9" global_index="0"/></read_word>',
    )
    expect(parsed).toMatchObject({
      score: 78,
      accuracy: 78,
      fluency: null,
      completeness: null,
      standard: null,
      words: [{ word: 'pear', score: 78, dpMessage: null }],
    })
  })
})
