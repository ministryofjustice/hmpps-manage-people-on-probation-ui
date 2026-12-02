import { type Router } from 'express'

import {
  autoStoreSessionData,
  getPersonalDetails,
  getOfficeLocationsByTeamAndProvider,
  getSentences,
  getAppointmentTypes,
  getAppointment,
  getDefaultUser,
  routeChangeAttendee,
  getSmsPreview,
  getSmsConfirmationOptions,
  getSmsConfirmation,
  getPersonRiskFlags,
  getOverdueOutcomes,
  getPersonAppointment,
  handlePostAppointment,
  forceValidation,
  restrictPageAccess,
  getSentenceList,
  checkIsValidUrl,
  checkAnswers,
  getUserOptions,
} from '../middleware'
import {
  getNotePrepend,
  getOutcomeProps,
  getOutcomeSummary,
  getContactOutcomes,
  handlePutOutcome,
  getOutcomeSentence,
  getOutcomeNextAppointment,
} from '../middleware/appointment-outcomes'
import type { Services } from '../services'
import validate from '../middleware/validation/index'
import parallelMiddleware from '../middleware/parallelMiddleware'
import { getTimeOptions } from '../middleware/getTimeOptions'
import controllers from '../controllers'
import { checkAppointments } from '../middleware/checkAppointments'
import { dateIsInPast } from '../utils'
import { returnOptions } from '../middleware/returnOptions'
import { routeChangeSmsConsent } from '../middleware/routeChangeSmsConsent'
import { setCollapsibleRiskFlags } from '../middleware/setCollapsibleRiskFlags'

