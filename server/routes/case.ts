import { type Router } from 'express'
import { PERSON_PHOTO_PATH } from '@ministryofjustice/hmpps-mpop-frontend-components-lib'
import asyncMiddleware from '../middleware/asyncMiddleware'
import parallelMiddleware from '../middleware/parallelMiddleware'
import type { Services } from '../services'
import controllers from '../controllers'
import {
  getPersonalDetails,
  getPersonRiskFlags,
  getTierDetails,
  getTierChangePrompt,
  getSupervisionPackage,
  getNextAppointment,
  getOasysLink,
  getPersonPhoto,
  getSentences,
} from '../middleware'

export default function caseRoutes(router: Router, { hmppsAuthClient, arnsComponents, mpopComponents }: Services) {
  router.get(PERSON_PHOTO_PATH, asyncMiddleware(getPersonPhoto(hmppsAuthClient, mpopComponents)))
  router.all(
    ['/case/:crn', '/case/:crn/*path'],
    parallelMiddleware(
      getOasysLink(),
      // getPersonalDetails reads res.locals.supervisionPackageDetails, so must run after getSupervisionPackage
      [
        getSupervisionPackage(hmppsAuthClient, mpopComponents),
        getPersonalDetails(hmppsAuthClient, arnsComponents, mpopComponents),
      ],
      getPersonRiskFlags(hmppsAuthClient, mpopComponents),
      getTierDetails(hmppsAuthClient, mpopComponents),
      getNextAppointment(hmppsAuthClient, mpopComponents),
    ),
  )
  router.get(
    '/case/:crn',
    parallelMiddleware(getTierChangePrompt(hmppsAuthClient), getSentences(hmppsAuthClient)),
    asyncMiddleware(controllers.case.getCase(hmppsAuthClient)),
  )
}
