import { Sentence } from '../data/model/overview'
import { Sentence as SentenceDetails } from '../data/model/sentenceDetails'
import { monthsOrDaysElapsed } from './monthsOrDaysElapsed'
import { hasLocationMonitoring, REQUIREMENT_GPS_TAGGING_CODE } from '../middleware/checkLocationMonitoring'
import { existsInEMDI } from '../middleware/existsInEMDI'

export type SentencesOverviewRow = {
  eventNumber: string
  order: string
  startDate?: string
  endDate?: string
  length?: number
  elapsed?: string
  mainOffence: string
  additionalOffencesCount?: number
  requirements: { text: string; emdiUrl?: string }[]
}

export const getSentencesOverviewRows = async (
  sentences: Sentence[],
  sentenceDetails: SentenceDetails[],
  crn: string,
  token: string,
): Promise<SentencesOverviewRow[]> => {
  const hasLM =
    hasLocationMonitoring(
      sentenceDetails.flatMap(s => s.licenceConditions),
      sentenceDetails.flatMap(s => s.requirements),
    ) || undefined

  const emdiUrl = hasLM && (await existsInEMDI(crn, token))?.uri

  return sentences.map(sentence => {
    const {
      eventNumber,
      mainOffence: { description: mainOffence },
      order,
      additionalOffences,
      rarDescription,
    } = sentence
    const { description, startDate, endDate, length } = order ?? {}
    const details = sentenceDetails.find(s => s.eventNumber === eventNumber)
    const requirements: SentencesOverviewRow['requirements'] =
      details?.requirements.map(r => {
        const isLM = r.code === REQUIREMENT_GPS_TAGGING_CODE
        return {
          text: isLM ? 'Location Monitoring' : r.description,
          emdiUrl: isLM ? emdiUrl : undefined,
        }
      }) || []

    if (rarDescription) {
      requirements.push({ text: `Rehabilitation Activity Requirement (RAR): ${rarDescription}` })
    }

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
}
