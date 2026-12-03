import { Request, Response, NextFunction } from 'express'
import config from './config'
import { defaultName, currentTraceId } from './utils/azureAppInsights'
import { makePageTitle } from './utils'

const baseController = () => {
  return function baseControllerInner(req: Request, res: Response, next: NextFunction): void {
    res.locals.applicationInsightsConnectionString = config.apis.appInsights.connectionString
    res.locals.applicationInsightsRoleName = defaultName()
    res.locals.applicationInsightsTraceId = currentTraceId()
    const url = req.url.split('/').filter(Boolean)
    res.locals.home = url[0] === 'practitioner' && !url[2]
    res.locals.cases = url[0] === 'practitioner' && url[2] === 'caselist'
    res.locals.search = url[0] === 'search'
    res.locals.makePageTitle = makePageTitle
    return next()
  }
}

export default baseController
