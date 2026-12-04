import httpMocks from 'node-mocks-http'
import { DateTime } from 'luxon'
import { v4 as uuidv4 } from 'uuid'
import controllers from '.'
import HmppsAuthClient from '../data/hmppsAuthClient'
import TokenStore from '../data/tokenStore/redisTokenStore'
import MasApiClient from '../data/masApiClient'
import ArnsApiClient from '../data/arnsApiClient'
import { existsInEMDI } from '../middleware/existsInEMDI'
import { getCheckinEligibility } from '../utils/getCheckinEligibility'
import { getUpcomingCheckinDetails } from '../utils/getUpcomingCheckinDetails'
import {
  EsupervisionUpcomingQuestionsResponse,
  OffenderCheckinsByCRNResponse,
  OffenderEligibility,
} from '../data/model/esupervision'
import { hasLocationMonitoring } from '../middleware/checkLocationMonitoring'
import {
  mockAppResponse,
  mockTierCalculation,
  mockPredictors,
  mockRisks,
  mockSanIndicatorResponse,
  mockRiskData,
} from './mocks'
import { Overview } from '../data/model/overview'
import { Needs } from '../data/model/risk'
import { checkAuditMessage } from './testutils'
import {
  AddressType,
  Circumstances,
  Disabilities,
  Name,
  PersonalContact,
  PersonalDetails,
  Provisions,
  Document,
  Contact,
} from '../data/model/personalDetails'
import { PersonalDetailsSession } from '../models/Data'
import { ProbationPractitioner } from '../models/CaseDetail'
import { getThroughcareRows } from '../utils/throughcare'
import { SummaryListRow } from '../@types'
import { Prisoner } from '../data/prisonerSearchApiClient'
import { Sentence } from '../data/model/sentenceDetails'

jest.mock('../data/masApiClient')
jest.mock('../data/tokenStore/redisTokenStore')
jest.mock('@ministryofjustice/hmpps-audit-client')
jest.mock('uuid', () => ({
  v4: jest.fn(() => 'f1654ea3-0abb-46eb-860b-654a96edbe20'),
}))

const mockMiddlewareFn = jest.fn()

jest.mock('../middleware', () => {
  const actualMiddleware = jest.requireActual('../middleware')
  return {
    ...actualMiddleware,
    getSentences: jest.fn(() => mockMiddlewareFn),
  }
})

jest.mock('../data/hmppsAuthClient', () => {
  return jest.fn().mockImplementation(() => {
    return {
      getSystemClientToken: jest.fn().mockImplementation(() => Promise.resolve('token-1')),
    }
  })
})
jest.mock('../data/eSupervisionClient')
jest.mock('../middleware/existsInEMDI')
jest.mock('../middleware/checkLocationMonitoring')
jest.mock('../utils/throughcare')
jest.mock('../utils/getCheckinEligibility')
jest.mock('../utils/getUpcomingCheckinDetails')

const token = { access_token: 'token-1', expires_in: 300 }
const tokenStore = new TokenStore(null) as jest.Mocked<TokenStore>
const crn = 'X000001'
const mockOverview = {} as Overview
const mockNeeds = {} as Needs

const overview: PersonalDetails = {
  name: {
    forename: 'Caroline',
    surname: 'Wolff',
  },
  crn,
  contacts: [] as PersonalContact[],
  otherAddressCount: 0,
  previousAddressCount: 0,
  preferredGender: 'male',
  dateOfBirth: '1979-08-18',
  aliases: [] as Name[],
  circumstances: {} as Circumstances,
  disabilities: {} as Disabilities,
  provisions: {} as Provisions,
  sex: 'male',
  documents: [] as Document[],
  addressTypes: [] as AddressType[],
  staffContacts: [] as Contact[],
}

const mockPractitioner: ProbationPractitioner = {
  code: '',
  name: { forename: '', surname: '' },
  provider: { code: '', name: '' },
  team: { code: '', description: '' },
  unallocated: false,
  username: '',
}

const mockPersonalDetails: PersonalDetailsSession = {
  overview,
  sentencePlan: {
    lastUpdatedDate: '',
    showLink: false,
    showText: false,
  },
  risks: mockRisks,
  tierCalculation: mockTierCalculation,
  predictors: mockPredictors,
  riskData: mockRiskData,
}
// Dates are relative to today so the 3 month outcomes filter keeps the last two regardless of when the tests run
const daysAgo = (days: number) => DateTime.now().minus({ days }).toISODate()
const mockOverdueOutcomesResponse = {
  content: [{ date: '2025-01-03' }, { date: daysAgo(30) }, { date: daysAgo(10) }],
}

