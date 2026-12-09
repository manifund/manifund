// P36: a sanctioned location in the project or agreement warns the approving admin.
import { describe, expect, test } from 'bun:test'
import { checkSanctionedLocations, sanctionsWarning } from '@/utils/sanctions'

describe('P36 sanctioned locations', () => {
  test('names each sanctioned country it finds, in the project or the agreement', () => {
    expect(
      checkSanctionedLocations('Nigeria, United States of America, Hungary, Russia').sanctioned
    ).toEqual(['Russia'])
    expect(checkSanctionedLocations('Armenia, Oman', 'Iran').sanctioned).toEqual(['Iran'])
    expect(checkSanctionedLocations('Sudan (current location), Rwanda').sanctioned).toEqual([
      'Sudan',
    ])
    expect(checkSanctionedLocations('Burma').sanctioned).toEqual(['Myanmar'])
  })

  test('ignores countries that only look similar', () => {
    for (const text of [
      'South Sudan',
      'Belgium',
      'Incubator in Austria',
      'Tirana, Albania',
      'Prussia history',
    ]) {
      expect(sanctionsWarning(checkSanctionedLocations(text))).toBeNull()
    }
  })

  test('Ukraine warns softly unless a sanctioned region is named', () => {
    const kyiv = checkSanctionedLocations('Ukraine, Kyiv')
    expect(kyiv).toEqual({ sanctioned: [], checkUkraineRegion: true })
    expect(sanctionsWarning(kyiv)).toContain('Crimea')
    expect(checkSanctionedLocations('Donetsk, Ukraine')).toEqual({
      sanctioned: ['Ukraine: Crimea, Donetsk or Luhansk'],
      checkUkraineRegion: false,
    })
  })

  test('no location, no warning', () => {
    expect(sanctionsWarning(checkSanctionedLocations(null, undefined, ''))).toBeNull()
  })
})
