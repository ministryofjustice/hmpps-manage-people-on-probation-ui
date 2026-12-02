import httpMocks from 'node-mocks-http'
import { getMappedEnforcementActionCodes, handlePutOutcome } from './handlePutOutcome'
import { mockAppResponse } from '../../controllers/mocks'
import { AppointmentSession, AppointmentSessionOutcome } from '../../models/Appointments'
import { renderError } from '../renderError'
import { HmppsAuthClient } from '../../data'
import MasApiClient from '../../data/masApiClient'
import { Activity, EnforcementActionsRequest, PutContactRequest } from '../../data/model/schedule'
import TokenStore from '../../data/tokenStore/redisTokenStore'
import { AppointmentOutcomeProps } from '../../models/Locals'
import { EnforcementActionCode } from '../../properties/appointment-outcomes'

const id = '304bddc2-cfa5-4a33-92e2-ee31fc93d627'
const contactId = '1234'
const uuid = 'c71da63b-b38d-4ffb-927a-2ec3298da03e'
const crn = 'X000001'
const baseOutcomeUrl = '/base-outcome-url'
const notePrepend = 'Prepend text'
const notes = 'Some notes'
const responseContactId = '5678'

const mockMiddlewareFn = jest.fn()
jest.mock('../renderError', () => ({
  renderError: jest.fn(() => mockMiddlewareFn),
}))

jest.mock('../../utils', () => {
  const actualUtils = jest.requireActual('../../utils')
  return {
    ...actualUtils,
    setDataValue: jest.fn(),
  }
})

jest.mock('../findUncompleted', () => ({
  findUncompleted: jest.fn(() => jest.fn()),
}))

jest.mock('../../data/tokenStore/redisTokenStore')

jest.mock('../../data/hmppsAuthClient', () => {
  return jest.fn().mockImplementation(() => {
    return {
      getSystemClientToken: jest.fn().mockImplementation(() => Promise.resolve('token-1')),
    }
  })
})

const mockRenderError = renderError as jest.MockedFunction<typeof renderError>

const token = { access_token: 'token-1', expires_in: 300 }
const tokenStore = new TokenStore(null) as jest.Mocked<TokenStore>
const hmppsAuthClient = new HmppsAuthClient(null) as jest.Mocked<HmppsAuthClient>
tokenStore.getToken.mockResolvedValue(token.access_token)
const putContactSpy = jest.spyOn(MasApiClient.prototype, 'putContact').mockResolvedValue({} as any)
const postEnforcementActionsSpy = jest
  .spyOn(MasApiClient.prototype, 'postEnforcementActions')
  .mockResolvedValue({} as any)

const mockAppointment = ({
  appointment = {},
  outcome = {},
}: {
  appointment?: Partial<AppointmentSession>
  outcome?: Partial<AppointmentSessionOutcome>
} = {}): AppointmentSession => ({
  user: {
    username: 'user-1',
    teamCode: 'mock-team-code',
    locationCode: 'mock-location-code',
  },
  eventId: '1',
  type: 'C084',
  date: '2044-12-22T09:15:00.382936Z',
  start: '2044-12-22T09:15:00.382936Z',
  end: '2044-12-22T09:15:00.382936Z',
  sensitivity: 'Yes',
  outcomeRecorded: 'Yes',
  smsOptIn: 'YES',
  sensitivityLocked: true,
  rescheduleAppointment: {},
  outcome: {
    outcomeType: 'ATTENDED_COMPLIED',
    outcomeCode: 'ATTC',
    ...outcome,
  },
  ...appointment,
})

const tempNextAppt = ({ isInPast = true, appointment = {} } = {}): Partial<AppointmentOutcomeProps<Activity>> => ({
  isInPast,
  notePrepend,
  appointmentSession: mockAppointment({ appointment }),
})

const buildRequest = ({
  put = undefined,
  nextAppointmentId = null,
  nextAppointment = null,
}: {
  put?: string
  nextAppointmentId?: string
  nextAppointment?: Partial<AppointmentOutcomeProps<Activity>>
} = {}): httpMocks.MockRequest<any> => {
  const req = {
    query: { put },
    params: { id, contactId, crn },
    session: {
      data: {
        temp: {
          [crn]: {
            nextAppointmentId,
            nextAppointment,
            responseContactId,
          },
        },
      },
    },
  }
  return httpMocks.createRequest(req)
}