const getOverviewSpy = jest
  .spyOn(MasApiClient.prototype, 'getOverview')
  .mockImplementation(() => Promise.resolve(mockOverview))
jest.spyOn(MasApiClient.prototype, 'getPersonalDetails').mockImplementation(() => Promise.resolve(overview))
const needsSpy = jest.spyOn(ArnsApiClient.prototype, 'getNeeds').mockImplementation(() => Promise.resolve(mockNeeds))
const getSanIndicatorSpy = jest
  .spyOn(ArnsApiClient.prototype, 'getSanIndicator')
  .mockImplementation(() => Promise.resolve(mockSanIndicatorResponse))
jest.spyOn(ArnsApiClient.prototype, 'getPredictorsAll').mockImplementation(() => Promise.resolve(mockPredictors))
jest
  .spyOn(MasApiClient.prototype, 'getOverdueOutcomes')
  .mockImplementation(() => Promise.resolve(mockOverdueOutcomesResponse as any))
const getProbationPractitionerSpy = jest
  .spyOn(MasApiClient.prototype, 'getProbationPractitioner')
  .mockImplementation(() => Promise.resolve(undefined))

const mockOffenderCheckinsByCRNResponse = { status: 'VERIFIED' } as OffenderCheckinsByCRNResponse
const mockCheckinEligibility: OffenderEligibility = {
  outcome: 'ELIGIBLE',
  message: 'This person is eligible for online check ins',
}
const mockUpcomingCheckin = { expectedCheckinDate: '2026-12-01' } as EsupervisionUpcomingQuestionsResponse

const getCheckinEligibilitySpy = (
  getCheckinEligibility as jest.MockedFunction<typeof getCheckinEligibility>
).mockResolvedValue({
  offenderCheckinsByCRNResponse: mockOffenderCheckinsByCRNResponse,
  checkinEligibility: mockCheckinEligibility,
})
const getUpcomingCheckinDetailsSpy = (
  getUpcomingCheckinDetails as jest.MockedFunction<typeof getUpcomingCheckinDetails>
).mockResolvedValue(mockUpcomingCheckin)
const hasLocationMonitoringSpy = hasLocationMonitoring as jest.Mock
const existsInEMDISpy = existsInEMDI as jest.Mock
const getThroughcareSpy = getThroughcareRows as jest.MockedFunction<typeof getThroughcareRows>
const preloadActivitySearchSpy = jest
  .spyOn(MasApiClient.prototype, 'preloadActivitySearch')
  .mockImplementation(() => Promise.resolve(undefined))

const res = mockAppResponse({
  flags: { enable3MonthsOutcomes: true },
  tierCalculation: mockTierCalculation,
})
const renderSpy = jest.spyOn(res, 'render')

const hmppsAuthClient = new HmppsAuthClient(null) as jest.Mocked<HmppsAuthClient>
tokenStore.getToken.mockResolvedValue(token.access_token)

