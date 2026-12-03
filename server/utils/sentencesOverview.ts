import { Sentence } from '../data/model/overview'
import { Sentence as SentenceDetails } from '../data/model/sentenceDetails'
import { monthsOrDaysElapsed } from './monthsOrDaysElapsed'

export type SentencesOverviewRow = {
  eventNumber: string
  order: string
  startDate?: string
  endDate?: string
  length?: number
  elapsed?: string
  mainOffence: string
  additionalOffencesCount?: number
  requirements: string[]
}

export const getSentencesOverviewRows = (
  sentences: Sentence[],
  sentenceDetails: SentenceDetails[],
): SentencesOverviewRow[] =>
  sentences.map(sentence => {
    const {
      eventNumber,
      mainOffence: { description: mainOffence },
      order,
      additionalOffences,
    } = sentence
    const { description, startDate, endDate, length } = order ?? {}
    const requirements =
      sentenceDetails.find(s => s.eventNumber === eventNumber)?.requirements.map(r => r.description) || []

    return {
      eventNumber,
      order: description,
      startDate,
      endDate,
      length,
      elapsed: monthsOrDaysElapsed(startDate),
      mainOffence,
      additionalOffencesCount: additionalOffences.length,
      requirements,
    }
  })
