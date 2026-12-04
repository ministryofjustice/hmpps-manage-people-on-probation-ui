import * as cheerio from 'cheerio'
import { createNunjucksTestEnv } from '../../../testutils/nunjucksTestEnv'
import { Activity } from '../../../data/model/schedule'
import { deepLinkContactTypes, isInThePast } from '../../../utils'

const crn = 'X000001'
const url = encodeURIComponent('/case/X000001/activity-log')
const esupervisionId = '7fa85f64-5717-4562-b3fc-2c963f66afa6'

const entry = (overrides: Partial<Activity> = {}): Partial<Activity> => ({
  id: '33',
  type: 'Court appearance',
  displayName: 'Court appearance',
  startDateTime: '2023-02-09T09:00:00.000Z',
  hasOutcome: true,
  isUpdatableContact: false,
  editable: false,
  ...overrides,
})

const render = (activity: Partial<Activity>) => {
  const env = createNunjucksTestEnv()
  return cheerio.load(
    env.renderString('{% include "pages/contact-log/_compact-timeline-entry.njk" %}', {
      crn,
      url,
      entry: activity,
      isInThePast,
      deepLinkContactTypes,
    }),
  )
}

const linkText = ($: cheerio.CheerioAPI, qa: string): string =>
  $(`[data-qa="${qa}"]`).clone().find('.govuk-visually-hidden').remove().end().text().trim()

describe('Contact log compact timeline entry', () => {
  it('renders a View link for a cancelled check in', () => {
    const $ = render(entry({ isCancelledCheckIn: true, esupervisionId }))

    expect(linkText($, 'view-link')).toBe('View')
    expect($('[data-qa="view-link"]').attr('href')).toBe(`/case/${crn}/activity/33?back=${url}`)
    expect($('[data-qa="esup-manage-link"]')).toHaveLength(0)
  })

  it('renders a Manage link for an active e-supervision check in', () => {
    const $ = render(entry({ esupervisionId, isCancelledCheckIn: false }))

    expect(linkText($, 'esup-manage-link')).toBe('Manage')
    expect($('[data-qa="esup-manage-link"]').attr('href')).toBe(
      `/case/${crn}/appointments/${esupervisionId}/check-in/update?back=${url}`,
    )
    expect($('[data-qa="view-link"]')).toHaveLength(0)
  })

  it('prompts to record an outcome with a Manage link for an MPOP manageable contact', () => {
    const $ = render(
      entry({
        isUpdatableContact: false,
        hasOutcome: false,
        deliusManaged: false,
        editable: true,
      }),
    )

    expect(linkText($, 'manage-link')).toBe('Manage')
    expect($('[data-qa="manage-link"]').attr('href')).toBe(
      `/case/${crn}/appointments/appointment/33/manage?back=${url}`,
    )
    expect($('[data-qa="view-link"]')).toHaveLength(0)
    expect($('[data-qa="manage-on-delius-link"]')).toHaveLength(0)
  })

  it('prompts Delius-managed contacts to View and Manage on NDelius', () => {
    const $ = render(
      entry({
        isUpdatableContact: false,
        hasOutcome: false,
        deliusManaged: true,
        editable: true,
      }),
    )

    expect(linkText($, 'view-link')).toBe('View')
    expect($('[data-qa="view-link"]').attr('href')).toBe(`/case/${crn}/activity/33?back=${url}`)
    expect(linkText($, 'manage-on-delius-link')).toContain('Manage on NDelius')
    expect($('[data-qa="manage-on-delius-link"]').attr('href')).toBeTruthy()
  })

  it('renders Manage for an editable MPOP contact', () => {
    const $ = render(
      entry({
        isUpdatableContact: true,
        hasOutcome: true,
        editable: true,
      }),
    )

    expect(linkText($, 'view-link')).toBe('Manage')
    expect($('[data-qa="view-link"]').attr('href')).toBe(`/case/${crn}/activity/33?back=${url}`)
    expect($('[data-qa="manage-on-delius-link"]')).toHaveLength(0)
  })

  it('renders Manage for an editable MPOP appointment', () => {
    const $ = render(
      entry({
        isAppointment: true,
        deliusManaged: false,
        isUpdatableContact: true,
        hasOutcome: true,
        editable: true,
      }),
    )

    expect(linkText($, 'view-link')).toBe('Manage')
    expect($('[data-qa="view-link"]').attr('href')).toBe(`/case/${crn}/appointments/appointment/33/manage?back=${url}`)
  })

  it('renders View and Manage on NDelius for an editable non-MPOP contact', () => {
    const $ = render(
      entry({
        isUpdatableContact: false,
        hasOutcome: true,
        editable: true,
      }),
    )

    expect(linkText($, 'view-link')).toBe('View')
    expect(linkText($, 'manage-on-delius-link')).toContain('Manage on NDelius')
    expect($('[data-qa="manage-on-delius-link"]').attr('href')).toBeTruthy()
  })

  it('renders only View for a non-editable contact', () => {
    const $ = render(entry({ editable: false, hasOutcome: true }))

    expect(linkText($, 'view-link')).toBe('View')
    expect($('[data-qa="manage-link"]')).toHaveLength(0)
    expect($('[data-qa="manage-on-delius-link"]')).toHaveLength(0)
  })

  it('uses Manage on NDelius for drug and UPW deep-link contact types', () => {
    const drugTest = render(
      entry({
        type: 'Drug Test Details',
        eventNumber: '7',
        editable: true,
        hasOutcome: true,
      }),
    )
    expect(linkText(drugTest, 'manage-on-delius-link')).toContain('Manage on NDelius')
    expect(drugTest('[data-qa="manage-on-delius-link"]').attr('href')).toContain('component=DrugHistory')
    expect(drugTest('[data-qa="manage-on-delius-link"]').attr('href')).toContain('EventNumber=7')
    expect(linkText(drugTest, 'view-link')).toBe('View')

    const upw = render(
      entry({
        type: 'CP/UPW - Appointment/Attendance (NS)',
        eventNumber: '8',
        editable: true,
        hasOutcome: true,
      }),
    )
    expect(linkText(upw, 'manage-on-delius-link')).toContain('Manage on NDelius')
    expect(upw('[data-qa="manage-on-delius-link"]').attr('href')).toContain('component=UPWWorksheet')
    expect(upw('[data-qa="manage-on-delius-link"]').attr('href')).toContain('EventNumber=8')
    expect(linkText(upw, 'view-link')).toBe('View')
  })

  it('does not prompt for an outcome for a future appointment', () => {
    const $ = render(
      entry({
        startDateTime: '2099-02-09T09:00:00.000Z',
        isUpdatableContact: false,
        hasOutcome: false,
        editable: true,
      }),
    )

    expect($('[data-qa="manage-link"]')).toHaveLength(0)
    expect(linkText($, 'view-link')).toBe('View')
  })

  it('renders only View for an updatable contact that is not editable', () => {
    const $ = render(entry({ isUpdatableContact: true, editable: false, hasOutcome: true }))

    expect(linkText($, 'view-link')).toBe('View')
  })

  it('uses the UpdateContact deep link when an NDelius contact has no event number', () => {
    const $ = render(
      entry({
        type: 'Drug Test Details',
        eventNumber: undefined,
        editable: true,
        hasOutcome: true,
      }),
    )

    expect($('[data-qa="manage-on-delius-link"]').attr('href')).toContain('component=UpdateContact')
    expect($('[data-qa="manage-on-delius-link"]').attr('href')).toContain('contactID=33')
  })
})
