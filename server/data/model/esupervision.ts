import { Note } from './note'

type Match = 'MATCH' | 'NO_MATCH' | 'NO_FACE_DETECTED' | 'ERROR'
type LivenessResult = 'LIVE' | 'NOT_LIVE' | 'ERROR'

export interface ESupervisionCheckIn {
  uuid: string
  status: 'SUBMITTED' | 'REVIEWED' | 'EXPIRED'
  dueDate: string
  personalDetails: PersonalDetails
  submittedAt?: string
  surveyResponse: any
  createdBy: string
  createdAt: string
  reviewedBy?: string
  reviewedAt?: string
  checkinStartedAt?: string
  photoUrl?: string
  videoUrl?: string
  snapshotUrl?: string
  autoIdCheck?: Match
  livenessResult?: LivenessResult
  livenessEnabled?: boolean
  manualIdCheck?: Match
  flaggedResponses: string[]
  furtherActions?: string
  missedCheckinComment?: string
  notes?: Note[]
  checkinLogs: ESupervisionCheckInLogs
  reviewDueDate?: string
  sensitive?: boolean
}

export interface ESupervisionLog {
  notes: string
  createdAt: string
  uuid: string
  practitioner: string
  logEntryType:
    | 'OFFENDER_SETUP_COMPLETE'
    | 'OFFENDER_DEACTIVATED'
    | 'OFFENDER_CHECKIN_NOT_SUBMITTED'
    | 'OFFENDER_CHECKIN_RESCHEDULED'
    | 'OFFENDER_CHECKIN_OUTSIDE_ACCESS'
    | 'OFFENDER_CHECKIN_REVIEW_SUBMITTED'
    | 'OFFENDER_CHECKIN_ANNOTATED'
  checkin: string
}

export interface ESupervisionCheckInLogs {
  hint: string
  logs: ESupervisionLog[]
}

export interface ESupervisionReview {
  reviewedBy: string
  manualIdCheck?: Match
  notes?: string
  missedCheckinComment?: string
  riskManagementFeedback?: boolean
  sensitive?: boolean
  reviewStartedAt?: string
}

export interface ESupervisionNote {
  updatedBy: string
  notes: string
  sensitive?: boolean
}

export interface OffenderSetup {
  uuid: string
  practitioner: string
  offender: string
  createdAt: string
}

export interface OffenderInfo {
  setupUuid: string
  practitionerId: string
  crn: string
  firstCheckin: string
  checkinInterval: string
  contactPreference: string
  startedAt?: string
  eligibilityChoice?: 'REPLACE_F2F' | 'SUPPLEMENT_F2F'
  rationale?: string
}

export interface LocationInfo {
  url: string
  method?: string
  // Headers the client must echo on the PUT (e.g. x-amz-checksum-sha256) when the URL is content-hash bound.
  // Absent or null when the URL was issued without hash binding.
  requiredHeaders?: Record<string, string> | null
}

// The upload_location endpoint wraps the presigned URL details in a locationInfo envelope.
// The browser reads uploadLocation.locationInfo (see assets/js/photo.js).
export interface UploadLocationResponse {
  locationInfo: LocationInfo
}

export interface OffenderSetupCompleteResponse {
  uuid: string
  crn: string
  practitionerId: string
  status: OffenderStatus
  firstCheckin: string
  checkinInterval: string
  createdAt: string
  createdBy: string
  updatedAt: string
  personalDetails?: PersonalDetails
}

export interface Practitioner {
  name: {
    forename: string
    surname: string
  }
  email: string | null
  localAdminUnit: {
    code: string
    description: string
  }
  probationDeliveryUnit: {
    code: string
    description: string
  }
  provider: {
    code: string
    description: string
  }
}

export interface PersonalDetails {
  crn: string
  name: Name
  mobile: string
  email: string | null
  practitioner: Practitioner
}

