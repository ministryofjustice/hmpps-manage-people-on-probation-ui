import httpMocks from 'node-mocks-http'
import { v4 as uuidv4 } from 'uuid'
import { DateTime } from 'luxon'
import controllers from '.'
import { buildContactTypeActions, buildContactTypeResults } from './activityLog'
import type { Activity } from '../data/model/schedule'
import HmppsAuthClient from '../data/hmppsAuthClient'
import MasApiClient from '../data/masApiClient'
import TokenStore from '../data/tokenStore/redisTokenStore'
import TierApiClient from '../data/tierApiClient'
import {
  mockTierCalculation,
  mockActivities,
  mockAppResponse,
  mockPersonAppointment,
  mockContactTypeCards,
} from './mocks'
import { checkAuditMessage } from './testutils'
import { MpopUpdatableContacts } from '../data/model/mpopUpdatableContacts'

const token = { access_token: 'token-1', expires_in: 300 }
const tokenStore = new TokenStore(null) as jest.Mocked<TokenStore>
const crn = 'X000001'
const id = '1234'
const noteId = '5678'

jest.mock('../data/masApiClient')
jest.mock('../data/tokenStore/redisTokenStore')
jest.mock('../data/hmppsAuthClient', () => {
  return jest.fn().mockImplementation(() => {
    return {
      getSystemClientToken: jest.fn().mockImplementation(() => Promise.resolve('token-1')),
    }
  })
})
jest.mock('@ministryofjustice/hmpps-audit-client')
jest.mock('uuid', () => ({
  v4: jest.fn(() => 'f1654ea3-0abb-46eb-860b-654a96edbe20'),
}))

const hmppsAuthClient = new HmppsAuthClient(null) as jest.Mocked<HmppsAuthClient>
tokenStore.getToken.mockResolvedValue(token.access_token)

const getPersonActivitySpy = jest
  .spyOn(MasApiClient.prototype, 'postPersonActivityLog')
  .mockImplementation(() => Promise.resolve(mockActivities))

const getCalculationDetailsSpy = jest
  .spyOn(TierApiClient.prototype, 'getCalculationDetails')
  .mockImplementation(() => Promise.resolve(mockTierCalculation))

const getPersonAppointmentSpy = jest
  .spyOn(MasApiClient.prototype, 'getPersonAppointment')
  .mockImplementation(() => Promise.resolve(mockPersonAppointment))

const req = httpMocks.createRequest({
  params: {
    crn,
    id,
    noteId,
  },
  query: { page: '', view: 'default', requirement: '' },
  session: {
    activityLogFilters: { page: '', view: 'default', requirement: '' },
  },
})
req.flash = jest.fn().mockReturnValue([])

const reqCompact = httpMocks.createRequest({
  params: {
    crn,
    id,
    noteId,
  },
  query: { page: '', view: 'compact', requirement: '' },
  session: {
    activityLogFilters: { page: '', view: 'compact', requirement: '' },
  },
})
reqCompact.flash = jest.fn().mockReturnValue([])

const reqDefault = httpMocks.createRequest({
  params: {
    crn,
    id,
    noteId,
  },
  query: { page: '', requirement: '' },
  session: {
    activityLogFilters: { page: '', view: 'default', requirement: '' },
  },
})
reqDefault.flash = jest.fn().mockReturnValue([])

const res = mockAppResponse({
  filters: {
    dateFrom: '',
    dateTo: '',
    keywords: '',
  },
  flags: {},
})

const renderSpy = jest.spyOn(res, 'render')

