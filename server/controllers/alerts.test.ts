import httpMocks from 'node-mocks-http'
import getPaginationLinks from '@ministryofjustice/probation-search-frontend/utils/pagination'
import { addParameters } from '@ministryofjustice/probation-search-frontend/utils/url'
import controllers from '.'
import MasApiClient from '../data/masApiClient'
import HmppsAuthClient from '../data/hmppsAuthClient'
import TokenStore from '../data/tokenStore/redisTokenStore'
import ArnsApiClient from '../data/arnsApiClient'
import { mockAppResponse } from './mocks'
import { defaultUser } from './mocks/alerts'
// import { apiErrors } from '../properties'
// import { UserAlerts } from '../models/Alerts'
// import logger from '../../logger'
import { checkSendAuditMessage } from './testutils'
import { SubjectType } from '../middleware/sendAuditMessage'
// import { RiskFlag } from '../data/model/risk'
import { toRoshWidget } from '../utils'
// import { RiskRoshScoreMap } from './alerts'
// import { ErrorSummary } from '../data/model/common'

jest.mock('../data/masApiClient')
jest.mock('../data/arnsApiClient')
jest.mock('@ministryofjustice/hmpps-audit-client')

jest.mock('../utils', () => {
  const actualUtils = jest.requireActual('../utils')
  return {
    ...actualUtils,
    toRoshWidget: jest.fn(),
  }
})

const toRoshWidgetSpy = toRoshWidget as jest.MockedFunction<typeof toRoshWidget>

jest.mock('../data/hmppsAuthClient', () => {
  return jest.fn().mockImplementation(() => {
    return {
      getSystemClientToken: jest.fn().mockImplementation(() => Promise.resolve('token-alerts')),
    }
  })
})
jest.mock('../data/tokenStore/redisTokenStore')

const mockRoshWidget = {
  overallRisk: 'HIGH',
  assessedOn: '2025-11-19',
  risks: [{ riskTo: 'General Public', community: ['HIGH'], custody: ['MEDIUM'] }],
} as any

// const defaultPagination = {
//   from: '1',
//   items: [
//     {
//       current: true,
//       href: 'undefined://undefined/alerts?page=1',
//       number: 1,
//     },
//   ],
//   to: '2',
//   total: '2',
// }

const mockUserAlertsWithCrn = {
  content: [
    {
      id: 1,
      crn: 'X123456',
      type: { description: 'Mock Type', editable: true },
      name: { forename: 'Mock', middleName: '', surname: 'Case' },
      date: '2025-10-26',
      officer: { name: { forename: 'Mock', middleName: '', surname: 'Officer' }, code: 'MO01' },
    },
    {
      id: 2,
      crn: 'Y789012',
      type: { description: 'Another Type', editable: true },
      name: { forename: 'Another', middleName: '', surname: 'Case' },
      date: '2025-10-25',
      officer: { name: { forename: 'Mock', middleName: '', surname: 'Officer' }, code: 'MO01' },
    },
  ],
  totalResults: 2,
  totalPages: 1,
  page: 0,
  size: 10,
}

// const mockRiskFlags: RiskFlag[] = [
//   {
//     id: 2500794874,
//     description: 'Risk to Children',
//     level: 'HIGH',
//     riskNotes: [],
//     nextReviewDate: '2026-09-09',
//     mostRecentReviewDate: '2026-06-09',
//     createdDate: '2025-03-04',
//     createdBy: { forename: 'Assessment Summary', surname: 'Service' },
//     removed: false,
//     removalHistory: [],
//   },
//   {
//     id: 2500794878,
//     description: 'Risk to Staff',
//     level: 'HIGH',
//     riskNotes: [],
//     nextReviewDate: '2026-12-09',
//     mostRecentReviewDate: '2026-06-09',
//     createdDate: '2025-03-04',
//     createdBy: { forename: 'Assessment Summary', surname: 'Service' },
//     removed: false,
//     removalHistory: [],
//   },
//   {
//     id: 2500729791,
//     description: 'Medium RoSH',
//     level: 'MEDIUM',
//     riskNotes: [],
//     nextReviewDate: '2025-03-24',
//     createdDate: '2024-09-24',
//     createdBy: { forename: 'Assessment Summary', surname: 'Service' },
//     removed: false,
//     removalHistory: [],
//   },
//   {
//     id: 2500794875,
//     description: 'Risk to Known Adult',
//     level: 'MEDIUM',
//     nextReviewDate: '2026-12-09',
//     mostRecentReviewDate: '2026-06-09',
//     createdDate: '2025-03-04',
//     createdBy: { forename: 'Assessment Summary', surname: 'Service' },
//     removed: false,
//     removalHistory: [],
//   },
//   {
//     id: 2500794876,
//     description: 'Risk to Prisoner',
//     nextReviewDate: '2026-12-09',
//     mostRecentReviewDate: '2026-06-09',
//     createdDate: '2025-03-04',
//     createdBy: { forename: 'Assessment Summary', surname: 'Service' },
//     removed: false,
//     removalHistory: [],
//   },
//   {
//     id: 2500794877,
//     description: 'Risk to Public',
//     level: 'MEDIUM',
//     nextReviewDate: '2026-12-09',
//     mostRecentReviewDate: '2026-06-09',
//     createdDate: '2025-03-04',
//     createdBy: { forename: 'Assessment Summary', surname: 'Service' },
//     removed: false,
//     removalHistory: [],
//   },
// ]

