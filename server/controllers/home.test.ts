import express from 'express'
import request from 'supertest'
import TokenStore from '../data/tokenStore/redisTokenStore'
import homeRoutes from '../routes/home'

jest.mock('uuid', () => ({
  v4: () => 'f1654ea3-0abb-46eb-860b-654a96edbe20',
}))
jest.mock('@ministryofjustice/hmpps-audit-client')
jest.mock('../data/deliusClient')
jest.mock('../data/masApiClient')
jest.mock('../data/tokenStore/redisTokenStore')
jest.mock('../data/hmppsAuthClient', () => {
  return jest.fn().mockImplementation(() => {
    return {
      getSystemClientToken: jest.fn().mockImplementation(() => Promise.resolve('token-1')),
    }
  })
})

const token = { access_token: 'token-1', expires_in: 300 }
const tokenStore = new TokenStore(null) as jest.Mocked<TokenStore>
// const crn = 'X000001'
// const url = 'manage-people-on-probation-dev.hmpps.service.justice.gov.uk'
// const res = mockAppResponse({ flags: { enableDeliusClient: true } })
// const renderSpy = jest.spyOn(res, 'render')
// const hmppsAuthClient = new HmppsAuthClient(null) as jest.Mocked<HmppsAuthClient>
tokenStore.getToken.mockResolvedValue(token.access_token)
// const mockEnforcementContacts = [{ id: '3', appointmentType: 'Enforcement' }]

