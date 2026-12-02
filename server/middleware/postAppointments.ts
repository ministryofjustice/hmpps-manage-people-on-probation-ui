import * as Sentry from '@sentry/node'
import MasApiClient from '../data/masApiClient'
import {
  getDataValue,
  dateTime,
  handleQuotes,
  firstInitialLastName,
  toSentenceCase,
  isoFromDateTime,
  convertToTitleCase,
  dateIsInPast,
} from '../utils'
import { HmppsAuthClient } from '../data'
import { Route } from '../@types'
import {
  AppointmentRequestBody,
  AppointmentSession,
  AppointmentsPostResponse,
  AppointmentType,
  MasUserDetails,
} from '../models/Appointments'
import SupervisionAppointmentClient from '../data/SupervisionAppointmentClient'
import {
  OutlookEventRequestBody,
  OutlookEventResponse,
  SmsEventRequest,
  SmsPreviewRequest,
} from '../data/model/OutlookEvent'
import config from '../config'
import { Name } from '../data/model/personalDetails'
import { getDurationInMinutes } from '../utils/getDurationInMinutes'
import logger from '../../logger'
import isTimeoutError from '../utils/isTimeoutError'
import { logFieldPresence } from '../utils/logSessionCacheChange'
import { Location } from '../data/model/caseload'

const appointmentTypesWithoutLocation = new Set<string>(['COPT', 'COVC', 'CHVS', 'CODC'])