// const mockPersonRiskFlagsResponse: PersonRiskFlags = {
//   personSummary: {} as PersonSummary,
//   opd: {} as Opd,
//   mappa: {} as Mappa,
//   riskFlags: mockRiskFlags,
//   removedRiskFlags: [],
// }

const mockRisksData = {
  summary: {
    overallRiskLevel: 'LOW',
  },
  assessedOn: '2025-11-19',
} as any

const tokenStore = new TokenStore(null) as jest.Mocked<TokenStore>
const hmppsAuthClient = new HmppsAuthClient(null) as jest.Mocked<HmppsAuthClient>
tokenStore.getToken.mockResolvedValue('token-alerts')

const getUserAlertsSpy = jest
  .spyOn(MasApiClient.prototype, 'getUserAlerts')
  .mockImplementation(() => Promise.resolve(mockUserAlertsWithCrn))
jest
  .spyOn(MasApiClient.prototype, 'getUserAlertNote')
  .mockImplementation(() => Promise.resolve(mockUserAlertsWithCrn.content[0]))
// const clearAlertsSpy = jest
//   .spyOn(MasApiClient.prototype, 'clearAlerts')
//   .mockImplementation(() => Promise.resolve(mockClearAlertsSuccess)) // Use imported mock
const getRisksSpy = jest.spyOn(ArnsApiClient.prototype, 'getRisks')
// const getPersonRiskFlagsSpy = jest.spyOn(MasApiClient.prototype, 'getPersonRiskFlags')

// const url = '/practitioner/USER1/alerts'

