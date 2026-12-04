import { LicenceCondition, Requirement, Sentence } from '../data/model/sentenceDetails'

export const LICENCE_GPS_TAGGING_CODE_EM01: string = 'EM01'
export const LICENCE_GPS_TAGGING_CODE_LC104: string = 'LC104'

export const LICENCE_GPS_TAGGING_SUBCODE_SA57: string = 'SA57'
export const LICENCE_GPS_TAGGING_SUBCODE_SA60: string = 'SA60'

export const LICENCE_GPS_TAGGING_CODES: Record<string, string>[] = [
  { code: LICENCE_GPS_TAGGING_CODE_EM01, subcode: LICENCE_GPS_TAGGING_SUBCODE_SA57 },
  { code: LICENCE_GPS_TAGGING_CODE_LC104, subcode: LICENCE_GPS_TAGGING_SUBCODE_SA60 },
]

export const REQUIREMENT_GPS_TAGGING_CODE_RM59: string = 'RM59'
export const REQUIREMENT_GPS_TAGGING_SUBCODE_EM3: string = 'EM3'

export const REQUIREMENT_GPS_TAGGING_CODES: Record<string, string>[] = [
  { code: REQUIREMENT_GPS_TAGGING_CODE_RM59, subcode: REQUIREMENT_GPS_TAGGING_SUBCODE_EM3 },
]

export const checkLocationMonitoring = (
  licenceConditions: LicenceCondition[] | null | undefined,
  requirements: Requirement[] | null | undefined,
): {
  hasLicenceConditionsLMData: boolean
  hasRequirementsLMData: boolean
} => {
  const hasLicenceConditionsLMData = LICENCE_GPS_TAGGING_CODES.some(target =>
    licenceConditions?.some(item => item.code === target.code && item.subcode === target.subcode),
  )
  const hasRequirementsLMData = REQUIREMENT_GPS_TAGGING_CODES.some(target =>
    requirements?.some(item => item.code === target.code && item.subcode === target.subcode),
  )
  return { hasLicenceConditionsLMData, hasRequirementsLMData }
}

export const checkLocationMonitoringByEventNumber = (
  eventNumber: string,
  sentences: Sentence[] | null | undefined,
): {
  hasLicenceConditionsLMData: boolean
  hasRequirementsLMData: boolean
} => {
  const sentenceByEventNumber = sentences?.find(f => f.eventNumber === eventNumber)
  return checkLocationMonitoring(sentenceByEventNumber?.licenceConditions, sentenceByEventNumber?.requirements)
}

export const hasLocationMonitoring = (
  licenceConditions: LicenceCondition[] | null | undefined,
  requirements: Requirement[] | null | undefined,
): boolean => {
  const { hasLicenceConditionsLMData, hasRequirementsLMData } = checkLocationMonitoring(licenceConditions, requirements)
  return hasLicenceConditionsLMData || hasRequirementsLMData
}

export const checkLocationMonitoringCode = (code: string, subcode?: string): boolean => {
  const licenceLMCodeCheck = LICENCE_GPS_TAGGING_CODES.some(
    target => target.code === code && target.subcode === subcode,
  )
  const requirementLMCodeCheck = REQUIREMENT_GPS_TAGGING_CODES.some(
    target => target.code === code && target.subcode === subcode,
  )
  return licenceLMCodeCheck || requirementLMCodeCheck
}
