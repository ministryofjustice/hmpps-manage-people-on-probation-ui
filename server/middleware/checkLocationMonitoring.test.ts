import {
  checkLocationMonitoring,
  checkLocationMonitoringByEventNumber,
  hasLocationMonitoring,
  checkLocationMonitoringCode,
  LICENCE_GPS_TAGGING_CODE_EM01,
  REQUIREMENT_GPS_TAGGING_SUBCODE_EM3,
  LICENCE_GPS_TAGGING_SUBCODE_SA57,
  REQUIREMENT_GPS_TAGGING_CODE_RM59,
} from './checkLocationMonitoring'
import { LicenceCondition, Requirement, Sentence } from '../data/model/sentenceDetails'

describe('checkLocationMonitoring', () => {
  it('should return true for hasLicenceConditionsLMData when a licence condition has valid LM code', () => {
    const licenceConditions = [
      {
        id: 1,
        mainDescription: 'This is a Location Monitoring condition',
        code: LICENCE_GPS_TAGGING_CODE_EM01,
        subcode: 'SA57',
      },
    ] as LicenceCondition[]
    const requirements = [] as Requirement[]

    const result = checkLocationMonitoring(licenceConditions, requirements)

    expect(result.hasLicenceConditionsLMData).toBe(true)
    expect(result.hasRequirementsLMData).toBe(false)
  })

  it('should return true for hasRequirementsLMData when a requirement has valid LM code', () => {
    const licenceConditions = [] as LicenceCondition[]
    const requirements = [
      {
        id: 1,
        description: 'Requirement with Location Monitoring',
        code: REQUIREMENT_GPS_TAGGING_CODE_RM59,
        subcode: REQUIREMENT_GPS_TAGGING_SUBCODE_EM3,
      },
    ] as Requirement[]

    const result = checkLocationMonitoring(licenceConditions, requirements)

    expect(result.hasLicenceConditionsLMData).toBe(false)
    expect(result.hasRequirementsLMData).toBe(true)
  })

  it('should return true for both when both contain valid LM codes', () => {
    const licenceConditions = [
      {
        id: 1,
        mainDescription: 'Location Monitoring',
        code: LICENCE_GPS_TAGGING_CODE_EM01,
        subcode: LICENCE_GPS_TAGGING_SUBCODE_SA57,
      },
    ] as LicenceCondition[]
    const requirements = [
      {
        id: 1,
        description: 'Location Monitoring',
        code: REQUIREMENT_GPS_TAGGING_CODE_RM59,
        subcode: REQUIREMENT_GPS_TAGGING_SUBCODE_EM3,
      },
    ] as Requirement[]

    const result = checkLocationMonitoring(licenceConditions, requirements)

    expect(result.hasLicenceConditionsLMData).toBe(true)
    expect(result.hasRequirementsLMData).toBe(true)
  })

  it('should return false for both when neither contains valid LM codes', () => {
    const licenceConditions = [{ id: 1, mainDescription: 'Standard condition', code: 'EM0X' }] as LicenceCondition[]
    const requirements = [{ id: 1, description: 'Standard requirement', code: 'RMXX' }] as Requirement[]

    const result = checkLocationMonitoring(licenceConditions, requirements)

    expect(result.hasLicenceConditionsLMData).toBe(false)
    expect(result.hasRequirementsLMData).toBe(false)
  })

  it('should handle null or undefined inputs', () => {
    const result = checkLocationMonitoring(null, undefined)

    expect(result.hasLicenceConditionsLMData).toBe(false)
    expect(result.hasRequirementsLMData).toBe(false)
  })

  it('should handle items with undefined descriptions', () => {
    const licenceConditions = [{ id: 1 } as LicenceCondition]
    const requirements = [{ id: 1 } as Requirement]

    const result = checkLocationMonitoring(licenceConditions, requirements)

    expect(result.hasLicenceConditionsLMData).toBe(false)
    expect(result.hasRequirementsLMData).toBe(false)
  })

  it('should handle empty arrays', () => {
    const result = checkLocationMonitoring([], [])

    expect(result.hasLicenceConditionsLMData).toBe(false)
    expect(result.hasRequirementsLMData).toBe(false)
  })
})