const buildResponse = ({
  appointment,
  outcome,
  isValidParams = true,
  appointmentOutcome = {},
}: {
  appointment?: Partial<AppointmentSession>
  outcome?: Partial<AppointmentSessionOutcome>
  appointmentOutcome?: Partial<AppointmentOutcomeProps<any>>
  isValidParams?: boolean
} = {}): httpMocks.MockRequest<any> => {
  const locals = {
    appointmentOutcome: {
      crn,
      id,
      contactId,
      isInPast: true,
      appointmentSession: mockAppointment({ appointment, outcome }),
      notePrepend,
      baseOutcomeUrl,
      isValidParams,
      ...appointmentOutcome,
    },
  }
  return mockAppResponse(locals)
}

const nextSpy = jest.fn()

describe('middleware/appointment-outcomes/handlePutOutcome', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('should only call next() if arranged appointment is in the future', async () => {
    const appointmentOutcome: Partial<AppointmentOutcomeProps<any>> = {
      responseContactId: '1234',
      isInPast: false,
      uuid,
      contactId: undefined,
    }
    const req = buildRequest()
    const res = buildResponse({ appointmentOutcome })
    await handlePutOutcome(hmppsAuthClient)(req, res, nextSpy)
    expect(putContactSpy).not.toHaveBeenCalled()
    expect(nextSpy).toHaveBeenCalledTimes(1)
  })
  it('should return a 400 error if invalid crn', async () => {
    const req = buildRequest()
    const res = buildResponse({ isValidParams: false })
    await handlePutOutcome(hmppsAuthClient)(req, res, nextSpy)
    expect(mockRenderError).toHaveBeenCalledWith(404)
    expect(nextSpy).not.toHaveBeenCalledTimes(1)
  })

  it('should return a 400 error if invalid UUID', async () => {
    const req = buildRequest()
    const res = buildResponse({ isValidParams: false })
    await handlePutOutcome(hmppsAuthClient)(req, res, nextSpy)
    expect(mockRenderError).toHaveBeenCalledWith(404)
    expect(nextSpy).not.toHaveBeenCalledTimes(1)
  })

  it('should redirect to the outcome page if selected outcome requires an enforcement action but none selected', async () => {
    const outcome: Partial<AppointmentSessionOutcome> = {
      outcomeType: 'ATTENDED_FAILED_TO_COMPLY',
      letterSentBy: 'CASE_ADMIN',
      enforcementActionCode: [],
    }
    const req = buildRequest()
    const res = buildResponse({ outcome })
    await handlePutOutcome(hmppsAuthClient)(req, res, nextSpy)
    expect(res.redirect).toHaveBeenCalledWith(`${baseOutcomeUrl}?validation=true`)
  })
  it('should redirect to the outcome page if in manage journey and outcome is not completed', async () => {
    const outcome: Partial<AppointmentSessionOutcome> = { outcomeCode: null, outcomeType: null }
    const req = buildRequest()
    const res = buildResponse({ outcome })
    await handlePutOutcome(hmppsAuthClient)(req, res, nextSpy)
    expect(res.redirect).toHaveBeenCalledWith(`${baseOutcomeUrl}?validation=true`)
  })
  it('should put the correct request to the API if adding notes and no outcome', async () => {
    const appointment: Partial<AppointmentSession> = { notes: 'Some added notes' }
    const outcome: Partial<AppointmentSessionOutcome> = { outcomeCode: null, outcomeType: null }
    const req = buildRequest({ put: 'true' })
    const res = buildResponse({ appointmentOutcome: { notePrepend: '' }, appointment, outcome })
    await handlePutOutcome(hmppsAuthClient)(req, res, nextSpy)
    const { date, start } = mockAppointment()
    const expectedRequest: PutContactRequest = {
      date,
      time: start,
      notes: 'Some added notes',
      sensitive: true,
      alert: false,
    }
    expect(putContactSpy).toHaveBeenCalledWith(contactId, expectedRequest)
    expect(postEnforcementActionsSpy).not.toHaveBeenCalled()
    expect(nextSpy).toHaveBeenCalledTimes(1)
  })
  it('should put the correct request to the API if arranging a past appointment with notes and no outcome', async () => {
    const appointment: Partial<AppointmentSession> = { notes: 'Some added notes' }
    const outcome: Partial<AppointmentSessionOutcome> = { outcomeCode: null, outcomeType: null }
    const req = buildRequest({ put: 'true' })
    const res = buildResponse({
      appointmentOutcome: { notePrepend: '', responseContactId: '1234' },
      appointment,
      outcome,
    })
    await handlePutOutcome(hmppsAuthClient)(req, res, nextSpy)
    const { date, start } = mockAppointment()
    const expectedRequest: PutContactRequest = {
      date,
      time: start,
      sensitive: true,
      alert: false,
      notes: 'Some added notes',
    }
    expect(putContactSpy).toHaveBeenCalledWith(contactId, expectedRequest)
    expect(postEnforcementActionsSpy).not.toHaveBeenCalled()
    expect(nextSpy).toHaveBeenCalledTimes(1)
  })
  it('should put the correct request to the API if no notes, and no enforcement action codes selected', async () => {
    const req = buildRequest()
    const res = buildResponse({ appointmentOutcome: { notePrepend: '' } })
    await handlePutOutcome(hmppsAuthClient)(req, res, nextSpy)
    const {
      date,
      start,
      outcome: { outcomeCode },
    } = mockAppointment()
    const expectedRequest: PutContactRequest = {
      date,
      time: start,
      outcomeCode,
      sensitive: true,
      alert: false,
      notes: '',
    }
    expect(putContactSpy).toHaveBeenCalledWith(contactId, expectedRequest)
    expect(postEnforcementActionsSpy).not.toHaveBeenCalled()
    expect(nextSpy).toHaveBeenCalledTimes(1)
  })

  it('should put the correct request to the API if action is Refer to offender manager', async () => {
    const outcome: Partial<AppointmentSessionOutcome> = {
      outcomeType: 'ATTENDED_FAILED_TO_COMPLY',
      outcomeCode: 'AFTC',
      attendedFailedToComply: 'REFER_TO_OFFENDER_MANAGER',
      enforcementActionCode: ['ROM'],
    }
    const req = buildRequest()
    const res = buildResponse({ outcome, appointmentOutcome: { notePrepend: '' } })
    await handlePutOutcome(hmppsAuthClient)(req, res, nextSpy)
    const { date, start } = mockAppointment()
    const expectedRequest: PutContactRequest = {
      date,
      time: start,
      outcomeCode: 'AFTC',
      sensitive: true,
      alert: true,
      notes: '',
    }
    const expectedEnforcementActionRequest: EnforcementActionsRequest = { enforcementActions: [{ code: 'ROM' }] }
    expect(putContactSpy).toHaveBeenCalledWith(contactId, expectedRequest)
    expect(postEnforcementActionsSpy).toHaveBeenCalledWith(contactId, expectedEnforcementActionRequest)
    expect(nextSpy).toHaveBeenCalledTimes(1)
  })

  it('should put the correct request to the API if notes, notePrepend value exists and a single enforcement action is selected', async () => {
    const appointment: Partial<AppointmentSession> = { notes }
    const outcome: Partial<AppointmentSessionOutcome> = {
      outcomeType: 'ATTENDED_FAILED_TO_COMPLY',
      outcomeCode: 'AFTC',
      attendedFailedToComply: 'BREACH_RECALL_INITIATED',
      enforcementActionCode: ['IBR'],
    }
    const req = buildRequest()
    const res = buildResponse({ appointment, outcome })
    await handlePutOutcome(hmppsAuthClient)(req, res, nextSpy)
    const { date, start } = mockAppointment()
    const expectedRequest: PutContactRequest = {
      date,
      time: start,
      outcomeCode: outcome.outcomeCode,
      notes: `${notePrepend}\n${notes}`,
      sensitive: true,
      alert: false,
    }
    const expectedEnforcementActionRequest: EnforcementActionsRequest = { enforcementActions: [{ code: 'IBR' }] }
    expect(putContactSpy).toHaveBeenCalledWith(contactId, expectedRequest)
    expect(postEnforcementActionsSpy).toHaveBeenCalledWith(contactId, expectedEnforcementActionRequest)
    expect(nextSpy).toHaveBeenCalledTimes(1)
  })

  it('should put the correct request to the API if arranging an appointment in past with notes, notePrepend value exists and a single enforcement action is selected', async () => {
    const appointment: Partial<AppointmentSession> = { notes }
    const outcome: Partial<AppointmentSessionOutcome> = {
      outcomeType: 'ATTENDED_FAILED_TO_COMPLY',
      outcomeCode: 'AFTC',
      attendedFailedToComply: 'BREACH_RECALL_INITIATED',
      enforcementActionCode: ['IBR'],
    }
    const req = buildRequest()
    const res = buildResponse({ appointment, outcome, appointmentOutcome: { responseContactId: '1234' } })
    await handlePutOutcome(hmppsAuthClient)(req, res, nextSpy)
    const { date, start } = mockAppointment()
    const expectedRequest: PutContactRequest = {
      date,
      time: start,
      outcomeCode: outcome.outcomeCode,
      notes: `${notePrepend}\n${notes}`,
      sensitive: true,
      alert: false,
    }
    const expectedEnforcementActionRequest: EnforcementActionsRequest = { enforcementActions: [{ code: 'IBR' }] }
    expect(putContactSpy).toHaveBeenCalledWith(contactId, expectedRequest)
    expect(postEnforcementActionsSpy).toHaveBeenCalledWith(contactId, expectedEnforcementActionRequest)
    expect(nextSpy).toHaveBeenCalledTimes(1)
  })

  it('should put the correct request to the API if no notes, notePrepend value exists and a single enforcement action is selected', async () => {
    const appointment: Partial<AppointmentSession> = { notes: '' }
    const outcome: Partial<AppointmentSessionOutcome> = {
      outcomeType: 'ATTENDED_FAILED_TO_COMPLY',
      outcomeCode: 'AFTC',
      attendedFailedToComply: 'BREACH_RECALL_INITIATED',
      enforcementActionCode: ['IBR'],
    }
    const req = buildRequest()
    const res = buildResponse({ appointment, outcome })
    await handlePutOutcome(hmppsAuthClient)(req, res, nextSpy)
    const { date, start } = mockAppointment()
    const expectedRequest: PutContactRequest = {
      date,
      time: start,
      outcomeCode: outcome.outcomeCode,
      notes: notePrepend,
      sensitive: true,
      alert: false,
    }
    const expectedEnforcementActionRequest: EnforcementActionsRequest = { enforcementActions: [{ code: 'IBR' }] }
    expect(putContactSpy).toHaveBeenCalledWith(contactId, expectedRequest)
    expect(postEnforcementActionsSpy).toHaveBeenCalledWith(contactId, expectedEnforcementActionRequest)
    expect(nextSpy).toHaveBeenCalledTimes(1)
  })

  it('should send the correct request to the API if two enforcement actions are selected', async () => {
    const appointment: Partial<AppointmentSession> = { notes }
    const outcome: Partial<AppointmentSessionOutcome> = {
      outcomeType: 'ATTENDED_FAILED_TO_COMPLY',
      outcomeCode: 'AFTC',
      attendedFailedToComply: 'BREACH_RECALL_INITIATED_AND_SEND_LETTER',
      enforcementActionCode: ['IBR', 'LCL'],
    }
    const req = buildRequest()
    const res = buildResponse({ appointment, outcome })
    await handlePutOutcome(hmppsAuthClient)(req, res, nextSpy)
    const { date, start } = mockAppointment()
    const expectedRequest: PutContactRequest = {
      date,
      time: start,
      outcomeCode: outcome.outcomeCode,
      notes: `${notePrepend}\n${notes}`,
      sensitive: true,
      alert: false,
    }
    const expectedEnforcementActionRequest: EnforcementActionsRequest = {
      enforcementActions: [{ code: 'IBR' }, { code: 'LCL' }],
    }
    expect(putContactSpy).toHaveBeenCalledWith(contactId, expectedRequest)
    expect(postEnforcementActionsSpy).toHaveBeenCalledWith(contactId, expectedEnforcementActionRequest)
    expect(nextSpy).toHaveBeenCalledTimes(1)
  })

  it('should send the correct requests to the API if posting next appointment in the past and logging outcome in the past', async () => {
    const nextAppointment: Partial<AppointmentSession> = { date: '2026-05-10', notes: '' }
    const appointment: Partial<AppointmentSession> = { notes: '' }
    const req = buildRequest({
      nextAppointmentId: '1234',
      nextAppointment: tempNextAppt({ appointment: nextAppointment }),
    })
    const outcome: Partial<AppointmentSessionOutcome> = {
      outcomeType: 'ATTENDED_FAILED_TO_COMPLY',
      outcomeCode: 'AFTC',
      attendedFailedToComply: 'BREACH_RECALL_INITIATED',
      enforcementActionCode: ['IBR'],
    }
    const { date, start } = mockAppointment()
    const expectedRequest: PutContactRequest = {
      date,
      time: start,
      outcomeCode: outcome.outcomeCode,
      notes: notePrepend,
      sensitive: true,
      alert: false,
    }
    const expectedNextAppointmentRequest: PutContactRequest = {
      date: '2026-05-10',
      time: start,
      outcomeCode: 'ATTC',
      notes: notePrepend,
      sensitive: true,
      alert: false,
    }
    const res = buildResponse({ appointment, outcome })
    await handlePutOutcome(hmppsAuthClient)(req, res, nextSpy)
    expect(putContactSpy).toHaveBeenCalledTimes(2)
    expect(putContactSpy).toHaveBeenNthCalledWith(1, contactId, expectedRequest)
    expect(putContactSpy).toHaveBeenNthCalledWith(2, responseContactId, expectedNextAppointmentRequest)
  })

  it('should send the correct requests to the API if posting next appointment flagged as in the future at creation is now in past and logging outcome in the past', async () => {
    const timer = jest.useFakeTimers()
    jest.setSystemTime(new Date('2044-05-11'))
    const nextAppointment: Partial<AppointmentSession> = { date: '2044-05-10', notes: '' }
    const appointment: Partial<AppointmentSession> = { notes: '' }
    const req = buildRequest({
      nextAppointmentId: '1234',
      nextAppointment: tempNextAppt({ appointment: nextAppointment, isInPast: false }),
    })
    const outcome: Partial<AppointmentSessionOutcome> = {
      outcomeType: 'ATTENDED_FAILED_TO_COMPLY',
      outcomeCode: 'AFTC',
      attendedFailedToComply: 'BREACH_RECALL_INITIATED',
      enforcementActionCode: ['IBR'],
    }
    const { date, start } = mockAppointment()
    const expectedRequest: PutContactRequest = {
      date,
      time: start,
      outcomeCode: outcome.outcomeCode,
      notes: notePrepend,
      sensitive: true,
      alert: false,
    }
    const expectedNextAppointmentRequest: PutContactRequest = {
      date: '2044-05-10',
      time: start,
      outcomeCode: 'ATTC',
      notes: notePrepend,
      sensitive: true,
      alert: false,
    }
    const res = buildResponse({ appointment, outcome })
    await handlePutOutcome(hmppsAuthClient)(req, res, nextSpy)
    expect(putContactSpy).toHaveBeenCalledTimes(2)
    expect(putContactSpy).toHaveBeenNthCalledWith(1, contactId, expectedRequest)
    expect(putContactSpy).toHaveBeenNthCalledWith(2, responseContactId, expectedNextAppointmentRequest)
    jest.useRealTimers()
  })

  it('should send the correct requests to the API if posting next appointment in the future and logging outcome in the past', async () => {
    const nextAppointment: Partial<AppointmentSession> = { date: '2044-05-10', notes: '' }
    const date = '2025-05-10'
    const appointment: Partial<AppointmentSession> = { notes: '', date }
    const req = buildRequest({
      nextAppointmentId: '1234',
      nextAppointment: tempNextAppt({ appointment: nextAppointment, isInPast: false }),
    })

    const outcome: Partial<AppointmentSessionOutcome> = {
      outcomeType: 'ATTENDED_FAILED_TO_COMPLY',
      outcomeCode: 'AFTC',
      attendedFailedToComply: 'BREACH_RECALL_INITIATED',
      enforcementActionCode: ['IBR'],
    }
    const { start } = mockAppointment()
    const expectedRequest: PutContactRequest = {
      date,
      time: start,
      outcomeCode: outcome.outcomeCode,
      notes: notePrepend,
      sensitive: true,
      alert: false,
    }
    const res = buildResponse({ appointment, outcome })
    await handlePutOutcome(hmppsAuthClient)(req, res, nextSpy)
    expect(putContactSpy).toHaveBeenCalledTimes(1)
    expect(putContactSpy).toHaveBeenNthCalledWith(1, contactId, expectedRequest)
  })

  it('should send the correct requests to the API if posting next appointment in the future and logging outcome in the future', async () => {
    const date = '2044-05-10'
    const nextAppointment: Partial<AppointmentSession> = { date, notes: '' }
    const appointment: Partial<AppointmentSession> = { notes: '', date }
    const req = buildRequest({
      nextAppointmentId: '1234',
      nextAppointment: tempNextAppt({ appointment: nextAppointment, isInPast: false }),
    })

    const outcome: Partial<AppointmentSessionOutcome> = {
      outcomeType: 'ATTENDED_FAILED_TO_COMPLY',
      outcomeCode: 'AFTC',
      attendedFailedToComply: 'BREACH_RECALL_INITIATED',
      enforcementActionCode: ['IBR'],
    }
    const { start } = mockAppointment()
    const expectedRequest: PutContactRequest = {
      date,
      time: start,
      outcomeCode: outcome.outcomeCode,
      notes: notePrepend,
      sensitive: true,
      alert: false,
    }
    const res = buildResponse({ appointment, outcome })
    await handlePutOutcome(hmppsAuthClient)(req, res, nextSpy)
    expect(putContactSpy).toHaveBeenCalledTimes(1)
    expect(putContactSpy).toHaveBeenNthCalledWith(1, contactId, expectedRequest)
  })

  it('should not post the enforcement actions if adding appointment notes', async () => {
    const appointment: Partial<AppointmentSession> = { notes }
    const outcome: Partial<AppointmentSessionOutcome> = {
      outcomeType: 'ATTENDED_FAILED_TO_COMPLY',
      outcomeCode: 'AFTC',
      attendedFailedToComply: 'BREACH_RECALL_INITIATED',
      enforcementActionCode: ['IBR'],
    }
    const req = buildRequest({ put: 'true' })
    const res = buildResponse({ appointment, outcome })
    await handlePutOutcome(hmppsAuthClient)(req, res, nextSpy)
    const { date, start } = mockAppointment()
    const expectedRequest: PutContactRequest = {
      date,
      time: start,
      outcomeCode: outcome.outcomeCode,
      notes: `${notePrepend}\n${notes}`,
      sensitive: true,
      alert: false,
    }
    expect(putContactSpy).toHaveBeenCalledWith(contactId, expectedRequest)
    expect(postEnforcementActionsSpy).not.toHaveBeenCalled()
    expect(nextSpy).toHaveBeenCalledTimes(1)
  })
})

