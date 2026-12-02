import { type RequestHandler, Router } from 'express'
import asyncMiddleware from '../middleware/asyncMiddleware'
import parallelMiddleware from '../middleware/parallelMiddleware'
import type { Services } from '../services'
import type { Route } from '../@types'
import controllers from '../controllers'
import {
  createAppointmentSession,
  getAppointmentTypes,
  getSentences,
  getUserProviders,
  getNextComAppointment,
  getOverdueOutcomes,
  getPersonRiskFlags,
  getOfficeLocationsByTeamAndProvider,
  getAppointment,
  checkAnswers,
  getSupervisionPackage,
  getPersonAppointment,
} from '../middleware'
import { getCurrentOutcome, getCurrentEnforcementAction, getOutcomeProps } from '../middleware/appointment-outcomes'
import validate from '../middleware/validation/index'

export default function scheduleRoutes(router: Router, { hmppsAuthClient, mpopComponents }: Services) {
  const get = (path: string | string[], handler: Route<void>) => router.get(path, asyncMiddleware(handler))
  const post = (path: string, handler: RequestHandler) => router.post(path, asyncMiddleware(handler))

  router.get(
    '/case/:crn/appointments',
    parallelMiddleware(
      getPersonRiskFlags(hmppsAuthClient, mpopComponents),
      getSentences(hmppsAuthClient),
      getSupervisionPackage(hmppsAuthClient, mpopComponents),
    ),
    controllers.appointments.getAppointments(hmppsAuthClient),
  )

  get('/case/:crn/upcoming-appointments', controllers.appointments.getAllUpcomingAppointments(hmppsAuthClient))

  post('/case/:crn/appointments', controllers.appointments.postAppointments(hmppsAuthClient))

  router.all('/case/:crn/record-an-outcome/outcome', [getOverdueOutcomes(hmppsAuthClient)])
  router.get('/case/:crn/record-an-outcome/outcome', controllers.appointments.getRecordAnOutcome(hmppsAuthClient))

  router.post(
    '/case/:crn/record-an-outcome/:actionType',
    validate.appointments,
    controllers.appointments.getRecordAnOutcome(hmppsAuthClient),
  )

  router.all(
    '/case/:crn/appointments/appointment/:contactId/next-appointment',
    parallelMiddleware(
      // getUserProviders reads res.locals.personAppointment
      [getPersonAppointment(hmppsAuthClient), getUserProviders(hmppsAuthClient)],
      getSentences(hmppsAuthClient),
      getNextComAppointment(hmppsAuthClient),
      getAppointmentTypes(hmppsAuthClient),
    ),
  )
  router.get(
    '/case/:crn/appointments/appointment/:contactId/next-appointment',
    createAppointmentSession,
    getAppointment(hmppsAuthClient),
    controllers.appointments.getNextAppointment(hmppsAuthClient),
  )
  router.post(
    '/case/:crn/appointments/appointment/:contactId/next-appointment',
    validate.appointments,
    createAppointmentSession,
    getAppointment(hmppsAuthClient),
    controllers.appointments.postNextAppointment(hmppsAuthClient),
  )
  router.get(
    '/case/:crn/appointments/appointment/:contactId/manage',
    parallelMiddleware(
      // getPersonAppointment reads res.locals.sentences via overrideDeliusManagedFlag
      [getSentences(hmppsAuthClient), getPersonAppointment(hmppsAuthClient)],
      getNextComAppointment(hmppsAuthClient),
      getAppointmentTypes(hmppsAuthClient),
    ),
    createAppointmentSession,
    getOutcomeProps,
    getCurrentOutcome,
    getCurrentEnforcementAction,
    controllers.appointments.getManageAppointment(hmppsAuthClient),
  )

  router.get(
    '/case/:crn/appointments/appointment/:contactId/manage/note/:noteId',
    controllers.appointments.getAppointmentNote(hmppsAuthClient),
  )

  router.get(
    ['/case/:crn/appointments/appointment/:contactId/check-your-answers'],
    getOfficeLocationsByTeamAndProvider(hmppsAuthClient),
    getAppointment(hmppsAuthClient),
    checkAnswers,
    controllers.arrangeAppointments.getCheckYourAnswers(),
  )
}
