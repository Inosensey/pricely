import { describe, expect, it } from 'vitest'
import { changelog, CURRENT_VERSION } from '../../changelog'
import { decideWhatsNew } from '../whatsNew'

describe('decideWhatsNew', () => {
  it('does nothing when this version was already seen', () => {
    expect(decideWhatsNew('0.2.0', '0.2.0', true)).toBe('none')
    expect(decideWhatsNew('0.2.0', '0.2.0', false)).toBe('none')
  })

  it('shows it to someone who used an older version', () => {
    expect(decideWhatsNew('0.1.0', '0.2.0', true)).toBe('show')
    expect(decideWhatsNew('0.1.0', '0.2.0', false)).toBe('show')
  })

  it('shows it to an existing user whose device has no saved version yet (the first update with this feature)', () => {
    expect(decideWhatsNew(null, '0.2.0', true)).toBe('show')
  })

  it('stays quiet for a brand new user, and just remembers the version', () => {
    expect(decideWhatsNew(null, '0.2.0', false)).toBe('silent')
  })
})

describe('changelog', () => {
  it('has the newest release first, and every item has wording', () => {
    expect(CURRENT_VERSION).toBe(changelog[0].version)
    const dates = changelog.map((entry) => entry.date)
    expect([...dates].sort().reverse()).toEqual(dates)
    for (const entry of changelog) {
      expect(entry.items.length).toBeGreaterThan(0)
      for (const item of entry.items) {
        expect(item.title.trim()).not.toBe('')
        expect(item.text.trim()).not.toBe('')
      }
    }
  })
})
