import { describe, expect, it } from 'vitest'
import { isSheetDismissKey } from '@/ui/composables/useSheet'

describe('isSheetDismissKey', () => {
  it('dismisses on Escape', () => {
    expect(isSheetDismissKey('Escape')).toBe(true)
  })

  it('does not dismiss on other keys', () => {
    for (const key of ['Enter', 'Tab', ' ', 'Esc', 'escape', 'Backspace']) {
      expect(isSheetDismissKey(key)).toBe(false)
    }
  })
})
