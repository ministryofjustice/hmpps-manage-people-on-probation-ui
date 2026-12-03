import { OffenderEligibility } from '../data/model/esupervision'

const TIER_BASED_MESSAGE = /\bin tiers?\b/i

export const mayBeEligibleMessage = (name: string): string => `${name} may be eligible for online check ins.`

// Used when the enableEsupEligibilityCheck flag is off so the eligibility check never blocks a journey
export const eligibilityCheckDisabled: OffenderEligibility = { outcome: 'ELIGIBLE', message: null }

export const isTierBasedEligibility = (eligibility?: OffenderEligibility | null): boolean =>
  eligibility?.outcome === 'ELIGIBLE' && TIER_BASED_MESSAGE.test(eligibility.message?.trim() ?? '')

// The API decides eligibility, including whether a tier has been assigned
export const resolveCheckinEligibility = (
  eligibility: OffenderEligibility | null,
  name: string,
): OffenderEligibility | null => {
  // A tier on its own doesn't make someone eligible, so treat it like the API's UNKNOWN: a maybe
  if (isTierBasedEligibility(eligibility)) {
    return { ...eligibility, outcome: 'UNKNOWN', message: mayBeEligibleMessage(name) }
  }
  return eligibility
}
