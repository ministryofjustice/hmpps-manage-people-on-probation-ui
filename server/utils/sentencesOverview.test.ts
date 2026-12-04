import { Sentence } from '../data/model/overview'
import { Sentence as SentenceDetails } from '../data/model/sentenceDetails'
import { getSentencesOverviewRows } from './sentencesOverview'
import { LICENCE_GPS_TAGGING_CODE, REQUIREMENT_GPS_TAGGING_CODE } from '../middleware/checkLocationMonitoring'
import { existsInEMDI } from '../middleware/existsInEMDI'

jest.mock('../middleware/existsInEMDI')

const crn = 'X123123'
const token = 'TEST_TOKEN'

const existsInEMDISpy = existsInEMDI as jest.MockedFunction<typeof existsInEMDI>

describe('Sentences overview', () => {
  describe('sentencesOverviewRows', () => {
    let sentencesOverviews: Sentence[]
    let sentencesDetails: SentenceDetails[]

    beforeEach(() => {
      jest.resetAllMocks()
      jest.useFakeTimers().setSystemTime(new Date('2026-12-03T12:00:00.000Z'))

      existsInEMDISpy.mockResolvedValue({
        uri: `https://emdi/${crn}`,
      })

      sentencesOverviews = [
        {
          additionalOffences: [
            { code: 'A1', description: 'Additional offence 1' },
            { code: 'A2', description: 'Additional offence 2' },
          ],
          eventNumber: '4',
          mainOffence: { code: 'A69', description: 'Fraud' },
          order: { description: 'CJA - Deferred Sentence', startDate: '2026-11-30', endDate: '2027-01-30', length: 2 },
        },
        {
          additionalOffences: [],
          eventNumber: '5',
          mainOffence: { code: 'B73', description: 'Attempted murder' },
          order: { description: 'Custody > 12 Months', startDate: '2026-09-20', endDate: '2028-11-30', length: 26 },
        },
      ]

      sentencesDetails = [
        {
          id: 1,
          eventNumber: '4',
          order: undefined,
          nsis: [],
          licenceConditions: [],
          requirements: [
            { id: 1, description: 'Some requirement', code: 'G67' },
            { id: 2, description: 'Another requirement', code: '123' },
          ],
        },
        {
          id: 2,
          eventNumber: '12',
          order: undefined,
          nsis: [],
          licenceConditions: [],
          requirements: [],
        },
      ]
    })

    it('returns sentences overview rows with requirements from sentences', async () => {
      expect(await getSentencesOverviewRows(sentencesOverviews, sentencesDetails, crn, token)).toEqual([
        {
          eventNumber: '4',
          order: 'CJA - Deferred Sentence',
          startDate: '2026-11-30',
          endDate: '2027-01-30',
          length: 2,
          elapsed: '3 days',
          mainOffence: 'Fraud',
          additionalOffencesCount: 2,
          requirements: [{ text: 'Some requirement' }, { text: 'Another requirement' }],
          licenceConditions: [],
        },
        {
          eventNumber: '5',
          order: 'Custody > 12 Months',
          startDate: '2026-09-20',
          endDate: '2028-11-30',
          length: 26,
          elapsed: '2 months',
          mainOffence: 'Attempted murder',
          additionalOffencesCount: 0,
          requirements: [],
          licenceConditions: [],
        },
      ])
    })

    describe('when some of the requirements have a GPS tagging code', () => {
      beforeEach(() => {
        sentencesDetails[0].requirements.push({
          id: 3,
          description: 'GPS-related requirement',
          code: REQUIREMENT_GPS_TAGGING_CODE,
        })
      })

      it('checks if the person exists in EMDI', async () => {
        await getSentencesOverviewRows(sentencesOverviews, sentencesDetails, crn, token)

        expect(existsInEMDISpy).toHaveBeenCalledWith(crn, token)
      })

      it('returns GPS tagging requirements with a link', async () => {
        const result = await getSentencesOverviewRows(sentencesOverviews, sentencesDetails, crn, token)

        expect(result[0]).toEqual(
          expect.objectContaining({
            requirements: [
              { text: 'Some requirement' },
              { text: 'Another requirement' },
              { text: 'Location Monitoring', emdiUrl: `https://emdi/${crn}` },
            ],
          }),
        )
      })

      it('does not return GPS tagging requirements with a link if the person does not exist in EMDI', async () => {
        existsInEMDISpy.mockResolvedValue({ uri: undefined })

        const result = await getSentencesOverviewRows(sentencesOverviews, sentencesDetails, crn, token)

        expect(result[0]).toEqual(
          expect.objectContaining({
            requirements: [
              { text: 'Some requirement' },
              { text: 'Another requirement' },
              { text: 'Location Monitoring' },
            ],
          }),
        )
      })
    })

    describe('when some of the licence conditions have a GPS tagging code', () => {
      beforeEach(() => {
        sentencesDetails[0].licenceConditions.push({
          id: 4,
          mainDescription: 'GPS-related licence condition',
          code: LICENCE_GPS_TAGGING_CODE,
        })
      })

      it('checks if the person exists in EMDI', async () => {
        await getSentencesOverviewRows(sentencesOverviews, sentencesDetails, crn, token)

        expect(existsInEMDISpy).toHaveBeenCalledWith(crn, token)
      })

      it('returns GPS tagging licence conditions with a link', async () => {
        const result = await getSentencesOverviewRows(sentencesOverviews, sentencesDetails, crn, token)

        expect(result[0]).toEqual(
          expect.objectContaining({
            licenceConditions: [{ text: 'Location Monitoring', emdiUrl: `https://emdi/${crn}` }],
          }),
        )
      })
    })

    describe('when none of the requirements or licence conditions have a GPS tagging code', () => {
      it('does not check if the person exists in EMDI', async () => {
        await getSentencesOverviewRows(sentencesOverviews, sentencesDetails, crn, token)

        expect(existsInEMDISpy).not.toHaveBeenCalled()
      })
    })

    it('adds the RAR description to the requirements', async () => {
      sentencesOverviews[0].rarDescription = '8 of 202 RAR days completed'
      const result = await getSentencesOverviewRows(sentencesOverviews, sentencesDetails, crn, token)

      expect(result[0].requirements).toEqual(
        expect.arrayContaining([{ text: 'Rehabilitation Activity Requirement (RAR): 8 of 202 RAR days completed' }]),
      )
    })
  })
})
