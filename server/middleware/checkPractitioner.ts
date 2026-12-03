import MasApiClient from '../data/masApiClient'
import { Route } from '../@types'
import { HmppsAuthClient } from '../data'

export const checkPractitioner = (hmppsAuthClient: HmppsAuthClient): Route<Promise<void>> => {
  return async function checkPractitionerInner(req, res, next) {
    try {
      const token = await hmppsAuthClient.getSystemClientToken(res.locals.user.username)
      const masClient = new MasApiClient(token)
      const caseload = await masClient.searchUserCaseload(
        res.locals.user.username as string,
        '0',
        'nameOrCrn.asc',
        req.session.caseFilter,
      )
      if (caseload.totalElements > 0) {
        res.locals.hasCaseload = true
      } else {
        res.locals.hasCaseload = false
      }
    } catch {
      res.locals.hasCaseload = false
    }
    return next()
  }
}