describe('homeController', () => {
  // describe('getHome', () => {
  //   const req = httpMocks.createRequest({
  //     params: {
  //       crn,
  //     },
  //     url,
  //     host: 'manage-people-on-probation-dev.hmpps.service.justice.gov.uk',
  //   })
  //   const originalEnv = process.env.NODE_ENV
  //   const { upcomingAppointments, appointmentsRequiringOutcome } = mockHomepage
  //   let spy: jest.SpyInstance
  //   let masSpy: jest.SpyInstance

  //   const expectedHomePageLinks = {
  //     delius_link: config.delius.link,
  //     oasys_link: config.oaSys.link,
  //     interventions_link: config.interventions.link,
  //     recall_link: config.recall.link,
  //     cas1_link: config.cas1.link,
  //     cas3_link: config.cas3.link,
  //     caval_link: config.caval.link,
  //     epf2_link: config.epf2.link,
  //   }

  //   const expectHomePageToBeRendered = (
  //     render: jest.SpyInstance,
  //     values: {
  //       upcomingAppointments: unknown
  //       appointmentsRequiringOutcome: unknown
  //       appointmentsRequiringOutcomeCount: unknown
  //       enforcementActions: unknown
  //       url: string
  //       appointmentsTimeoutError?: unknown
  //       enforcementTimeoutError?: unknown
  //     },
  //   ) => {
  //     expect(render).toHaveBeenCalledWith('pages/homepage/homepage', {
  //       ...values,
  //       appointmentsTimeoutError: values.appointmentsTimeoutError,
  //       enforcementTimeoutError: values.enforcementTimeoutError,
  //       ...expectedHomePageLinks,
  //     })
  //   }

  //   beforeEach(async () => {
  //     jest.resetAllMocks()
  //     jest.resetModules()
  //     spy = jest.spyOn(DeliusClient.prototype, 'getHomepage').mockImplementation(() => Promise.resolve(mockHomepage))
  //     masSpy = jest.spyOn(MasApiClient.prototype, 'getEnforcementContacts').mockImplementation(() =>
  //       Promise.resolve({
  //         enforcementContacts: mockHomepage.enforcementContacts,
  //         size: 1,
  //         page: 0,
  //         totalResults: 1,
  //         totalPages: 1,
  //       }),
  //     )
  //     await controllers.home.getHome(hmppsAuthClient)(req, res)
  //   })
  //   afterEach(() => {
  //     process.env.NODE_ENV = originalEnv
  //     jest.resetModules()
  //   })
  //   describe('development', () => {
  //     beforeEach(async () => {
  //       process.env.NODE_ENV = 'development'
  //       jest.resetModules()
  //     })

  //     it('should render the home page with the esupervision link', () => {
  //       checkSendAuditMessage(res, 'VIEW_MAS_HOME', res.locals.user.username, SubjectType.USER)
  //       expectHomePageToBeRendered(renderSpy, {
  //         upcomingAppointments,
  //         appointmentsRequiringOutcome,
  //         appointmentsRequiringOutcomeCount: 21,
  //         enforcementActions: [mockHomepage.enforcementContacts[0]],
  //         url,
  //         appointmentsTimeoutError: mockHomepage.timeoutError,
  //         enforcementTimeoutError: undefined,
  //       })
  //     })
  //     it('should request the homepage data from the api', () => {
  //       expect(spy).toHaveBeenCalledWith(res.locals.user.username)
  //       expect(masSpy).toHaveBeenCalled()
  //     })
  //   })
  //   describe('production', () => {
  //     const mockReq = httpMocks.createRequest({
  //       params: {
  //         crn,
  //       },
  //       url,
  //       host: 'manage-people-on-probation.hmpps.service.justice.gov.uk',
  //     })
  //     beforeEach(async () => {
  //       process.env.NODE_ENV = 'production'
  //       spy = jest.spyOn(DeliusClient.prototype, 'getHomepage').mockImplementation(() => Promise.resolve(mockHomepage))
  //     })
  //     it('should render the page with no esupervision link', async () => {
  //       masSpy = jest.spyOn(MasApiClient.prototype, 'getEnforcementContacts').mockImplementation(() =>
  //         Promise.resolve({
  //           enforcementContacts: mockHomepage.enforcementContacts,
  //           size: 1,
  //           page: 0,
  //           totalResults: 1,
  //           totalPages: 1,
  //         }),
  //       )
  //       await controllers.home.getHome(hmppsAuthClient)(mockReq, res)
  //       expectHomePageToBeRendered(renderSpy, {
  //         upcomingAppointments,
  //         appointmentsRequiringOutcome,
  //         appointmentsRequiringOutcomeCount: 21,
  //         enforcementActions: [mockHomepage.enforcementContacts[0]],
  //         url,
  //         appointmentsTimeoutError: mockHomepage.timeoutError,
  //         enforcementTimeoutError: undefined,
  //       })
  //     })
  //   })

  //   describe('feature flag disabled', () => {
  //     it('should use the legacy homepage controller when enableDeliusClient is false', async () => {
  //       const resWithLegacyFlag = mockAppResponse({ flags: { enableDeliusClient: false } })
  //       const legacyHandler = jest.fn().mockResolvedValue(undefined)
  //       const getHomeOldSpy = jest.spyOn(controllers.home, 'getHomeOld').mockReturnValue(legacyHandler as any)

  //       await controllers.home.getHome(hmppsAuthClient)(req, resWithLegacyFlag)

  //       expect(getHomeOldSpy).toHaveBeenCalledWith(hmppsAuthClient)
  //       expect(legacyHandler).toHaveBeenCalledWith(req, resWithLegacyFlag)
  //       getHomeOldSpy.mockRestore()
  //     })
  //   })

  //   describe('enforcement actions overview', () => {
  //     it('should pass enforcement actions', async () => {
  //       const resWithEnforcementFlag = mockAppResponse({
  //         flags: { enableDeliusClient: true },
  //       })
  //       const renderSpyWithEnforcement = jest.spyOn(resWithEnforcementFlag, 'render')
  //       jest.spyOn(DeliusClient.prototype, 'getHomepage').mockResolvedValue(mockHomepage)
  //       jest.spyOn(MasApiClient.prototype, 'getEnforcementContacts').mockResolvedValue({
  //         enforcementContacts: mockHomepage.enforcementContacts,
  //       } as any)

  //       await controllers.home.getHome(hmppsAuthClient)(req, resWithEnforcementFlag)

  //       expect(renderSpyWithEnforcement).toHaveBeenCalledWith(
  //         'pages/homepage/homepage',
  //         expect.objectContaining({
  //           enforcementActions: [mockHomepage.enforcementContacts[0]],
  //         }),
  //       )
  //     })

  //     it('should handle pagination for enforcement actions', async () => {
  //       const resWithEnforcementFlag = mockAppResponse({
  //         flags: { enableDeliusClient: true },
  //       })
  //       const reqWithPage = httpMocks.createRequest({
  //         params: { crn },
  //         query: { page: '2' },
  //         url: `${url}?page=2`,
  //         host: 'manage-people-on-probation-dev.hmpps.service.justice.gov.uk',
  //       })
  //       const renderSpyWithEnforcement = jest.spyOn(resWithEnforcementFlag, 'render')
  //       jest.spyOn(DeliusClient.prototype, 'getHomepage').mockResolvedValue(mockHomepage)
  //       const masSpyPagination = jest.spyOn(MasApiClient.prototype, 'getEnforcementContacts').mockResolvedValue({
  //         enforcementContacts: mockHomepage.enforcementContacts,
  //       } as any)

  //       await controllers.home.getHome(hmppsAuthClient)(reqWithPage, resWithEnforcementFlag)

  //       expect(masSpyPagination).toHaveBeenCalledWith(
  //         resWithEnforcementFlag.locals.user.username,
  //         '1',
  //         true,
  //         undefined,
  //         undefined,
  //         undefined,
  //         undefined,
  //         undefined,
  //         { enableDeliusClient: true },
  //       )
  //       expect(renderSpyWithEnforcement).toHaveBeenCalledWith(
  //         'pages/homepage/homepage',
  //         expect.objectContaining({
  //           enforcementActions: [mockHomepage.enforcementContacts[0]],
  //         }),
  //       )
  //     })
  //   })

  //   describe('getHomeOld', () => {
  //     const mockAppointments = [{ id: '1', type: 'Appointment' }]
  //     const mockOutcomes = [{ id: '2', type: 'Outcome', startDateTime: '2025-09-17T09:00:00Z' }]

  //     beforeEach(() => {
  //       jest.spyOn(MasApiClient.prototype, 'getUserAppointments').mockResolvedValue({
  //         appointments: mockAppointments,
  //         outcomes: mockOutcomes,
  //         totalAppointments: 1,
  //         totalOutcomes: 1,
  //       } as any)
  //       jest.spyOn(MasApiClient.prototype, 'getUserAppointmentsV2').mockResolvedValue({
  //         appointments: mockAppointments,
  //         outcomes: mockOutcomes,
  //         totalAppointments: 1,
  //         totalOutcomes: 1,
  //       } as any)
  //       jest.spyOn(MasApiClient.prototype, 'getEnforcementContacts').mockResolvedValue({
  //         enforcementContacts: mockEnforcementContacts,
  //       } as any)
  //     })

  //     it('should render legacy home page with correct data', async () => {
  //       const resOld = mockAppResponse({ flags: { enableDeliusClient: false } })
  //       const renderSpyOld = jest.spyOn(resOld, 'render')

  //       await controllers.home.getHomeOld(hmppsAuthClient)(req, resOld)

  //       expect(renderSpyOld).toHaveBeenCalledWith(
  //         'pages/homepage-old/homepage',
  //         expect.objectContaining({
  //           appointments: mockAppointments,
  //           outcomes: mockOutcomes,
  //           totalAppointments: 1,
  //           totalOutcomes: 1,
  //           enforcementActions: mockEnforcementContacts,
  //         }),
  //       )
  //     })

  //     it('should render legacy home page with enforcement actions', async () => {
  //       const resOld = mockAppResponse({
  //         flags: { enableDeliusClient: false },
  //       })
  //       const renderSpyOld = jest.spyOn(resOld, 'render')

  //       await controllers.home.getHomeOld(hmppsAuthClient)(req, resOld)

  //       expect(renderSpyOld).toHaveBeenCalledWith(
  //         'pages/homepage-old/homepage',
  //         expect.objectContaining({
  //           enforcementActions: mockEnforcementContacts,
  //         }),
  //       )
  //     })

  //     it('should handle pagination in getHomeOld', async () => {
  //       const resOld = mockAppResponse({
  //         flags: { enableDeliusClient: false },
  //       })
  //       const reqWithPage = httpMocks.createRequest({
  //         query: { page: '3' },
  //         url: `${url}?page=3`,
  //         host: 'manage-people-on-probation-dev.hmpps.service.justice.gov.uk',
  //       })
  //       const masSpyOldPagination = jest.spyOn(MasApiClient.prototype, 'getEnforcementContacts')

  //       await controllers.home.getHomeOld(hmppsAuthClient)(reqWithPage, resOld)

  //       expect(masSpyOldPagination).toHaveBeenCalledWith(
  //         resOld.locals.user.username,
  //         '2',
  //         true,
  //         undefined,
  //         undefined,
  //         undefined,
  //         undefined,
  //         undefined,
  //         { enableDeliusClient: false },
  //       )
  //     })

  //     it('should render empty collections and both timeout messages when legacy APIs time out', async () => {
  //       const resOld = mockAppResponse({ flags: { enableDeliusClient: false } })
  //       const renderSpyOld = jest.spyOn(resOld, 'render')

  //       const appointmentsTimeoutError = 'Unable to retrieve appointments'
  //       const enforcementTimeoutError = 'Unable to retrieve enforcement actions'

  //       jest.spyOn(MasApiClient.prototype, 'getUserAppointments').mockResolvedValue({
  //         appointments: undefined,
  //         outcomes: undefined,
  //         totalAppointments: 0,
  //         totalOutcomes: 0,
  //         timeoutError: appointmentsTimeoutError,
  //       } as any)

  //       jest.spyOn(MasApiClient.prototype, 'getEnforcementContacts').mockResolvedValue({
  //         enforcementContacts: undefined,
  //         timeoutError: enforcementTimeoutError,
  //       } as any)

  //       await controllers.home.getHomeOld(hmppsAuthClient)(req, resOld)

  //       expect(renderSpyOld).toHaveBeenCalledWith(
  //         'pages/homepage-old/homepage',
  //         expect.objectContaining({
  //           appointments: [],
  //           outcomes: [],
  //           enforcementActions: [],
  //           totalAppointments: 0,
  //           totalOutcomes: 0,
  //           appointmentsTimeoutError,
  //           enforcementTimeoutError,
  //         }),
  //       )
  //     })

  //     it('should not call getUserAppointments and should render empty collections when disableUserAppointments is set', async () => {
  //       const resOld = mockAppResponse({ flags: { enableDeliusClient: false, disableUserAppointments: true } })
  //       const renderSpyOld = jest.spyOn(resOld, 'render')
  //       const getUserAppointmentsSpy = jest.spyOn(MasApiClient.prototype, 'getUserAppointments')

  //       await controllers.home.getHomeOld(hmppsAuthClient)(req, resOld)

  //       expect(getUserAppointmentsSpy).not.toHaveBeenCalled()
  //       expect(renderSpyOld).toHaveBeenCalledWith(
  //         'pages/homepage-old/homepage',
  //         expect.objectContaining({
  //           appointments: [],
  //           outcomes: [],
  //           totalAppointments: 0,
  //           totalOutcomes: 0,
  //           disableUserAppointments: true,
  //         }),
  //       )
  //     })

  //     it('should not call getEnforcementContacts and should render empty enforcement actions when disableEnforcementContacts is set', async () => {
  //       const resOld = mockAppResponse({ flags: { enableDeliusClient: false, disableEnforcementContacts: true } })
  //       const renderSpyOld = jest.spyOn(resOld, 'render')
  //       const getEnforcementContactsSpy = jest.spyOn(MasApiClient.prototype, 'getEnforcementContacts')
  //       getEnforcementContactsSpy.mockClear()

  //       await controllers.home.getHomeOld(hmppsAuthClient)(req, resOld)

  //       expect(getEnforcementContactsSpy).not.toHaveBeenCalled()
  //       expect(renderSpyOld).toHaveBeenCalledWith(
  //         'pages/homepage-old/homepage',
  //         expect.objectContaining({
  //           enforcementActions: [],
  //           disableEnforcementContacts: true,
  //         }),
  //       )
  //     })

  //     it('should call getUserAppointmentsV2 with 2 year limit if enableHomepageAPIV2 flag is true but enable3MonthsOutcomes is false', async () => {
  //       const resOld = mockAppResponse({ flags: { enableHomePageV2API: true, enable3MonthsOutcomes: false } })
  //       const getUserAppointmentsV2Spy = jest.spyOn(MasApiClient.prototype, 'getUserAppointmentsV2')

  //       await controllers.home.getHomeOld(hmppsAuthClient)(req, resOld)

  //       expect(getUserAppointmentsV2Spy).toHaveBeenCalledWith(
  //         resOld.locals.user.username,
  //         DateTime.now().setZone('Europe/London').startOf('day').minus({ years: 2 }).toFormat('yyyy-MM-dd'),
  //       )
  //     })

  //     it('should call getUserAppointmentsV2 with 3 month limit if enableHomepageAPIV2 flag is true and enable3MonthsOutcomes is true', async () => {
  //       const resOld = mockAppResponse({ flags: { enableHomePageV2API: true, enable3MonthsOutcomes: true } })
  //       const getUserAppointmentsV2Spy = jest.spyOn(MasApiClient.prototype, 'getUserAppointmentsV2')

  //       await controllers.home.getHomeOld(hmppsAuthClient)(req, resOld)

  //       expect(getUserAppointmentsV2Spy).toHaveBeenCalledWith(
  //         resOld.locals.user.username,
  //         DateTime.now().setZone('Europe/London').startOf('day').minus({ months: 3 }).toFormat('yyyy-MM-dd'),
  //       )
  //     })
  //   })

  describe('GET /sentry-test-error', () => {
    it('should throw an error and return 500', async () => {
      const app = express()
      const router = express.Router()

      // minimal services mock
      const services = {
        hmppsAuthClient: {},
      } as any

      homeRoutes(router, services)
      app.use(router)

      // basic error handler so Express returns 500 instead of crashing
      app.use((err: any, _req: any, response: any, _next: any) => {
        response.status(500).json({ message: err.message })
      })

      const response = await request(app).get('/sentry-test-error')

      expect(response.status).toBe(500)
      expect(response.body.message).toBe('Sentry alert test (Express) - ignore')
    })
  })
})