const arrangeAppointmentRoutes = (router: Router, { hmppsAuthClient, arnsComponents, mpopComponents }: Services) => {
  router.all(
    '/case/:crn/arrange-appointment/:id/*path',
    parallelMiddleware(
      getAppointmentTypes(hmppsAuthClient),
      getPersonalDetails(hmppsAuthClient, arnsComponents, mpopComponents),
    ),
    getAppointment(hmppsAuthClient),
    setCollapsibleRiskFlags,
  )
  router.all(
    ['/case/:crn/arrange-appointment/:id/sentence', '/case/:crn/arrange-appointment/:id/appointments'],
    getSentences(hmppsAuthClient),
    getSentenceList,
  )
  router.get('/case/:crn/arrange-appointment/sentence', controllers.arrangeAppointments.redirectToSentence())
  router.get(
    '/case/:crn/arrange-appointment/:id/sentence',
    forceValidation,
    controllers.arrangeAppointments.getSentence(),
  )

  router.post('/case/:crn/arrange-appointment/:id/*path', [
    getOfficeLocationsByTeamAndProvider(hmppsAuthClient),
    getAppointment(hmppsAuthClient),
  ])

  router.post(
    '/case/:crn/arrange-appointment/:id/sentence',
    validate.appointments,
    autoStoreSessionData(hmppsAuthClient),
    checkAnswers,
    controllers.arrangeAppointments.postSentence(),
  )
  router.get(
    '/case/:crn/arrange-appointment/:id/type-attendance',
    restrictPageAccess({ requiredValues: ['eventId'] }),
    getAppointmentTypes(hmppsAuthClient),
    getPersonalDetails(hmppsAuthClient, arnsComponents, mpopComponents),
    getDefaultUser(hmppsAuthClient),
    getAppointment(hmppsAuthClient),
    forceValidation,
    controllers.arrangeAppointments.getTypeAttendance(),
  )

  router.post(
    '/case/:crn/arrange-appointment/:id/type-attendance',
    routeChangeAttendee,
    validate.appointments,
    autoStoreSessionData(hmppsAuthClient),
    checkAnswers,
    controllers.arrangeAppointments.postTypeAttendance(),
  )
  router.get(
    '/case/:crn/arrange-appointment/:id/attendance',
    restrictPageAccess({ requiredValues: ['eventId'] }),
    getUserOptions(hmppsAuthClient),
    controllers.arrangeAppointments.getWhoWillAttend(),
  )
  router.post(
    '/case/:crn/arrange-appointment/:id/attendance',
    validate.appointments,
    autoStoreSessionData(hmppsAuthClient),
    checkAnswers,
    controllers.arrangeAppointments.postWhoWillAttend(hmppsAuthClient),
  )

  router.post('/case/:crn/arrange-appointment/:id/attendance/filter', getUserOptions(hmppsAuthClient), returnOptions)

  router.all('/case/:crn/arrange-appointment/:id/location-date-time', getTimeOptions)
  router.get(
    '/case/:crn/arrange-appointment/:id/location-date-time',
    restrictPageAccess({ requiredValues: ['eventId', 'type'] }),
    parallelMiddleware(
      getOfficeLocationsByTeamAndProvider(hmppsAuthClient),
      getPersonRiskFlags(hmppsAuthClient, mpopComponents),
    ),
    forceValidation,
    controllers.arrangeAppointments.getLocationDateTime(hmppsAuthClient),
  )
  router.post(
    '/case/:crn/arrange-appointment/:id/location-date-time',
    routeChangeSmsConsent,
    validate.appointments,
    autoStoreSessionData(hmppsAuthClient),
    checkAnswers,
    checkAppointments(hmppsAuthClient),
    controllers.arrangeAppointments.postLocationDateTime(),
  )

  router.get(
    '/case/:crn/arrange-appointment/:id/location-not-in-list',
    restrictPageAccess({ requiredValues: ['eventId', 'type'] }),
    controllers.arrangeAppointments.getLocationNotInList(),
  )

  router.get(
    '/case/:crn/arrange-appointment/:id/supporting-information',
    restrictPageAccess({ requiredValues: ['eventId', 'type', ['user', 'locationCode']] }),
    forceValidation,
    controllers.arrangeAppointments.getSupportingInformation(),
  )

  router.post(
    '/case/:crn/arrange-appointment/:id/supporting-information',
    validate.appointments,
    getOutcomeProps,
    autoStoreSessionData(hmppsAuthClient),
    checkAnswers,
    controllers.arrangeAppointments.postSupportingInformation(),
  )

  router.get(
    '/case/:crn/arrange-appointment/:id/check-your-answers',
    restrictPageAccess(),
    getPersonalDetails(hmppsAuthClient, arnsComponents, mpopComponents),
  )

  router.all(
    [
      '/case/:crn/arrange-appointment/:id/check-your-answers',
      '/case/:crn/appointments/appointment/:contactId/check-your-answers',
      '/case/:crn/arrange-appointment/:id/arrange-another-appointment',
    ],
    getOfficeLocationsByTeamAndProvider(hmppsAuthClient),
    getAppointment(hmppsAuthClient),
    checkAnswers,
  )
  router.get(
    [
      '/case/:crn/arrange-appointment/:id/check-your-answers',
      '/case/:crn/appointments/appointment/:contactId/check-your-answers',
    ],
    getPersonAppointment(hmppsAuthClient),
    getOutcomeProps,
    getOutcomeSentence(hmppsAuthClient),
    getNotePrepend,
    getOutcomeNextAppointment,
    getOutcomeSummary,
    controllers.arrangeAppointments.getCheckYourAnswers(),
  )

  router.post(
    [
      '/case/:crn/arrange-appointment/:id/check-your-answers',
      '/case/:crn/arrange-appointment/:id/arrange-another-appointment',
    ],
    getPersonAppointment(hmppsAuthClient),
    checkIsValidUrl,
    getOutcomeProps,
    handlePostAppointment(hmppsAuthClient),
    getOutcomeSentence(hmppsAuthClient),
    getContactOutcomes(hmppsAuthClient),
    getNotePrepend,
    getOutcomeNextAppointment,
    getOutcomeSummary,
    handlePutOutcome(hmppsAuthClient),
  )
  router.post(
    '/case/:crn/arrange-appointment/:id/check-your-answers',
    controllers.arrangeAppointments.postCheckYourAnswers(hmppsAuthClient),
  )
  router.get(
    '/case/:crn/arrange-appointment/:id/confirmation',
    restrictPageAccess({ requiredValues: ['eventId', 'type', ['user', 'locationCode']] }),
    getOverdueOutcomes(hmppsAuthClient),
    controllers.arrangeAppointments.getConfirmation(hmppsAuthClient),
  )
  router.post('/case/:crn/arrange-appointment/:id/confirmation', controllers.arrangeAppointments.postConfirmation())
  router.get(
    '/case/:crn/arrange-appointment/:id/arrange-another-appointment',
    getOutcomeProps,
    getContactOutcomes(hmppsAuthClient),
    getOutcomeSentence(hmppsAuthClient),
    getNotePrepend,
    getOutcomeNextAppointment,
    getOutcomeSummary,
    controllers.arrangeAppointments.getArrangeAnotherAppointment(),
  )
  router.post(
    '/case/:crn/arrange-appointment/:id/arrange-another-appointment',
    controllers.arrangeAppointments.postArrangeAnotherAppointment(hmppsAuthClient),
  )
  router.all(
    '/case/:crn/arrange-appointment/:id/text-message-confirmation',
    restrictPageAccess({ requiredValues: ['eventId', 'type', 'date', 'start', ['user', 'locationCode']] }),
    getPersonalDetails(hmppsAuthClient, arnsComponents, mpopComponents),
    getSmsPreview(hmppsAuthClient),
    getSmsConfirmationOptions(),
    getSmsConfirmation(hmppsAuthClient),
  )
  router.get(
    '/case/:crn/arrange-appointment/:id/text-message-confirmation',
    controllers.arrangeAppointments.getTextMessageConfirmation(hmppsAuthClient),
  )
  router.post(
    '/case/:crn/arrange-appointment/:id/text-message-confirmation',
    validate.appointments,
    autoStoreSessionData(hmppsAuthClient),
    checkAnswers,
    controllers.arrangeAppointments.postTextMessageConfirmation(hmppsAuthClient),
  )
  router.post('/alert/dismiss', (req, res) => {
    req.session.alertDismissed = true
    return res.json({ success: true })
  })
  router.post('/appointment/is-in-past', (req, res) => {
    const { date, time = '' } = req.body
    const alertDismissed = req?.session?.alertDismissed
    const { isInPast, isToday } = dateIsInPast(date, time)
    return res.json({ isInPast, isToday, alertDismissed })
  })
}

export default arrangeAppointmentRoutes