describe('caseController', () => {
  beforeAll(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-10-11'))
  })

  afterAll(() => {
    jest.useRealTimers()
  })

  afterEach(() => {
    jest.clearAllMocks()
  })

  describe('getCase', () => {
    const req = httpMocks.createRequest({
      params: {
        crn,
      },
      query: {
        sentenceNumber: '123',
      },
      url: '/caseload/appointments/upcoming',
      session: {
        data: {
          personalDetails: {
            [crn]: mockPersonalDetails,
          },
        },
      },
    })
    beforeEach(async () => {
      await controllers.case.getCase(hmppsAuthClient)(req, res)
    })
    checkAuditMessage(res, 'VIEW_MAS_OVERVIEW', uuidv4(), crn, 'CRN')
    it('should request the data from the api', () => {
      expect(getOverviewSpy).toHaveBeenCalledWith(crn, req.query.sentenceNumber)
      expect(needsSpy).toHaveBeenCalledWith(crn)
      expect(getSanIndicatorSpy).toHaveBeenCalledWith(crn)
    })
    it('should render the case overview page', () => {
      expect(renderSpy).toHaveBeenCalledWith('pages/overview', {
        overview: mockOverview,
        needs: mockNeeds,
        crn,
        url: encodeURIComponent(req.url),
        sanIndicator: true,
        personalDetails: req.session.data.personalDetails[crn].overview,
        appointmentsWithoutAnOutcomeCount: 2,
        hasDeceased: false,
        hasPractitioner: false,
        canAccessCheckins: false,
        checkinEligibility: mockCheckinEligibility,
        offenderCheckinsByCRNResponse: mockOffenderCheckinsByCRNResponse,
        upcomingCheckin: mockUpcomingCheckin,
        hideCheckinsCard: false,
      })
    })
  })

  describe('getCaseNoSentenceNumber', () => {
    const req = httpMocks.createRequest({
      params: {
        crn,
      },
      url: '/caseload/appointments/upcoming',
      session: {
        data: {
          personalDetails: {
            [crn]: mockPersonalDetails,
          },
        },
      },
    })
    beforeEach(async () => {
      await controllers.case.getCase(hmppsAuthClient)(req, res)
    })
    checkAuditMessage(res, 'VIEW_MAS_OVERVIEW', uuidv4(), crn, 'CRN')
    it('should request the data from the api', () => {
      expect(getOverviewSpy).toHaveBeenCalledWith(crn, '')
      expect(needsSpy).toHaveBeenCalledWith(crn)
      expect(getSanIndicatorSpy).toHaveBeenCalledWith(crn)
    })
    it('should render the case overview page', () => {
      getProbationPractitionerSpy.mockImplementationOnce(() => Promise.resolve(mockPractitioner))
      expect(renderSpy).toHaveBeenCalledWith('pages/overview', {
        overview: mockOverview,
        needs: mockNeeds,
        crn,
        url: encodeURIComponent(req.url),
        sanIndicator: true,
        personalDetails: req.session.data.personalDetails[crn].overview,
        appointmentsWithoutAnOutcomeCount: 2,
        hasDeceased: false,
        hasPractitioner: false,
        canAccessCheckins: false,
        checkinEligibility: mockCheckinEligibility,
        offenderCheckinsByCRNResponse: mockOffenderCheckinsByCRNResponse,
        upcomingCheckin: mockUpcomingCheckin,
        hideCheckinsCard: false,
      })
    })
  })
  describe('getCase - checkins flag enabled and practitioner allocated', () => {
    const req = httpMocks.createRequest({
      params: { crn },
      url: '/caseload/appointments/upcoming',
      session: {
        data: {
          personalDetails: {
            [crn]: mockPersonalDetails,
          },
        },
      },
    })
    beforeEach(async () => {
      getProbationPractitionerSpy.mockImplementationOnce(() => Promise.resolve(mockPractitioner))
      res.locals.flags = { enableESupervisionCheckins: true }
      await controllers.case.getCase(hmppsAuthClient)(req, res)
    })

    it('should render the overview page with canAccessCheckins true', () => {
      expect(renderSpy).toHaveBeenCalledWith(
        'pages/overview',
        expect.objectContaining({
          hasPractitioner: true,
          canAccessCheckins: true,
        }),
      )
    })
  })
  describe('getCase - checkin eligibility', () => {
    const req = httpMocks.createRequest({
      params: { crn },
      url: '/caseload/appointments/upcoming',
      session: {
        data: {
          personalDetails: {
            [crn]: mockPersonalDetails,
          },
        },
      },
    })
    beforeEach(async () => {
      await controllers.case.getCase(hmppsAuthClient)(req, res)
    })

    it('should resolve the checkin eligibility and upcoming checkin', () => {
      expect(getCheckinEligibilitySpy).toHaveBeenCalledWith('token-1', crn, res.locals)
      expect(getUpcomingCheckinDetailsSpy).toHaveBeenCalledWith('token-1', crn, 'VERIFIED')
    })

    it('should pass the checkin details to the overview page', () => {
      expect(renderSpy).toHaveBeenCalledWith(
        'pages/overview',
        expect.objectContaining({
          checkinEligibility: { message: 'This person is eligible for online check ins', outcome: 'ELIGIBLE' },
        }),
      )
    })
  })
  describe('getCase - deceased check ins handling', () => {
    const deceasedSession = {
      data: {
        personalDetails: { [crn]: { overview: { ...mockPersonalDetails.overview, dateOfDeath: '2026-01-02' } } },
      },
    }
    const run = async (flags: Record<string, boolean>, status?: string) => {
      const deceasedRes = mockAppResponse({
        flags: { enableOutcomesV1: true, ...flags },
        headerPersonName: { forename: 'Alton', surname: 'Berge' },
      })
      getCheckinEligibilitySpy.mockResolvedValueOnce({
        offenderCheckinsByCRNResponse: { status } as OffenderCheckinsByCRNResponse,
        checkinEligibility: mockCheckinEligibility,
      })
      const spy = jest.spyOn(deceasedRes, 'render')
      const deceasedReq = httpMocks.createRequest({ params: { crn }, url: '/case', session: deceasedSession })
      await controllers.case.getCase(hmppsAuthClient)(deceasedReq, deceasedRes)
      return spy.mock.calls[0][1] as unknown as Record<string, unknown>
    }
    it('hides the card for a deceased person who never signed up when the flag is on', async () => {
      expect(await run({ enableDeceasedCheckins: true }, 'INITIAL')).toEqual(
        expect.objectContaining({ hideCheckinsCard: true }),
      )
    })
    it('keeps the card, with the name, for a deceased person whose check ins stopped', async () => {
      expect(await run({ enableDeceasedCheckins: true }, 'INACTIVE')).toEqual(
        expect.objectContaining({ hideCheckinsCard: false, deceasedCheckinsName: 'Alton Berge' }),
      )
    })
    it('changes nothing when the flag is off', async () => {
      expect(await run({ enableDeceasedCheckins: false }, 'INITIAL')).toEqual(
        expect.objectContaining({ hideCheckinsCard: false, deceasedCheckinsName: undefined }),
      )
    })
  })
  it('should default appointmentsWithoutAnOutcomeCount to 0 when no content is returned', async () => {
    jest.spyOn(MasApiClient.prototype, 'getOverdueOutcomes').mockResolvedValueOnce({} as any)

    const req = httpMocks.createRequest({
      params: { crn },
      url: '/caseload/appointments/upcoming',
      session: {
        data: {
          personalDetails: {
            [crn]: mockPersonalDetails,
          },
        },
      },
    })

    await controllers.case.getCase(hmppsAuthClient)(req, res)

    expect(renderSpy).toHaveBeenCalledWith(
      'pages/overview',
      expect.objectContaining({
        appointmentsWithoutAnOutcomeCount: 0,
      }),
    )
  })
  it('should return 0 when overdue outcomes content is empty', async () => {
    jest.spyOn(MasApiClient.prototype, 'getOverdueOutcomes').mockResolvedValueOnce({ content: [] } as any)

    const req = httpMocks.createRequest({
      params: { crn },
      url: '/caseload/appointments/upcoming',
      session: {
        data: {
          personalDetails: {
            [crn]: mockPersonalDetails,
          },
        },
      },
    })

    await controllers.case.getCase(hmppsAuthClient)(req, res)

    expect(renderSpy).toHaveBeenCalledWith(
      'pages/overview',
      expect.objectContaining({
        appointmentsWithoutAnOutcomeCount: 0,
      }),
    )
  })

  it('should render sanIndicator as false when response indicates false', async () => {
    jest.spyOn(ArnsApiClient.prototype, 'getSanIndicator').mockResolvedValueOnce({ sanIndicator: false } as any)

    const req = httpMocks.createRequest({
      params: { crn },
      url: '/caseload/appointments/upcoming',
      session: {
        data: {
          personalDetails: {
            [crn]: mockPersonalDetails,
          },
        },
      },
    })

    await controllers.case.getCase(hmppsAuthClient)(req, res)

    expect(renderSpy).toHaveBeenCalledWith(
      'pages/overview',
      expect.objectContaining({
        sanIndicator: false,
      }),
    )
  })
  it('should propagate error when overdue outcomes call fails', async () => {
    jest.spyOn(MasApiClient.prototype, 'getOverdueOutcomes').mockRejectedValueOnce(new Error('API failure'))

    const req = httpMocks.createRequest({
      params: { crn },
      url: '/caseload/appointments/upcoming',
      session: {
        data: {
          personalDetails: {
            [crn]: mockPersonalDetails,
          },
        },
      },
    })
    await expect(controllers.case.getCase(hmppsAuthClient)(req, res)).rejects.toThrow('API failure')
  })

  describe('getCase - GPS data logic (EMDI)', () => {
    const req = httpMocks.createRequest({
      params: { crn },
      session: {
        data: {
          personalDetails: {
            [crn]: mockPersonalDetails,
          },
        },
      },
    })

    beforeEach(() => {
      res.locals.flags = {}
      res.locals.user = { username: 'test-user', authSource: 'nomis', token: 'token-1' }
      res.locals.sentences = [{ licenceConditions: [], requirements: [] } as Sentence]
    })

    afterEach(() => {
      jest.clearAllMocks()
      delete res.locals.sentences
    })

    it('should call existsInEMDI when location monitoring is present', async () => {
      hasLocationMonitoringSpy.mockReturnValue(true)
      existsInEMDISpy.mockResolvedValue({ uri: 'https://emdi-uri' })
      await controllers.case.getCase(hmppsAuthClient)(req, res)
      expect(hasLocationMonitoringSpy).toHaveBeenCalled()
      expect(existsInEMDISpy).toHaveBeenCalledWith(crn, 'token-1')
      expect(renderSpy).toHaveBeenCalledWith(
        'pages/overview',
        expect.objectContaining({
          locationMonitoringUri: 'https://emdi-uri',
          personExistsResponse: { uri: 'https://emdi-uri' },
        }),
      )
    })

    it('should not call existsInEMDI when NO location monitoring is present', async () => {
      hasLocationMonitoringSpy.mockReturnValue(false)
      await controllers.case.getCase(hmppsAuthClient)(req, res)
      expect(hasLocationMonitoringSpy).toHaveBeenCalled()
      expect(existsInEMDISpy).not.toHaveBeenCalled()
    })
  })

  describe('getCase - semantic search preload', () => {
    const req = httpMocks.createRequest({
      params: { crn },
      url: '/caseload/appointments/upcoming',
      session: {
        data: {
          personalDetails: {
            [crn]: mockPersonalDetails,
          },
        },
      },
    })
    afterEach(() => {
      res.locals.flags = {}
    })
    it('should call preloadActivitySearch when enableSemanticSearch is enabled', async () => {
      res.locals.flags = { enableSemanticSearch: true }
      await controllers.case.getCase(hmppsAuthClient)(req, res)
      expect(preloadActivitySearchSpy).toHaveBeenCalledWith(crn)
    })

    it('should NOT call preloadActivitySearch when enableSemanticSearch is disabled', async () => {
      await controllers.case.getCase(hmppsAuthClient)(req, res)
      expect(preloadActivitySearchSpy).not.toHaveBeenCalled()
    })
  })

  describe('getCase - throughcare', () => {
    const noms = 'A1234BC'
    const mockPrisoner: Prisoner = { status: 'ACTIVE IN', inOutStatus: 'IN', prisonName: 'Whatton' }
    const mockThroughcareRows: SummaryListRow[] = [
      { key: { text: 'Prison offender manager (POM)' }, value: { text: 'Dove, Rachel' } },
      { key: { text: 'Current prison' }, value: { text: 'Whatton' } },
      { key: { text: 'Responsible officer expected handover date' }, value: { text: '2026-11-06' } },
      { key: { text: 'Release date' }, value: { text: '2027-03-16' } },
    ]
    const req = httpMocks.createRequest({
      params: { crn },
      url: '/caseload/appointments/upcoming',
      session: {
        data: {
          personalDetails: {
            [crn]: { ...mockPersonalDetails, overview: { ...overview, noms } },
          },
        },
      },
    })

    it('should request and render the throughcare information when enableNewOverview is enabled', async () => {
      getThroughcareSpy.mockResolvedValueOnce({ rows: mockThroughcareRows, unavailable: 'some' })
      const throughcareRes = mockAppResponse({
        flags: { enableNewOverview: true },
        tierCalculation: mockTierCalculation,
        prisoner: mockPrisoner,
      })
      const throughcareRenderSpy = jest.spyOn(throughcareRes, 'render')
      await controllers.case.getCase(hmppsAuthClient)(req, throughcareRes)
      expect(getThroughcareSpy).toHaveBeenCalledWith('token-1', noms, mockPrisoner, undefined)
      expect(throughcareRenderSpy).toHaveBeenCalledWith(
        'pages/overview',
        expect.objectContaining({ throughcareRows: mockThroughcareRows, throughcareUnavailable: 'some' }),
      )
    })

    it('should NOT request the throughcare information when enableNewOverview is disabled', async () => {
      const throughcareRes = mockAppResponse({
        flags: { enableNewOverview: false },
        tierCalculation: mockTierCalculation,
        prisoner: mockPrisoner,
      })
      const throughcareRenderSpy = jest.spyOn(throughcareRes, 'render')
      await controllers.case.getCase(hmppsAuthClient)(req, throughcareRes)
      expect(getThroughcareSpy).not.toHaveBeenCalled()
      expect(throughcareRenderSpy).toHaveBeenCalledWith(
        'pages/overview',
        expect.objectContaining({ throughcareRows: undefined }),
      )
    })
  })
})
