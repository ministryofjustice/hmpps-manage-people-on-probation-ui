import { Sentence } from '../data/model/overview'
import { Sentence as SentenceDetails } from '../data/model/sentenceDetails'
import { getSentencesOverviewRows } from './sentencesOverview'

describe('Sentences overview', () => {
  describe('sentencesOverviewRows', () => {
    beforeEach(() => {
      jest.useFakeTimers().setSystemTime(new Date('2026-12-03T12:00:00.000Z'))
    })

    it('returns sentences overview rows with requirements from sentences', () => {
      const sentenceOverviews: Sentence[] = [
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
      const sentenceDetails: SentenceDetails[] = [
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

      expect(getSentencesOverviewRows(sentenceOverviews, sentenceDetails)).toEqual([
        {
          eventNumber: '4',
          order: 'CJA - Deferred Sentence',
          startDate: '2026-11-30',
          endDate: '2027-01-30',
          length: 2,
          elapsed: '3 days',
          mainOffence: 'Fraud',
          additionalOffencesCount: 2,
          requirements: ['Some requirement', 'Another requirement'],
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
        },
      ])
    })
  })
})
