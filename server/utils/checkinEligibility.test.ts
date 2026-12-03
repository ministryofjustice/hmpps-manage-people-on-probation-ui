import { isTierBasedEligibility, mayBeEligibleMessage, resolveCheckinEligibility } from './checkinEligibility'
import { OffenderEligibility } from '../data/model/esupervision'

const eligible: OffenderEligibility = { outcome: 'ELIGIBLE', message: 'They are eligible for online check ins.' }
const tierBased: OffenderEligibility = { outcome: 'ELIGIBLE', message: 'Alice Baker are in Tiers D-G.' }
const ineligible: OffenderEligibility = { outcome: 'INELIGIBLE', message: 'Alice Baker are in Tiers A-C.' }
const noTier: OffenderEligibility = {
  outcome: 'INELIGIBLE',
  message: 'Steve Jones is not eligible for online check ins because they have not yet been assigned a Tier.',
}
const mayBeEligible: OffenderEligibility = {
  outcome: 'UNKNOWN',
  message: 'Steve Jones may be eligible for online check ins.',
}

describe('utils/checkinEligibility', () => {
  describe('isTierBasedEligibility', () => {
    it.each([
      ['an eligible tier range message', tierBased, true],
      ['a single tier message', { outcome: 'ELIGIBLE', message: 'Someone is in Tier D.' } as OffenderEligibility, true],
      ['a definite eligible message', eligible, false],
      ['an ineligible tier message', ineligible, false],
      ['a null message', { outcome: 'ELIGIBLE', message: null } as OffenderEligibility, false],
      ['no eligibility', null, false],
    ])('returns %s for %s', (_, value, expected) => {
      expect(isTierBasedEligibility(value)).toBe(expected)
    })
  })

  describe('resolveCheckinEligibility', () => {
    it('returns the eligibility unchanged when the message is definite', () => {
      expect(resolveCheckinEligibility(eligible, 'Steve Jones')).toBe(eligible)
    })

    it('returns an UNKNOWN outcome unchanged', () => {
      const unknown: OffenderEligibility = { outcome: 'UNKNOWN', message: 'Joe Bloggs may be eligible.' }
      expect(resolveCheckinEligibility(unknown, 'Joe Bloggs')).toBe(unknown)
    })

    it('returns an ineligible tier message unchanged', () => {
      expect(resolveCheckinEligibility(ineligible, 'Steve Jones')).toBe(ineligible)
    })

    it("returns the API's no tier result unchanged", () => {
      expect(resolveCheckinEligibility(noTier, 'Steve Jones')).toBe(noTier)
    })

    it('softens a tier-based eligible message to may be eligible', () => {
      expect(resolveCheckinEligibility(tierBased, 'Steve Jones')).toEqual(mayBeEligible)
    })

    it('returns null when there is no eligibility', () => {
      expect(resolveCheckinEligibility(null, 'Steve Jones')).toBeNull()
    })
  })

  it('mayBeEligibleMessage includes the full name', () => {
    expect(mayBeEligibleMessage('Steve Jones')).toBe(mayBeEligible.message)
  })
})
