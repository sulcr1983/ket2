import { describe, expect, it } from 'vitest'
import { normalizePassageCase } from './reading-case'

describe('normalizePassageCase', () => {
  it('turns all-caps ad fragments into normal sentence case', () => {
    expect(
      normalizePassageCase(
        'AUSTRALIA for only PS1985 OUR PRICE INCLUDES Scheduled flights by Australia\'s national airline, Quantas.',
      ),
    ).toBe(
      'Australia for only PS1985 our price includes Scheduled flights by Australia\'s national airline, Quantas.',
    )
  })

  it('handles all-caps titles', () => {
    expect(normalizePassageCase('BURGLARS LOVE THE AFTERNOON Most burglaries happen then.')).toBe(
      'Burglars love the afternoon Most burglaries happen then.',
    )
    expect(normalizePassageCase("ESTHER'S STORY When Esther left school, she was sixteen.")).toBe(
      "Esther's story When Esther left school, she was sixteen.",
    )
  })

  it('keeps whitelisted abbreviations and numbers', () => {
    expect(normalizePassageCase('She goes to the USA with a DVD.')).toBe('She goes to the USA with a DVD.')
    expect(normalizePassageCase('The ICEHOTEL is in Sweden.')).toBe('The ICEHOTEL is in Sweden.')
    expect(normalizePassageCase('It costs PS1985 for the trip.')).toBe('It costs PS1985 for the trip.')
  })

  it('leaves normal text untouched', () => {
    const s = 'Amara set up a simple experiment at home.'
    expect(normalizePassageCase(s)).toBe(s)
  })
})
