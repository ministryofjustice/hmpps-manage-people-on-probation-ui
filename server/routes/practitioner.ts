import { type Router } from 'express'
import asyncMiddleware from '../middleware/asyncMiddleware'
import type { Services } from '../services'
import type { Route } from '../@types'
import controllers from '../controllers'

export default function practitionerRoutes(router: Router, { hmppsAuthClient }: Services) {
  const get = (path: string | string[], handler: Route<void>) => router.get(path, asyncMiddleware(handler))
  const post = (path: string, handler: Route<void>) => router.post(path, asyncMiddleware(handler))

  get('/practitioner/:username', controllers.practitioner.getPractitioner(hmppsAuthClient))

  get('/practitioner/:username/caselist', controllers.practitioner.getPractitionerCaseload(hmppsAuthClient))

  post('/practitioner/:username/caselist', controllers.practitioner.postPractitionerCaseload(hmppsAuthClient))

  get(
    '/practitioner/:username/appointments/upcoming',
    controllers.practitioner.getPractitionerSchedule(hmppsAuthClient),
  )

  get(
    '/practitioner/:username/appointments/no-outcome',
    controllers.practitioner.getPractitionerSchedule(hmppsAuthClient),
  )

  post('/practitioner/:username/appointments/no-outcome', controllers.practitioner.postOutcomesAppointmentsFilter())

  get(
    '/practitioner/:username/appointments/enforcement-actions',
    controllers.practitioner.getPractitionerEnforcementContacts(hmppsAuthClient),
  )

  get('/recent-cases', controllers.caseload.getRecentCases(hmppsAuthClient))

  post('/check-access', controllers.caseload.checkAccess(hmppsAuthClient))
}