export const postAppointments = (hmppsAuthClient: HmppsAuthClient): Route<Promise<AppointmentsPostResponse>> => {
  return async function postAppointmentsInner(req, res) {
    const { crn, id: uuid } = req.params as Record<string, string>
    const token = await hmppsAuthClient.getSystemClientToken(res.locals.user.username)
    const masClient = new MasApiClient(token)
    const masOutlookClient = new SupervisionAppointmentClient(token)
    const { data } = req.session
    let id = uuid
    if (req.url.includes('/outcome/check-your-answers')) {
      const nextAppointmentId = getDataValue(data, ['temp', crn, 'nextAppointmentId']) || null
      id = nextAppointmentId || id
    }
    const appointmentSession = getDataValue<AppointmentSession>(data, ['appointments', crn, id])
    logFieldPresence(
      'postAppointments',
      {
        appointmentSession,
        user: appointmentSession?.user,
        type: appointmentSession?.type,
        date: appointmentSession?.date,
        start: appointmentSession?.start,
        end: appointmentSession?.end,
        eventId: appointmentSession?.eventId,
        teamCode: appointmentSession?.user?.teamCode,
        locationCode: appointmentSession?.user?.locationCode,
        userName: appointmentSession?.user?.name,
        userEmail: appointmentSession?.user?.email,
      },
      { uuid: id, enabled: res.locals.flags.enableSessionCacheLogging },
    )
    const {
      user: { username, locationCode, teamCode },
      type,
      date,
      start,
      end,
      eventId,
      requirementId = '',
      licenceConditionId = '',
      nsiId = '',
      notes,
      sensitivity,
      visorReport,
      smsOptIn,
      outcome,
    } = appointmentSession

    const body: AppointmentRequestBody = {
      user: {
        username,
        teamCode,
        locationCode: locationCode !== 'NO_LOCATION_REQUIRED' ? locationCode : null,
      },
      type,
      start: dateTime(date, start),
      end: dateTime(date, end),
      uuid: id,
      sensitive: sensitivity === 'Yes',
      visorReport: visorReport === 'Yes',
    }
    const { isInPast } = dateIsInPast(date, start)
    if (!isInPast) {
      body.notes = handleQuotes(notes)
    }
    if (eventId !== 'PERSON_LEVEL_CONTACT') {
      body.eventId = Number.parseInt(eventId, 10)
    }
    if (requirementId) {
      body.requirementId = Number.parseInt(requirementId as string, 10)
    }
    if (licenceConditionId) {
      body.licenceConditionId = Number.parseInt(licenceConditionId as string, 10)
    }

    body.outcomeRecorded = !!outcome?.outcomeCode

    if (nsiId) {
      body.nsiId = Number.parseInt(nsiId as string, 10)
    }
    const response = await masClient.postAppointments(crn, body)
    let email: string | undefined
    let name: Name

    ;({
      user: { name, email },
    } = appointmentSession)

    const isNameIncomplete = (candidate: Name): boolean => !candidate?.forename || !candidate?.surname

    if (isNameIncomplete(name) || !email) {
      let fallbackUserDetails: MasUserDetails
      try {
        fallbackUserDetails = await masClient.getUserDetails(username)
      } catch (error) {
        logger.warn(error, `Appointment ${id}: failed to retrieve user details for ${username}`)
      }

      if (isNameIncomplete(name)) {
        name = fallbackUserDetails
          ? { forename: fallbackUserDetails.firstName, surname: fallbackUserDetails.surname }
          : null
      }

      if (!email) {
        email = fallbackUserDetails?.email
      }

      const isLoggedInUser = username?.toUpperCase() === res.locals.user.username?.toUpperCase()
      if (isLoggedInUser) {
        if (isNameIncomplete(name) && res.locals.user.name) {
          const nameParts = res.locals.user.name.trim().split(/\s+/)
          name = {
            forename: name?.forename || nameParts[0] || '',
            surname: name?.surname || nameParts.slice(1).join(' ') || '',
          }
        }
        if (!email && res.locals.user.email) {
          email = res.locals.user.email
        }
      }

      const stillMissing = [isNameIncomplete(name) && 'name', !email && 'email'].filter(Boolean)
      if (stillMissing.length) {
        const message = `Appointment ${id}: no ${stillMissing.join(' or ')} found for attending user ${username}, even after fallback lookup - calendar invite will not be sent`
        logger.warn(message)
        Sentry.captureException(new Error(message), {
          tags: {
            service: 'Probation Supervision Appointments Api',
            operation: 'postAppointments.getUserDetails',
            missingFields: stillMissing.join(','),
          },
        })
      }
    }

    const { forename: firstName, surname } = name ?? {}

    const bookingUserEmail = res.locals.user.email
    const isDifferentUser = Boolean(email) && Boolean(bookingUserEmail) && email !== bookingUserEmail
    if (isDifferentUser) {
      logger.info(`Appointment ${uuid}: attending user is different to booking user.`)
    }

    let outlookEventResponse: OutlookEventResponse
    let isWelshTranslation: boolean = false

    const { sendSms, mobileNumber } = getSmsSendEligibility(data, res, crn, smsOptIn)

    if (email && firstName && surname) {
      const appointmentId = response.appointments[0].id
      const message: string = buildCaseLink(config.domain, crn, appointmentId.toString())
      const appointmentTypes: AppointmentType[] = getDataValue<AppointmentType[]>(data, ['appointmentTypes'])
      const apptDescription = appointmentTypes.find(entry => entry.code === type).description
      const subject: string = `${firstInitialLastName(getDataValue<Name>(data, ['personalDetails', crn, 'overview', 'name']))}: ${toSentenceCase(apptDescription, [], null, false, true)}`
      const outlookEventRequestBody: OutlookEventRequestBody = {
        recipients: [
          {
            emailAddress: email,
            name: `${firstName} ${surname}`,
          },
        ],
        message,
        subject,
        start: isoFromDateTime(date, start),
        durationInMinutes: getDurationInMinutes(body.start, body.end),
        supervisionAppointmentUrn: response.appointments[0].externalReference,
      }
      if (sendSms) {
        const smsData = buildSmsEventRequest({
          data,
          crn,
          appointmentId: id,
          type,
          locationCode,
          username: res.locals.user.username,
          mobileNumber,
          practitionerFirstName: firstName,
        })
        isWelshTranslation = smsData.isWelshTranslation
        outlookEventRequestBody.smsEventRequest = smsData.smsEventRequest
      }

      try {
        outlookEventResponse = await masOutlookClient.postOutlookCalendarEvent(outlookEventRequestBody)
        const eventResponse: any = outlookEventResponse
        if (eventResponse?.status === 500) {
          const sentryError =
            eventResponse?.error ??
            new Error(eventResponse?.errors?.[0]?.text ?? 'Calendar event creation not successful.')
          const sentryEventId = Sentry.captureException(sentryError, {
            tags: {
              'http.status': '500',
              'error.type': 'internal_server_error',
              service: 'Probation Supervision Appointments Api',
              operation: 'postOutlookCalendarEvent',
            },
          })
          logger.info(`Sentry eventId: ${sentryEventId}`)
          logger.warn(
            { sentryEventId, apiError: eventResponse?.error, apiErrors: eventResponse?.errors },
            'Failed to create calendar event',
          )
        }
      } catch (error) {
        if (isTimeoutError(error)) {
          logger.warn(
            { err: error },
            `Outlook calendar event creation timed out for ${outlookEventRequestBody.supervisionAppointmentUrn}`,
          )

          data.isOutlookEventPending = true

          return response
        }

        throw error
      }
    }
    // Setting isOutLookEventFailed to display error based on API responses.
    if (!email || !outlookEventResponse?.id) data.isOutLookEventFailed = true

    if (smsOptIn?.includes('YES') && sendSms && !outlookEventResponse?.smsResponse?.englishNotificationId)
      data.isEnglishNotificationFailed = true

    if (
      smsOptIn?.includes('YES') &&
      sendSms &&
      isWelshTranslation &&
      !outlookEventResponse?.smsResponse?.welshNotificationId
    )
      data.isWelshNotificationFailed = true

    return response
  }
}