describe('checkLocationMonitoringCode', () => {
  it('should return true when code contains "EM01" or "RM59', () => {
    expect(checkLocationMonitoringCode(LICENCE_GPS_TAGGING_CODE_EM01, LICENCE_GPS_TAGGING_SUBCODE_SA57)).toBe(true)
    expect(checkLocationMonitoringCode(REQUIREMENT_GPS_TAGGING_CODE_RM59, REQUIREMENT_GPS_TAGGING_SUBCODE_EM3)).toBe(
      true,
    )
  })

  it('should return false when code does not contain "EM01"', () => {
    expect(checkLocationMonitoringCode('RMXX')).toBe(false)
  })

  it('should handle null or undefined input', () => {
    expect(checkLocationMonitoringCode(null)).toBe(false)
    expect(checkLocationMonitoringCode(undefined)).toBe(false)
  })

  it('should handle empty string', () => {
    expect(checkLocationMonitoringCode('')).toBe(false)
  })
})

describe('checkLocationMonitoringByEventNumber', () => {
  const sentences = [
    {
      eventNumber: '1',
      licenceConditions: [
        {
          mainDescription: 'Location Monitoring - GPS',
          code: LICENCE_GPS_TAGGING_CODE_EM01,
          subcode: LICENCE_GPS_TAGGING_SUBCODE_SA57,
        },
      ],
      requirements: [],
    },
    {
      eventNumber: '2',
      licenceConditions: [],
      requirements: [
        {
          description: 'Location Monitoring - Curfew',
          code: REQUIREMENT_GPS_TAGGING_CODE_RM59,
          subcode: REQUIREMENT_GPS_TAGGING_SUBCODE_EM3,
        },
      ],
    },
    {
      eventNumber: '3',
      licenceConditions: [{ mainDescription: 'Regular condition' }],
      requirements: [{ description: 'Regular requirement', code: REQUIREMENT_GPS_TAGGING_SUBCODE_EM3 }],
    },
  ] as unknown as Sentence[]

  it.each([
    {
      eventNumber: '1',
      hasLicenceConditionsLMData: true,
      hasRequirementsLMData: false,
      description: 'licence conditions when event matches and has LM data',
    },
    {
      eventNumber: '2',
      hasLicenceConditionsLMData: false,
      hasRequirementsLMData: true,
      description: 'requirements when event matches and has LM data',
    },
    {
      eventNumber: '3',
      hasLicenceConditionsLMData: false,
      hasRequirementsLMData: false,
      description: 'event matches but has no LM data',
    },
    {
      eventNumber: '4',
      hasLicenceConditionsLMData: false,
      hasRequirementsLMData: false,
      description: 'event number does not match',
    },
  ])(
    'should return correct LM data flags for $description',
    ({ eventNumber, hasLicenceConditionsLMData, hasRequirementsLMData }) => {
      const result = checkLocationMonitoringByEventNumber(eventNumber, sentences)

      expect(result.hasLicenceConditionsLMData).toBe(hasLicenceConditionsLMData)
      expect(result.hasRequirementsLMData).toBe(hasRequirementsLMData)
    },
  )
})

describe('hasLocationMonitoring', () => {
  it('should return true if licence conditions have location monitoring code', () => {
    const licenceConditions = [
      {
        mainDescription: 'Location Monitoring',
        code: LICENCE_GPS_TAGGING_CODE_EM01,
        subcode: LICENCE_GPS_TAGGING_SUBCODE_SA57,
      },
    ] as any
    const result = hasLocationMonitoring(licenceConditions, [])
    expect(result).toBe(true)
  })

  it('should return true if requirements have location monitoring code', () => {
    const requirements = [
      {
        description: 'Location Monitoring',
        code: REQUIREMENT_GPS_TAGGING_CODE_RM59,
        subcode: REQUIREMENT_GPS_TAGGING_SUBCODE_EM3,
      },
    ] as any
    const result = hasLocationMonitoring([], requirements)
    expect(result).toBe(true)
  })

  it('should return true if both have location monitoring code', () => {
    const licenceConditions = [
      {
        mainDescription: 'Location Monitoring',
        code: LICENCE_GPS_TAGGING_CODE_EM01,
        subcode: LICENCE_GPS_TAGGING_SUBCODE_SA57,
      },
    ] as any
    const requirements = [
      {
        description: 'Location Monitoring',
        code: REQUIREMENT_GPS_TAGGING_CODE_RM59,
        subcode: REQUIREMENT_GPS_TAGGING_SUBCODE_EM3,
      },
    ] as any
    const result = hasLocationMonitoring(licenceConditions, requirements)
    expect(result).toBe(true)
  })

  it('should return false if neither have location monitoring code', () => {
    const licenceConditions = [{ mainDescription: 'Regular', code: 'TEMP' }] as any
    const requirements = [{ description: 'Regular', code: 'TEMP' }] as any
    const result = hasLocationMonitoring(licenceConditions, requirements)
    expect(result).toBe(false)
  })

  it('should handle null or undefined inputs', () => {
    expect(hasLocationMonitoring(null, undefined)).toBe(false)
  })
})