describe('/controllers/activityLogController', () => {
  afterEach(() => {
    jest.clearAllMocks()
  })
  describe('getOrPostActivityLog', () => {
    beforeEach(async () => {
      await controllers.activityLog.getOrPostActivityLog(hmppsAuthClient)(req, res)
    })

    it('should set res.locals.compactView to true', async () => {
      await controllers.activityLog.getOrPostActivityLog(hmppsAuthClient)(reqCompact, res)
      expect(res.locals.compactView).toEqual(true)
    })
    it('should set res.locals.defaultView to true', async () => {
      await controllers.activityLog.getOrPostActivityLog(hmppsAuthClient)(reqDefault, res)
      expect(res.locals.defaultView).toEqual(true)
    })
    checkAuditMessage(res, 'VIEW_MAS_ACTIVITY_LOG', uuidv4(), crn, 'CRN')
    it('should request the person activity from the api with size 25', () => {
      const expectedBody = {
        keywords: '',
        dateFrom: '',
        dateTo: '',
        filters: [] as string[],
        filterBySparksContacts: false,
        includeSystemGenerated: false,
        typeCodes: [] as string[],
      }
      expect(getPersonActivitySpy).toHaveBeenCalledWith(crn, expectedBody, req.query.page, '25', {})
      expect(getCalculationDetailsSpy).toHaveBeenCalledWith(crn)
    })

    describe('when enableContactCardDesign20261126Squad3 flag is enabled', () => {
      beforeEach(() => {
        res.locals.flags.enableContactCardDesign20261126Squad3 = true
      })

      afterEach(() => {
        delete res.locals.flags.enableContactCardDesign20261126Squad3
      })

      it('should include contactTypeResults in the render context', async () => {
        await controllers.activityLog.getOrPostActivityLog(hmppsAuthClient)(req, res)
        expect(renderSpy).toHaveBeenCalledWith(
          'pages/contact-log',
          expect.objectContaining({
            contactTypeResults: mockContactTypeCards,
          }),
        )
      })
    })

    it('should render the contact-log page', () => {
      expect(renderSpy).toHaveBeenCalledWith('pages/contact-log', {
        personActivity: mockActivities,
        baseUrl: '',
        crn,
        query: req.query,
        queryParams: ['view=default'],
        page: req.query.page,
        view: req.query.view,
        tierCalculation: mockTierCalculation,
        url: req.url,
        resultsStart: 1,
        resultsEnd: 1,
        errorMessages: undefined,
        groupedActivities: [
          {
            date: 'Thu 22 Dec 2044',
            activities: mockActivities.activities,
          },
        ],
        showContactInformationWarning: false,
      })
    })
    it('should render the contact-log page with showContactInformationWarning false when the feature flag is not set', () => {
      expect(renderSpy).toHaveBeenCalledWith(
        'pages/contact-log',
        expect.objectContaining({
          showContactInformationWarning: false,
        }),
      )
    })
    it('should render the contact-log page with showContactInformationWarning true when the feature flag is enabled', async () => {
      const resWithFlag = mockAppResponse({
        filters: { dateFrom: '', dateTo: '', keywords: '' },
        flags: { showContactInformationWarning: true },
      })
      const renderSpyWithFlag = jest.spyOn(resWithFlag, 'render')

      await controllers.activityLog.getOrPostActivityLog(hmppsAuthClient)(req, resWithFlag)

      expect(renderSpyWithFlag).toHaveBeenCalledWith(
        'pages/contact-log',
        expect.objectContaining({
          showContactInformationWarning: true,
        }),
      )
    })
    it('should redirect to clean URL and store flash when showSuccessBanner is in query', async () => {
      const reqWithBanner = httpMocks.createRequest({
        params: { crn, id, noteId },
        path: `/case/${crn}/activity-log`,
        query: { page: '', view: 'default', requirement: '', showSuccessBanner: 'true' },
        session: { activityLogFilters: { page: '', view: 'default', requirement: '' } },
      })
      reqWithBanner.flash = jest.fn().mockReturnValue([])
      const resWithBanner = mockAppResponse({
        filters: { dateFrom: '', dateTo: '', keywords: '' },
        flags: {},
      })
      const redirectSpy = jest.spyOn(resWithBanner, 'redirect')

      await controllers.activityLog.getOrPostActivityLog(hmppsAuthClient)(reqWithBanner, resWithBanner)

      expect(reqWithBanner.flash).toHaveBeenCalledWith('contactCreated', 'success')
      expect(redirectSpy).toHaveBeenCalled()
      expect(redirectSpy.mock.calls[0][0]).not.toContain('showSuccessBanner')
    })
    it('should calculate correct pagination when page is greater than 0', async () => {
      const reqWithPage = httpMocks.createRequest({
        params: { crn },
        query: { page: '1', view: 'default' },
        session: { activityLogFilters: {} },
      })
      reqWithPage.flash = jest.fn().mockReturnValue([])
      const resWithPage = mockAppResponse({
        filters: { dateFrom: '', dateTo: '', keywords: '' },
        flags: {},
      })
      const renderSpyWithPage = jest.spyOn(resWithPage, 'render')

      await controllers.activityLog.getOrPostActivityLog(hmppsAuthClient)(reqWithPage, resWithPage)

      expect(renderSpyWithPage).toHaveBeenCalledWith(
        'pages/contact-log',
        expect.objectContaining({
          resultsStart: 26,
          resultsEnd: 50,
        }),
      )
    })

    it('should redirect to clean URL without showSuccessBanner and store it in flash', async () => {
      const reqWithSuccess = httpMocks.createRequest({
        params: { crn },
        path: `/case/${crn}/activity-log`,
        query: { page: '', view: 'default', showSuccessBanner: 'true' },
        session: { activityLogFilters: {} },
      })
      reqWithSuccess.flash = jest.fn().mockReturnValue([])
      const resWithFlag = mockAppResponse({ filters: {}, flags: {} })
      const redirectSpy = jest.spyOn(resWithFlag, 'redirect')

      await controllers.activityLog.getOrPostActivityLog(hmppsAuthClient)(reqWithSuccess, resWithFlag)

      expect(reqWithSuccess.flash).toHaveBeenCalledWith('contactCreated', 'success')
      expect(redirectSpy).toHaveBeenCalled()
      expect(redirectSpy.mock.calls[0][0]).not.toContain('showSuccessBanner')
    })

    it('should store uploadFailed in flash and redirect to clean URL when uploadFailed is in query', async () => {
      const reqWithUploadFailed = httpMocks.createRequest({
        params: { crn },
        path: `/case/${crn}/activity-log`,
        query: { page: '', view: 'default', showSuccessBanner: 'true', uploadFailed: 'true' },
        session: { activityLogFilters: {} },
      })
      reqWithUploadFailed.flash = jest.fn().mockReturnValue([])
      const resWithFlag = mockAppResponse({ filters: {}, flags: {} })
      const redirectSpy = jest.spyOn(resWithFlag, 'redirect')

      await controllers.activityLog.getOrPostActivityLog(hmppsAuthClient)(reqWithUploadFailed, resWithFlag)

      expect(reqWithUploadFailed.flash).toHaveBeenCalledWith('contactCreated', 'uploadFailed')
      expect(redirectSpy).toHaveBeenCalled()
      expect(redirectSpy.mock.calls[0][0]).not.toContain('uploadFailed')
    })
  })
  describe('getActivity', () => {
    beforeEach(async () => {
      await controllers.activityLog.getActivity(hmppsAuthClient)(req, res)
    })
    checkAuditMessage(res, 'VIEW_MAS_ACTIVITY_LOG_DETAIL', uuidv4(), crn, 'CRN')
    it('should request the person appointment note', () => {
      expect(getPersonAppointmentSpy).toHaveBeenCalledWith(crn, id, {})
    })

    it('should render the activity page', () => {
      expect(renderSpy).toHaveBeenCalledWith('pages/appointments/appointment', {
        personAppointment: mockPersonAppointment,
        crn,
        id,
        back: undefined,
        queryParams: ['view=default'],
        isActivityLog: true,
        url: '',
        showSuccessBanner: false,
        uploadFailed: false,
      })
    })

    it('should mark an MPOP contact as updatable', async () => {
      getPersonAppointmentSpy.mockResolvedValue({
        ...mockPersonAppointment,
        appointment: {
          ...mockPersonAppointment.appointment,
          type: MpopUpdatableContacts[0].description,
          isAppointment: false,
        },
      })

      await controllers.activityLog.getActivity(hmppsAuthClient)(req, res)

      expect(renderSpy).toHaveBeenLastCalledWith(
        'pages/appointments/appointment',
        expect.objectContaining({
          personAppointment: expect.objectContaining({
            appointment: expect.objectContaining({
              isUpdatableContact: true,
            }),
          }),
        }),
      )
    })

    it('should mark a cancelled online check in and render it rather than redirect', async () => {
      getPersonAppointmentSpy.mockResolvedValue({
        ...mockPersonAppointment,
        appointment: {
          ...mockPersonAppointment.appointment,
          description: 'Online check in cancelled',
          esupervisionId: '7fa85f64-5717-4562-b3fc-2c963f66afa6',
          isAppointment: true,
          deliusManaged: false,
        },
      })

      await controllers.activityLog.getActivity(hmppsAuthClient)(req, res)

      expect(renderSpy).toHaveBeenLastCalledWith(
        'pages/appointments/appointment',
        expect.objectContaining({
          personAppointment: expect.objectContaining({
            appointment: expect.objectContaining({
              isCancelledCheckIn: true,
            }),
          }),
        }),
      )
    })

    it('should not mark false for a non MPOP updatable contact', async () => {
      getPersonAppointmentSpy.mockResolvedValue({
        ...mockPersonAppointment,
        appointment: {
          ...mockPersonAppointment.appointment,
          type: 'Transfer requested',
          isAppointment: false,
        },
      })

      await controllers.activityLog.getActivity(hmppsAuthClient)(req, res)

      expect(renderSpy).toHaveBeenLastCalledWith(
        'pages/appointments/appointment',
        expect.objectContaining({
          personAppointment: expect.objectContaining({
            appointment: expect.objectContaining({
              isUpdatableContact: false,
            }),
          }),
        }),
      )
    })

    it('should render the activity page with showSuccessBanner true when flash exists', async () => {
      const reqWithFlash = httpMocks.createRequest({
        params: { crn, id },
        query: { view: 'default' },
        session: {},
      })

      reqWithFlash.flash = jest.fn().mockImplementation((key: string) => {
        if (key === 'contactUpdated') return ['success']
        return []
      })

      const resWithFlash = mockAppResponse({
        filters: {},
        flags: {},
      })

      const renderSpyWithFlash = jest.spyOn(resWithFlash, 'render')

      await controllers.activityLog.getActivity(hmppsAuthClient)(reqWithFlash, resWithFlash)

      expect(renderSpyWithFlash).toHaveBeenCalledWith(
        'pages/appointments/appointment',
        expect.objectContaining({
          showSuccessBanner: true,
          uploadFailed: false,
        }),
      )
    })

    it('should render the activity page with showSuccessBanner false when the user returns to the page without flash data', async () => {
      const reqWithoutFlash = httpMocks.createRequest({
        params: { crn, id },
        query: { view: 'default' },
        session: {},
      })

      reqWithoutFlash.flash = jest.fn().mockImplementation((key: string) => {
        if (key === 'contactUpdated') return []
        return []
      })

      const resWithoutFlash = mockAppResponse({
        filters: {},
        flags: {},
      })

      const renderSpyWithoutFlash = jest.spyOn(resWithoutFlash, 'render')

      await controllers.activityLog.getActivity(hmppsAuthClient)(reqWithoutFlash, resWithoutFlash)

      expect(renderSpyWithoutFlash).toHaveBeenCalledWith(
        'pages/appointments/appointment',
        expect.objectContaining({
          showSuccessBanner: false,
          uploadFailed: false,
        }),
      )
    })

    it('should set flash and redirect to clean URL when showSuccessBanner query exists', async () => {
      const reqAfterFlash = httpMocks.createRequest({
        params: { crn, id },
        path: `/case/${crn}/activity/${id}`,
        query: {
          showSuccessBanner: 'true',
        },
        session: {},
      })

      reqAfterFlash.flash = jest.fn()

      const redirectSpy = jest.spyOn(res, 'redirect')

      await controllers.activityLog.getActivity(hmppsAuthClient)(reqAfterFlash, res)

      expect(reqAfterFlash.flash).toHaveBeenCalledWith('contactUpdated', 'success')

      expect(redirectSpy).toHaveBeenCalledWith('/case/X000001/activity/1234')
    })

    it('should render the activity page with uploadFailed true when flash is uploadFailed', async () => {
      const reqWithUploadFailed = httpMocks.createRequest({
        params: { crn, id },
        query: { view: 'default' },
        session: {},
      })

      reqWithUploadFailed.flash = jest.fn().mockImplementation((key: string) => {
        if (key === 'contactUpdated') return ['uploadFailed']
        return []
      })

      const resWithUploadFailed = mockAppResponse({ filters: {}, flags: {} })
      const renderSpyWithUploadFailed = jest.spyOn(resWithUploadFailed, 'render')

      await controllers.activityLog.getActivity(hmppsAuthClient)(reqWithUploadFailed, resWithUploadFailed)

      expect(renderSpyWithUploadFailed).toHaveBeenCalledWith(
        'pages/appointments/appointment',
        expect.objectContaining({
          showSuccessBanner: true,
          uploadFailed: true,
        }),
      )
    })

    it('should store uploadFailed in flash and redirect to clean URL when uploadFailed is in query', async () => {
      const reqWithUploadFailed = httpMocks.createRequest({
        params: { crn, id },
        path: `/case/${crn}/activity/${id}`,
        query: { showSuccessBanner: 'true', uploadFailed: 'true' },
        session: {},
      })

      reqWithUploadFailed.flash = jest.fn()

      const redirectSpy = jest.spyOn(res, 'redirect')

      await controllers.activityLog.getActivity(hmppsAuthClient)(reqWithUploadFailed, res)

      expect(reqWithUploadFailed.flash).toHaveBeenCalledWith('contactUpdated', 'uploadFailed')
      expect(redirectSpy).toHaveBeenCalledWith('/case/X000001/activity/1234')
      expect(redirectSpy.mock.calls[0][0]).not.toContain('uploadFailed')
    })
  })

  describe('redirectToActivityLog', () => {
    it('should store keywords, compliance and crn in session and redirect to activity log', async () => {
      const request = httpMocks.createRequest({
        params: { crn },
        query: {
          keywords: 'appointment',
          compliance: ['acceptable absence'],
        },
        session: {},
      })

      const response = mockAppResponse({})
      const redirectSpy = jest.spyOn(response, 'redirect')

      await controllers.activityLog.redirectToActivityLog(hmppsAuthClient)(request, response)

      expect(request.session.activityLogFilters).toEqual({
        keywords: 'appointment',
        compliance: ['acceptable absence'],
        crn,
      })

      expect(redirectSpy).toHaveBeenCalledWith(`/case/${crn}/activity-log`)
    })

    it('should default keywords to empty string and compliance to empty array when not provided', async () => {
      const request = httpMocks.createRequest({
        params: { crn },
        query: {},
        session: {},
      })

      const response = mockAppResponse({})
      const redirectSpy = jest.spyOn(response, 'redirect')

      await controllers.activityLog.redirectToActivityLog(hmppsAuthClient)(request, response)

      expect(request.session.activityLogFilters).toEqual({
        keywords: '',
        compliance: [],
        crn,
      })

      expect(redirectSpy).toHaveBeenCalledWith(`/case/${crn}/activity-log`)
    })

    it('should preserve compliance array values when multiple filters are supplied', async () => {
      const request = httpMocks.createRequest({
        params: { crn },
        query: {
          keywords: '',
          compliance: ['acceptable absence', 'not complied'],
        },
        session: {},
      })

      const response = mockAppResponse({})
      const redirectSpy = jest.spyOn(response, 'redirect')

      await controllers.activityLog.redirectToActivityLog(hmppsAuthClient)(request, response)

      expect(request.session.activityLogFilters).toEqual({
        keywords: '',
        compliance: ['acceptable absence', 'not complied'],
        crn,
      })

      expect(redirectSpy).toHaveBeenCalledWith(`/case/${crn}/activity-log`)
    })
  })
})