interface Name {
  forename: string
  surname: string
}
export interface OffenderCheckinsByCRNResponse {
  uuid: string
  crn: string
  status: OffenderStatus
  firstCheckin: string | null
  checkinInterval: CheckInterval
  mode: CheckinMode
  contactPreference: 'PHONE' | 'EMAIL'
  photoUrl?: string
  // Only set when status is INACTIVE and the API recorded why
  checkinsStopped?: CheckinsStopped | null
}

export interface CheckinsStopped {
  stoppedAt: string
  automated: boolean
  // Worded to follow the person's name, e.g. 'has no active sentence'. Null when a practitioner stopped them
  reason: string | null
}

export interface CheckinScheduleRequest {
  checkinSchedule?: {
    requestedBy: string
    firstCheckin: string
    checkinInterval: CheckInterval
  }
  contactPreference?: {
    requestedBy: string
    contactPreference: 'PHONE' | 'EMAIL'
  }
}

export interface CheckinScheduleResponse {
  uuid: string
  crn: string
  status: OffenderStatus
  firstCheckin: string
  checkinInterval: CheckInterval
  contactPreference: 'PHONE' | 'EMAIL'
  photoUrl?: string
}

export interface DeactivateOffenderRequest {
  requestedBy: string
  reason: string
  sensitive: boolean
}
export interface ReactivateOffenderRequest {
  requestedBy: string
  reason?: string
  checkinSchedule?: {
    requestedBy?: string
    firstCheckin?: string
    checkinInterval?: CheckInterval
  }
  contactPreference?: {
    requestedBy?: string
    contactPreference?: 'PHONE' | 'EMAIL'
  }
}

// PUT /v2/questions/assignment
export interface EsupervisionAssignQuestionsRequest {
  questions: {
    id: number
    params: {
      placeholders: Record<string, string>
      responseFormat: string
    }
  }[]
  language: string
  author: string
}

export interface EsupervisionAssignQuestionsResponse {
  expectedCheckinDate: string
  listId: number
}

// GET /v2/questions/templates
export interface EsupervisionQuestionTemplatesResponse {
  templates: EsupervisionQuestionTemplatesList[]
}

export interface EsupervisionQuestionTemplatesList {
  id: number
  template: string
  example: string
  responseFormat: 'TEXT'
  responseSpec: {
    hint: string
    placeholders: string[]
  }
  policy$hmpps_esupervision_api?: string
}

// GET /v2/questions/upcoming/{crn}/question-items
export interface EsupervisionUpcomingQuestionItemsResponse {
  upcoming: {
    expectedCheckinDate: string
    items: EsupervisionUpcomingQuestionItem[]
  }
}

export interface EsupervisionUpcomingQuestionItem {
  template: {
    id: number
    template: string
    responseFormat: 'TEXT'
    responseSpec: Record<string, string>
    example: string
    policy$hmpps_esupervision_api: string
  }
  params: Record<string, string>
}

// GET /v2/questions/upcoming/{crn}/offender-questions
export interface EsupervisionUpcomingQuestionsResponse {
  expectedCheckinDate: string
  questions: {
    question: string
    format: string
    spec: { [key: string]: string }
  }[]
}

// UNKNOWN: nothing the ESUP API can check rules the person out, but the practitioner's answers are
// still needed to decide - so setup can start, and the eligibility check gives the final answer.
export type EligibilityOutcome = 'ELIGIBLE' | 'INELIGIBLE' | 'UNKNOWN'

export interface OffenderEligibility {
  outcome: EligibilityOutcome
  message: string | null
  // The eligibility rule that decided the outcome, when the ESUP API sends one
  ruleCode?: string | null
}

export type OffenderStatus = 'INITIAL' | 'VERIFIED' | 'INACTIVE'
export type CheckInterval = 'WEEKLY' | 'TWO_WEEKS' | 'FOUR_WEEKS' | 'EIGHT_WEEKS'
export type CheckinMode = 'SCHEDULED' | 'AD_HOC'
