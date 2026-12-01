import { type Router } from 'express'
import asyncMiddleware from '../middleware/asyncMiddleware'
import type { Services } from '../services'
import type { Route } from '../@types'
import controllers from '../controllers'
import { getUserAlertsCount } from '../middleware/getUserAlertsCount'

export default function alertsRoutes(router: Router, { hmppsAuthClient }: Services) {
  const get = (path: string | string[], handler: Route<void>) => router.get(path, asyncMiddleware(handler))
  get('/practitioner/:username/alerts', controllers.alerts.getAlerts(hmppsAuthClient))
  router.post(
    '/practitioner/:username/alerts',
    controllers.alerts.clearSelectedAlerts(hmppsAuthClient),
    getUserAlertsCount(hmppsAuthClient),
    controllers.alerts.getAlerts(hmppsAuthClient),
  )
  get('/practitioner/:username/alerts/:contactId/note/:noteId', controllers.alerts.getAlertNote(hmppsAuthClient))
}