describe('buildContactTypeResults', () => {
  const activity = (overrides: Partial<Activity> = {}): Activity => ({
    id: '1',
    type: 'Home visit',
    startDateTime: '2026-01-13T10:00:00Z',
    ...overrides,
  })

  it('returns an empty array when there are no activities', () => {
    expect(buildContactTypeResults([])).toEqual([])
    expect(buildContactTypeResults()).toEqual([])
  })

  it('returns one card per activity with the date caption and activity action', () => {
    const cards = buildContactTypeResults([activity({ id: '1' }), activity({ id: '2' })])
    expect(cards).toHaveLength(2)
    expect(cards[0]).toEqual({
      titleCaption: { text: 'Tue 13 Jan 2026 at 10:00am' },
      title: { text: 'Home visit' },
      actions: {
        items: [
          {
            href: '/case//activity/1?back=',
            text: 'View',
            visuallyHiddenText: 'Home visit',
            attributes: { 'data-qa': 'view-link', rel: 'noopener noreferrer' },
          },
        ],
      },
    })
  })

  it('builds cancelled check-in, e-supervision, and MPOP appointment actions', () => {
    expect(
      buildContactTypeActions(
        activity({ id: '1', isCancelledCheckIn: true, description: 'Online check in cancelled' }),
        'X000001',
        'activity-log',
      )[0],
    ).toMatchObject({
      text: 'View',
      attributes: { 'data-qa': 'view-link' },
    })

    expect(
      buildContactTypeActions(
        activity({ id: '2', esupervisionId: 'check-in-id', displayName: 'Online check in' }),
        'X000001',
        'activity-log',
      )[0],
    ).toEqual({
      href: '/case/X000001/appointments/check-in-id/check-in/update?back=activity-log',
      text: 'Manage',
      visuallyHiddenText: 'Online check in',
      attributes: { 'data-qa': 'esup-manage-link' },
    })

    expect(
      buildContactTypeActions(
        activity({ id: '3', isAppointment: true, deliusManaged: false }),
        'X000001',
        'activity-log',
      )[0].href,
    ).toBe('/case/X000001/appointments/appointment/3/manage?back=activity-log')
  })

  it('builds editable and NDelius actions', () => {
    const actions = buildContactTypeActions(
      activity({
        id: '4',
        editable: true,
        deliusManaged: true,
        type: 'CP/UPW - Appointment/Attendance (NS)',
        eventNumber: '123',
      }),
      'X000001',
      'activity-log',
    )

    expect(actions).toHaveLength(2)
    expect(actions[0].text).toBe('View')
    expect(actions[1]).toMatchObject({
      text: 'Manage on NDelius',
      attributes: {
        'data-qa': 'manage-on-delius-link',
        target: '_blank',
        rel: 'external noopener noreferrer',
      },
    })
    expect(actions[1].href).toContain('component=UPWWorksheet')
    expect(actions[1].href).toContain('EventNumber=123')
  })

  it('uses View and does not prompt for a non-editable past contact', () => {
    const actions = buildContactTypeActions(
      activity({
        id: '5',
        displayName: 'Office visit',
        startDateTime: '2020-01-13T10:00:00Z',
        hasOutcome: false,
        editable: false,
      }),
      'X000001',
      'activity-log',
    )

    expect(actions).toEqual([
      expect.objectContaining({
        href: '/case/X000001/activity/5?back=activity-log',
        text: 'View',
      }),
    ])
  })

  describe('caption', () => {
    const at = (daysAgo: number, time: string) =>
      DateTime.local()
        .minus({ days: daysAgo })
        .set({ hour: 0, minute: 0, second: 0, millisecond: 0 })
        .plus({
          hours: Number(time.split(':')[0]),
          minutes: Number(time.split(':')[1]),
        })
    const caption = (startDateTime: string, endDateTime?: string) =>
      buildContactTypeResults([activity({ startDateTime, endDateTime })])[0].titleCaption.text

    it('shows the start time only when there is no end date time', () => {
      expect(caption('2026-11-17T09:00:00', undefined)).toBe('Tue 17 Nov 2026 at 9:00am')
    })

    it('shows the start time only when the end time matches the start time', () => {
      expect(caption('2026-11-17T09:00:00', '2026-11-17T09:00:30')).toBe('Tue 17 Nov 2026 at 9:00am')
    })

    it('shows the start and end time when the end time differs from the start time', () => {
      expect(caption('2026-11-17T15:00:00', '2026-11-17T15:30:00')).toBe('Tue 17 Nov 2026 from 3:00pm to 3:30pm')
    })

    it('uses "Today" when the activity started today', () => {
      expect(caption(at(0, '9:00').toISO())).toBe('Today at 9:00am')
      expect(caption(at(0, '15:00').toISO(), at(0, '15:30').toISO())).toBe('Today from 3:00pm to 3:30pm')
    })

    it('uses "Yesterday" when the activity started yesterday', () => {
      expect(caption(at(1, '9:00').toISO())).toBe('Yesterday at 9:00am')
      expect(caption(at(1, '15:00').toISO(), at(1, '15:30').toISO())).toBe('Yesterday from 3:00pm to 3:30pm')
    })
  })

  it('uses the display name in preference to the type', () => {
    const [card] = buildContactTypeResults([activity({ displayName: 'office visit' })])
    expect(card.title.text).toBe('Office visit')
  })

  it('prefixes the description to the display name or type', () => {
    const cards = buildContactTypeResults([
      activity({ description: 'Planned', displayName: 'office visit' }),
      activity({ description: 'Planned' }),
    ])
    expect(cards[0].title.text).toBe('Planned - office visit')
    expect(cards[1].title.text).toBe('Planned - home visit')
  })

  it('uses only the description for a cancelled check in', () => {
    const [card] = buildContactTypeResults([
      activity({
        description: 'Online check in cancelled',
        type: 'Online probation check in',
        isCancelledCheckIn: true,
      }),
    ])
    expect(card.title.text).toBe('Online check in cancelled')
  })
})
