import { Sentence } from '../data/model/overview'
import { LicenceCondition, Requirement, Sentence as SentenceDetails } from '../data/model/sentenceDetails'
import { monthsOrDaysElapsed } from './monthsOrDaysElapsed'
import {
  hasLocationMonitoring,
  LICENCE_GPS_TAGGING_CODE,
  REQUIREMENT_GPS_TAGGING_CODE,
} from '../middleware/checkLocationMonitoring'
import { existsInEMDI } from '../middleware/existsInEMDI'

type TextWithEmdiUrl = { text: string; emdiUrl?: string }

export type SentencesOverviewRow = {
  eventNumber: string
  order: string
  startDate?: string
  endDate?: string
  length?: number
  elapsed?: string
  mainOffence: string
  additionalOffencesCount?: number
  requirements: TextWithEmdiUrl[]
  licenceConditions: TextWithEmdiUrl[]
}

const isRequirement = (requirement: Requirement | LicenceCondition): requirement is Requirement =>
  'description' in requirement

const addEmdiUrl = (entity: Requirement | LicenceCondition, emdiUrl?: string): TextWithEmdiUrl => {
  const isLocationMonitoring = isRequirement(entity)
    ? entity.code === REQUIREMENT_GPS_TAGGING_CODE
    : entity.code === LICENCE_GPS_TAGGING_CODE

  if (isLocationMonitoring) {
    return {
      text: 'Location Monitoring',
      emdiUrl,
    }
  }

  const description = isRequirement(entity) ? entity.description : entity.mainDescription

  return {
    text: description,
  }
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
      details?.requirements.map(r => addEmdiUrl(r, emdiUrl)) || []

    if (rarDescription) {
      requirements.push({ text: `Rehabilitation Activity Requirement (RAR): ${rarDescription}` })
    }

    const licenceConditions: SentencesOverviewRow['licenceConditions'] =
      details?.licenceConditions.map(c => addEmdiUrl(c, emdiUrl)) || []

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
      licenceConditions,
    }
  })
}