describe('getMappedEnforcementActionCodes', () => {
  it.each([['EA05'], ['EA02'], ['EA03'], ['EA08'], ['LCL']])(
    'should map %s to WLS when letter is sent by CASE_ADMIN',
    code => {
      expect(getMappedEnforcementActionCodes([code as EnforcementActionCode], 'CASE_ADMIN')).toEqual(['WLS'])
    },
  )

  it('should not map enforcement actions when letter is not sent by CASE_ADMIN', () => {
    expect(getMappedEnforcementActionCodes(['EA02'], 'USER')).toEqual(['EA02'])
  })

  it('should not map enforcement actions when letterSentBy is undefined', () => {
    expect(getMappedEnforcementActionCodes(['EA02'])).toEqual(['EA02'])
  })

  it('should keep non-letter enforcement actions unchanged', () => {
    expect(getMappedEnforcementActionCodes(['ROM'], 'CASE_ADMIN')).toEqual(['ROM'])
  })

  it('should handle multiple enforcement actions', () => {
    expect(getMappedEnforcementActionCodes(['EA02', 'ROM', 'LCL'], 'CASE_ADMIN')).toEqual(['WLS', 'ROM', 'WLS'])
  })

  it('should return an empty array when no enforcement actions are provided', () => {
    expect(getMappedEnforcementActionCodes([], 'CASE_ADMIN')).toEqual([])
  })
})