describe('alertsController', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    getRisksSpy.mockImplementation(() => Promise.resolve(mockRisksData))
    toRoshWidgetSpy.mockClear()
    toRoshWidgetSpy.mockReturnValue(mockRoshWidget)
    getUserAlertsSpy.mockResolvedValue(mockUserAlertsWithCrn)
  })

  describe('getAlerts', () => {
    describe('pagination tests', () => {
      const res = mockAppResponse()
      const renderSpy = jest.spyOn(res, 'render')
      const next = jest.fn()

      it('should call getUserAlerts with default page 0 and default sort params, and render the page (Risk Enabled)', async () => {
        const req = httpMocks.createRequest({ query: {}, url: '/alerts' })
        res.locals.user = defaultUser
        // Explicitly enable the flag for this test to expect populated risk data
        res.locals.flags = { enableRiskOnAlertsDashboard: true }

        await controllers.alerts.getAlerts(hmppsAuthClient)(req, res, next)

        expect(getUserAlertsSpy).toHaveBeenCalledWith(0, 'DATE_AND_TIME', 'desc', { enableRiskOnAlertsDashboard: true })
        expect(getRisksSpy).toHaveBeenCalledWith('X123456')
        expect(toRoshWidgetSpy).toHaveBeenCalledWith(mockRisksData)

        const expectedCrnToRiskWidgetMap = {
          X123456: mockRoshWidget,
          Y789012: mockRoshWidget,
        }

        expect(renderSpy).toHaveBeenCalledWith('pages/practitioner/alerts', {
          alertsData: mockUserAlertsWithCrn,
          crnToRiskWidgetMap: expectedCrnToRiskWidgetMap, // Should be populated
          pagination: getPaginationLinks(
            1,
            mockUserAlertsWithCrn.totalPages,
            mockUserAlertsWithCrn.totalResults,
            page => addParameters(req, { page: page.toString() }),
            mockUserAlertsWithCrn.size,
          ),
          sortedBy: 'date_and_time.desc',
          url: encodeURIComponent('/alerts'),
          risksErrors: [],
          note: false,
        })
        checkSendAuditMessage(res, 'VIEW_MAS_ALERT', res.locals.user.username, SubjectType.USER)
      })

      // it('should call getUserAlerts with custom page number and sort params, and build query string (Risk Enabled)', async () => {
      //   const req = httpMocks.createRequest({
      //     query: { page: '5', sortBy: 'SURNAME.desc' },
      //     url: '/alerts',
      //   })
      //   res.locals.user = defaultUser
      //   // Explicitly enable the flag for this test to expect populated risk data
      //   res.locals.flags = { enableRiskOnAlertsDashboard: true }

      //   await controllers.alerts.getAlerts(hmppsAuthClient)(req, res, next)

      //   expect(getUserAlertsSpy).toHaveBeenCalledWith(4, 'SURNAME', 'desc', { enableRiskOnAlertsDashboard: true })
      //   expect(getRisksSpy).toHaveBeenCalledWith('X123456')
      //   expect(toRoshWidgetSpy).toHaveBeenCalledWith(mockRisksData)

      //   const expectedCrnToRiskWidgetMap = {
      //     X123456: mockRoshWidget,
      //     Y789012: mockRoshWidget,
      //   }

      //   expect(renderSpy).toHaveBeenCalledWith('pages/practitioner/alerts', {
      //     alertsData: mockUserAlertsWithCrn,
      //     crnToRiskWidgetMap: expectedCrnToRiskWidgetMap, // Should be populated
      //     pagination: getPaginationLinks(
      //       5,
      //       mockUserAlertsWithCrn.totalPages,
      //       mockUserAlertsWithCrn.totalResults,
      //       page => addParameters(req, { page: page.toString() }),
      //       mockUserAlertsWithCrn.size,
      //     ),
      //     sortedBy: 'SURNAME.desc',
      //     url: encodeURIComponent('/alerts'),
      //     risksErrors: [],
      //     note: false,
      //   })
      // })
    })

    //   describe('risks on alerts feature flag is enabled', () => {
    //     const res = mockAppResponse()
    //     const req = httpMocks.createRequest({ query: {}, url })
    //     const renderSpy = jest.spyOn(res, 'render')

    //     it('should render the alerts page when risks api request returns a 500 error', async () => {
    //       const errorResponse = { status: 500, statusCode: 500, errors: [{ text: apiErrors.risks }] }
    //       getRisksSpy.mockImplementation(() => Promise.resolve(errorResponse))
    //       await controllers.alerts.getAlerts(hmppsAuthClient)(req, res)
    //       const expectedCrnToRiskWidgetMap = {
    //         X123456: apiErrors.risks,
    //         Y789012: apiErrors.risks,
    //       }
    //       const expectedRiskErrors = [{ text: apiErrors.risks }]
    //       expect(renderSpy).toHaveBeenCalledWith('pages/practitioner/alerts', {
    //         url: encodeURIComponent(url),
    //         alertsData: mockUserAlertsWithCrn,
    //         crnToRiskWidgetMap: expectedCrnToRiskWidgetMap,
    //         risksErrors: expectedRiskErrors,
    //         sortedBy: 'date_and_time.desc',
    //         pagination: defaultPagination,
    //         note: false,
    //       })
    //     })

    //     it('should render the alerts page when risks api request throws an error', async () => {
    //       const loggerSpy = jest.spyOn(logger, 'error')
    //       const expectedCrnToRiskWidgetMap = {}
    //       const mockErrorMessage = 'Mock error message'
    //       getRisksSpy.mockImplementationOnce(() => Promise.reject(new Error(mockErrorMessage)))
    //       await controllers.alerts.getAlerts(hmppsAuthClient)(req, res)
    //       const expectedRiskErrors = [{ text: apiErrors.risks }]
    //       expect(loggerSpy).toHaveBeenCalledWith(mockErrorMessage)
    //       expect(renderSpy).toHaveBeenCalledWith('pages/practitioner/alerts', {
    //         url: encodeURIComponent(url),
    //         alertsData: mockUserAlertsWithCrn,
    //         crnToRiskWidgetMap: expectedCrnToRiskWidgetMap,
    //         risksErrors: expectedRiskErrors,
    //         sortedBy: 'date_and_time.desc',
    //         pagination: defaultPagination,
    //         note: false,
    //       })
    //     })

    //     it('should render the alerts page when no alerts are returned from the api', async () => {
    //       const mockResponse: UserAlerts = {
    //         ...mockUserAlertsWithCrn,
    //         content: [],
    //       }
    //       getUserAlertsSpy.mockImplementationOnce(() => Promise.resolve(mockResponse))
    //       await controllers.alerts.getAlerts(hmppsAuthClient)(req, res)
    //       expect(renderSpy).toHaveBeenCalledWith('pages/practitioner/alerts', {
    //         url: encodeURIComponent(url),
    //         alertsData: mockResponse,
    //         crnToRiskWidgetMap: {},
    //         sortedBy: 'date_and_time.desc',
    //         risksErrors: [],
    //         pagination: defaultPagination,
    //         note: false,
    //       })
    //     })

    //     it('should render the alerts page when alerts are returned from the api', async () => {
    //       await controllers.alerts.getAlerts(hmppsAuthClient)(req, res)
    //       const expectedCrnToRiskWidgetMap = {
    //         X123456: mockRoshWidget,
    //         Y789012: mockRoshWidget,
    //       }
    //       expect(renderSpy).toHaveBeenCalledWith('pages/practitioner/alerts', {
    //         url: encodeURIComponent(url),
    //         alertsData: mockUserAlertsWithCrn,
    //         crnToRiskWidgetMap: expectedCrnToRiskWidgetMap,
    //         sortedBy: 'date_and_time.desc',
    //         risksErrors: [],
    //         pagination: defaultPagination,
    //         note: false,
    //       })
    //     })

    //     it('should render the alerts page if sort params are in url query', async () => {
    //       const sortBy = 'name'
    //       const sortOrder = 'desc'
    //       const mockReq = httpMocks.createRequest({ query: { sortBy, sortOrder }, url })
    //       const expectedCrnToRiskWidgetMap = {
    //         X123456: mockRoshWidget,
    //         Y789012: mockRoshWidget,
    //       }
    //       await controllers.alerts.getAlerts(hmppsAuthClient)(mockReq, res)
    //       expect(renderSpy).toHaveBeenCalledWith('pages/practitioner/alerts', {
    //         url: encodeURIComponent(url),
    //         alertsData: mockUserAlertsWithCrn,
    //         crnToRiskWidgetMap: expectedCrnToRiskWidgetMap,
    //         risksErrors: [],
    //         sortedBy: 'name',
    //         pagination: defaultPagination,
    //         note: false,
    //       })
    //     })
    //   })
    // })
    // describe('enableNDeliusRoshAlertsPage feature flag enabled', () => {
    //   const res = mockAppResponse({ flags: { enableNDeliusRoshAlertsPage: true } })
    //   const renderSpy = jest.spyOn(res, 'render')
    //   const req = httpMocks.createRequest({ query: {}, url })

    //   it('should render the alerts page when person risk flags api request throws an error', async () => {
    //     const loggerSpy = jest.spyOn(logger, 'error')
    //     const expectedRiskRoshScoreMap = {}
    //     const mockErrorMessage = 'Mock error message'
    //     getPersonRiskFlagsSpy.mockImplementationOnce(() => Promise.reject(new Error(mockErrorMessage)))
    //     await controllers.alerts.getAlerts(hmppsAuthClient)(req, res)
    //     const expectedRiskErrors = [{ text: apiErrors.personRiskFlags }]
    //     expect(loggerSpy).toHaveBeenCalledWith(mockErrorMessage)
    //     expect(renderSpy).toHaveBeenCalledWith('pages/practitioner/alerts', {
    //       url: encodeURIComponent(url),
    //       alertsData: mockUserAlertsWithCrn,
    //       riskRoshScoreMap: expectedRiskRoshScoreMap,
    //       risksErrors: expectedRiskErrors,
    //       sortedBy: 'date_and_time.desc',
    //       pagination: defaultPagination,
    //       note: false,
    //     })
    //   })

    //   it('should render the alerts page when person risk flags api request returns a 500 error', async () => {
    //     const expectedRiskRoshScoreMap = {}
    //     const mockErrorResponse: ErrorSummary = { errors: [{ text: '500 error' }] }
    //     getPersonRiskFlagsSpy.mockResolvedValueOnce(mockErrorResponse)
    //     await controllers.alerts.getAlerts(hmppsAuthClient)(req, res)
    //     const expectedRiskErrors = [{ text: '500 error' }]
    //     expect(renderSpy).toHaveBeenCalledWith('pages/practitioner/alerts', {
    //       url: encodeURIComponent(url),
    //       alertsData: mockUserAlertsWithCrn,
    //       riskRoshScoreMap: expectedRiskRoshScoreMap,
    //       risksErrors: expectedRiskErrors,
    //       sortedBy: 'date_and_time.desc',
    //       pagination: defaultPagination,
    //       note: false,
    //     })
    //   })

    //   it('should render the alerts page when alerts are returned from the api', async () => {
    //     getPersonRiskFlagsSpy.mockResolvedValueOnce(mockPersonRiskFlagsResponse)
    //     await controllers.alerts.getAlerts(hmppsAuthClient)(req, res)
    //     const expectedRiskRoshScoreMap: RiskRoshScoreMap = {
    //       X123456: 'MEDIUM',
    //       Y789012: null,
    //     }
    //     expect(renderSpy).toHaveBeenCalledWith('pages/practitioner/alerts', {
    //       url: encodeURIComponent(url),
    //       alertsData: mockUserAlertsWithCrn,
    //       riskRoshScoreMap: expectedRiskRoshScoreMap,
    //       sortedBy: 'date_and_time.desc',
    //       risksErrors: [],
    //       pagination: defaultPagination,
    //       note: false,
    //     })
    //   })
    // })

    // describe('getAlertNote', () => {
    //   const req = httpMocks.createRequest({ query: {}, url, contactId: 0, noteId: 0 })

    //   describe('risks on alerts feature flag is enabled', () => {
    //     const res = mockAppResponse()
    //     const renderSpy = jest.spyOn(res, 'render')
    //     it('should render an alert note page', async () => {
    //       await controllers.alerts.getAlertNote(hmppsAuthClient)(req, res)
    //       const expectedCrnToRiskWidgetMap = {
    //         X123456: mockRoshWidget,
    //       }
    //       expect(renderSpy).toHaveBeenCalledWith('pages/practitioner/alerts', {
    //         url: encodeURIComponent(url),
    //         alertsData: { content: [mockUserAlertsWithCrn.content[0]] },
    //         crnToRiskWidgetMap: expectedCrnToRiskWidgetMap,
    //         sortedBy: 'date_and_time.desc',
    //         risksErrors: [],
    //         note: true,
    //       })
    //       checkSendAuditMessage(res, 'VIEW_MAS_ALERT_NOTE', res.locals.user.username, SubjectType.USER)
    //     })
    //   })

    //   describe('enableNDeliusRoshAlertsPage feature flag enabled', () => {
    //     const res = mockAppResponse({ flags: { enableNDeliusRoshAlertsPage: true } })
    //     const renderSpy = jest.spyOn(res, 'render')

    //     it('should render the alert note page when person risk flags api request throws an error', async () => {
    //       const loggerSpy = jest.spyOn(logger, 'error')
    //       const expectedRiskRoshScoreMap = {}
    //       const mockErrorMessage = 'Mock error message'
    //       getPersonRiskFlagsSpy.mockImplementationOnce(() => Promise.reject(new Error(mockErrorMessage)))
    //       await controllers.alerts.getAlertNote(hmppsAuthClient)(req, res)
    //       const expectedRiskErrors = [{ text: apiErrors.personRiskFlags }]
    //       expect(loggerSpy).toHaveBeenCalledWith(mockErrorMessage)
    //       expect(renderSpy).toHaveBeenCalledWith('pages/practitioner/alerts', {
    //         url: encodeURIComponent(url),
    //         alertsData: { content: [mockUserAlertsWithCrn.content[0]] },
    //         riskRoshScoreMap: expectedRiskRoshScoreMap,
    //         sortedBy: 'date_and_time.desc',
    //         risksErrors: expectedRiskErrors,
    //         note: true,
    //       })
    //     })

    //     it('should render the alert note page when alerts are returned from the api', async () => {
    //       getPersonRiskFlagsSpy.mockResolvedValueOnce(mockPersonRiskFlagsResponse)
    //       await controllers.alerts.getAlertNote(hmppsAuthClient)(req, res)
    //       const expectedRiskRoshScoreMap: RiskRoshScoreMap = {
    //         X123456: 'MEDIUM',
    //       }
    //       expect(renderSpy).toHaveBeenCalledWith('pages/practitioner/alerts', {
    //         url: encodeURIComponent(url),
    //         alertsData: { content: [mockUserAlertsWithCrn.content[0]] },
    //         riskRoshScoreMap: expectedRiskRoshScoreMap,
    //         sortedBy: 'date_and_time.desc',
    //         risksErrors: [],
    //         note: true,
    //       })
    //     })
    //   })
    // })

    // describe('clearSelectedAlerts', () => {
    //   const res = mockAppResponse()
    //   const nextSpy = jest.fn()

    //   it('should call clearAlerts with a single selected alert and return success', async () => {
    //     const req = httpMocks.createRequest({
    //       method: 'POST',
    //       body: { selectedAlerts: '123' },
    //       url: '/alerts/clear',
    //       query: { page: '1' },
    //     })
    //     res.locals.user = defaultUser
    //     res.locals.flags = {}
    //     clearAlertsSpy.mockResolvedValueOnce({ success: true, clearedCount: 1 })
    //     await controllers.alerts.clearSelectedAlerts(hmppsAuthClient)(req, res, nextSpy)
    //     expect(clearAlertsSpy).toHaveBeenCalledWith([123])
    //     expect(res.locals.alertsCleared).toEqual({ error: false, message: `You've cleared 1 alert.` })
    //     expect(req.query.page).toBeUndefined()
    //     expect(req.url).toBe('/alerts')
    //     expect(nextSpy).toHaveBeenCalled()
    //     checkSendAuditMessage(res, 'EDIT_MAS_CLEAR_ALERT', res.locals.user.username, SubjectType.USER)
    //   })

    //   it('should call clearAlerts with multiple selected alerts and return success', async () => {
    //     const req = httpMocks.createRequest({
    //       method: 'POST',
    //       body: { selectedAlerts: ['456', '789'] },
    //       url: '/alerts/clear',
    //       query: { page: '2' },
    //     })
    //     res.locals.user = defaultUser
    //     res.locals.flags = {}
    //     clearAlertsSpy.mockResolvedValueOnce({ success: true, clearedCount: 2 })
    //     await controllers.alerts.clearSelectedAlerts(hmppsAuthClient)(req, res, nextSpy)
    //     expect(clearAlertsSpy).toHaveBeenCalledWith([456, 789])
    //     expect(res.locals.alertsCleared).toEqual({ error: false, message: `You've cleared 2 alerts.` })
    //     expect(req.query.page).toBeUndefined()
    //     expect(req.url).toBe('/alerts')
    //     expect(nextSpy).toHaveBeenCalled()
    //   })

    //   it('should return an error and call next if no alerts are selected (Error Path)', async () => {
    //     const reqEmpty = httpMocks.createRequest({ method: 'POST', body: { selectedAlerts: [] }, url: '/alerts/clear' })
    //     res.locals.user = defaultUser
    //     res.locals.flags = {}
    //     await controllers.alerts.clearSelectedAlerts(hmppsAuthClient)(reqEmpty, res, nextSpy)
    //     expect(res.locals.alertsCleared).toEqual({ error: true, message: `Select an alert to clear it.` })
    //     expect(clearAlertsSpy).not.toHaveBeenCalled()
    //     expect(nextSpy).toHaveBeenCalledTimes(1)
    //     nextSpy.mockClear()
    //     const reqMissing = httpMocks.createRequest({ method: 'POST', body: {}, url: '/alerts/clear' })
    //     await controllers.alerts.clearSelectedAlerts(hmppsAuthClient)(reqMissing, res, nextSpy)
    //     expect(res.locals.alertsCleared).toEqual({ error: true, message: `Select an alert to clear it.` })
    //     expect(clearAlertsSpy).not.toHaveBeenCalled()
    //     expect(nextSpy).toHaveBeenCalledTimes(1)
    //   })
  })
})