export const buildSmsEventRequest = ({
  data,
  crn,
  appointmentId,
  type,
  locationCode,
  username,
  mobileNumber,
  practitionerFirstName,
}: {
  data: Record<string, any>
  crn: string
  appointmentId: string
  type: string
  locationCode: string
  username: string
  mobileNumber: string
  practitionerFirstName?: string | null
}): { smsEventRequest: SmsEventRequest; isWelshTranslation: boolean } => {
  const smsPreviewRequest = getDataValue<SmsPreviewRequest>(data, [
    'appointments',
    crn,
    appointmentId,
    'smsPreview',
    'request',
  ])
  const preferredLanguage = getDataValue<string>(data, ['personalDetails', crn, 'overview', 'preferredLanguage'])
  const includeWelshTranslation = smsPreviewRequest?.includeWelshPreview ?? preferredLanguage === 'Welsh'
  const appointmentTypeCode = smsPreviewRequest?.appointmentTypeCode ?? type
  const resolvedPractitionerFirstName = practitionerFirstName ?? smsPreviewRequest?.practitionerFirstName ?? null

  let appointmentLocation = smsPreviewRequest?.appointmentLocation ?? null
  if (!smsPreviewRequest && !appointmentTypesWithoutLocation.has(appointmentTypeCode)) {
    const locations = getDataValue<Location[]>(data, ['locations', username]) ?? []
    const locationMatch = locations.find(loc => loc.code === locationCode)
    appointmentLocation =
      locationMatch?.address?.officeName || locationMatch?.address?.buildingName || locationMatch?.description || null
  }

  const smsEventRequest: SmsEventRequest = {
    firstName: getDataValue<Name>(data, ['personalDetails', crn, 'overview', 'name']).forename,
    mobileNumber,
    crn,
    smsOptIn: true,
    includeWelshTranslation,
  }
  if (resolvedPractitionerFirstName) {
    smsEventRequest.practitionerFirstName = convertToTitleCase(resolvedPractitionerFirstName)
  }
  if (appointmentLocation) {
    smsEventRequest.appointmentLocation = appointmentLocation
  }
  if (appointmentTypeCode) {
    smsEventRequest.appointmentTypeCode = appointmentTypeCode
  }

  return { smsEventRequest, isWelshTranslation: includeWelshTranslation }
}

export const getSmsSendEligibility = (
  data: Record<string, any>,
  res: Record<string, any>,
  crn: string,
  smsOptIn?: string,
): { sendSms: boolean; mobileNumber: string } => {
  const mobileNumber =
    res.locals?.case?.mobileNumber ??
    getDataValue<string>(data, ['personalDetails', crn, 'overview', 'mobileNumber']) ??
    ''
  const allowSms =
    res.locals?.case?.allowSms ?? getDataValue<boolean>(data, ['personalDetails', crn, 'overview', 'allowSms'])
  const hasConsent = res.locals?.flags?.enableAllowSms ? allowSms !== false : true
  const sendSms = Boolean(
    smsOptIn?.includes('YES') && hasConsent && res.locals?.flags?.enableSmsReminders && mobileNumber,
  )

  return { sendSms, mobileNumber }
}

export const buildCaseLink = (baseUrl: string, crn: string, appointmentId: string): string =>
  `<a href="${baseUrl}/case/${crn}/appointments/appointment/${appointmentId}/manage?back=/case/${crn}/appointments" target="_blank" rel="external noopener noreferrer">View the appointment on Manage people on probation (opens in new tab).</a>`
