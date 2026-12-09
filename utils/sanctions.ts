// P36: before approving a grant, an admin is warned when the creator's answer to "In what countries are you and
// anyone else working on this located?" (projects.location_description) or the agreement's recipient country names a
// sanctioned country. Both are free text, so this matches names, a few cities and common spellings, and only warns.
const SANCTIONED: { country: string; pattern: RegExp }[] = [
  { country: 'Belarus', pattern: /\bbelarus|\bminsk\b/i },
  { country: 'Cuba', pattern: /\bcuba\b|\bhavana\b/i },
  { country: 'Iran', pattern: /\biran\b|\biranian|\btehran\b/i },
  { country: 'North Korea', pattern: /north\s+korea|\bdprk\b|\bpyongyang\b/i },
  { country: 'Myanmar', pattern: /\bmyanmar\b|\bburma\b|\byangon\b/i },
  { country: 'Russia', pattern: /\brussia|\bmoscow\b|\bst\.?\s*petersburg\b/i },
  // South Sudan isn't on the list
  { country: 'Sudan', pattern: /(?<!south\s{0,3})\bsudan|\bkhartoum\b/i },
  { country: 'Syria', pattern: /\bsyria|\bdamascus\b/i },
  { country: 'Venezuela', pattern: /\bvenezuela|\bcaracas\b/i },
  { country: 'Yemen', pattern: /\byemen/i },
]
const UKRAINE = /\bukrain|\bkyiv\b|\bkiev\b|\bkharkiv\b|\bodesa\b|\bodessa\b|\blviv\b|\bdnipro\b/i
const UKRAINE_SANCTIONED_REGIONS =
  /\bcrimea|\bkrym\b|\bsevastopol|\bdonetsk|\bdonbas|\bluhansk|\blugansk/i

export type SanctionsCheck = {
  // countries (or "Ukraine: Crimea, Donetsk or Luhansk") the text names
  sanctioned: string[]
  // names Ukraine without a sanctioned region: ask where in Ukraine
  checkUkraineRegion: boolean
}

export function checkSanctionedLocations(...texts: (string | null | undefined)[]): SanctionsCheck {
  const text = texts.filter(Boolean).join('\n')
  const sanctioned = SANCTIONED.filter(({ pattern }) => pattern.test(text)).map(
    ({ country }) => country
  )
  const sanctionedRegion = UKRAINE_SANCTIONED_REGIONS.test(text)
  if (sanctionedRegion) sanctioned.push('Ukraine: Crimea, Donetsk or Luhansk')
  return { sanctioned, checkUkraineRegion: !sanctionedRegion && UKRAINE.test(text) }
}

export function sanctionsWarning(check: SanctionsCheck) {
  if (check.sanctioned.length > 0) {
    return `Location names a sanctioned country: ${check.sanctioned.join(', ')}. Check before approving.`
  }
  if (check.checkUkraineRegion) {
    return 'Location names Ukraine. Check they aren’t in Crimea, Donetsk or Luhansk before approving.'
  }
  return null
}
