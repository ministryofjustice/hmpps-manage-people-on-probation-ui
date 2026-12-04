import { v4 } from 'uuid'
import { auditService } from '@ministryofjustice/hmpps-audit-client'
import type { ParsedQs } from 'qs'
import { DateTime } from 'luxon'
import type { Controller } from '../@types'
import MasApiClient from '../data/masApiClient'
import { getPersonActivity, overrideDeliusManagedFlag, groupActivitiesByDate } from '../middleware'
import { ACTIVITY_LOG_PAGE_SIZE } from '../properties'
import { checkIsUpdatableContact } from '../data/model/mpopUpdatableContacts'
import { mapPersonActivityWithApprovedContactDisplayNames } from '../utils/contactDisplayNames'
import { isCancelledCheckIn } from '../utils/cancelledCheckIn'
import { ContactTypeCard } from '../data/model/activityLog'
import type { Activity } from '../data/model/schedule'
import { compactActivityLogDate } from '../utils/compactActivityLogDate'
import { isInThePast, toSentenceCase } from '../utils'
import { deepLinkContactTypes, deliusDeepLinkUrl } from '../utils/deliusDeepLinkUrl'
import type { ContactTypeAction } from '../data/model/activityLog'

export const getQueryString = (params: ParsedQs): string[] => {
  const queryParams: string[] = []
  const usedParams = ['view', 'keywords', 'dateFrom', 'dateTo', 'compliance', 'page', 'category', 'hideContact']
  for (const usedParam of usedParams) {
    if (params?.[usedParam]) {
      if (!Array.isArray(params[usedParam])) {
        queryParams.push(`${usedParam}=${params[usedParam]}`)
      } else {
        params[usedParam].forEach(param => queryParams.push(`${usedParam}=${param}`))
      }
    }
  }
  return queryParams
}

const buildContactTypeCardTitle = (activity: Activity): string => {
  const name = activity.displayName || activity.type
  const title =
    activity.isCancelledCheckIn || !activity.description
      ? activity.description || name
      : `${activity.description} - ${name}`
  return toSentenceCase(title)
}

const formatTime = (date: DateTime): string => date.toFormat('h:mma').toLowerCase()

export const buildContactTypeCaption = ({ startDateTime, endDateTime }: Activity): string => {
  const dateText = compactActivityLogDate(startDateTime)
  if (!dateText) return null
  const start = DateTime.fromISO(startDateTime)
  const end = endDateTime ? DateTime.fromISO(endDateTime) : null
  if (!end || !end.isValid || formatTime(end) === formatTime(start)) {
    return `${dateText} at ${formatTime(start)}`
  }
  return `${dateText} from ${formatTime(start)} to ${formatTime(end)}`
}

export const buildContactTypeActions = (activity: Activity, crn: string, url: string): ContactTypeAction[] => {
  const isMpopManageableAppointment = activity.isAppointment && !activity.deliusManaged && !activity.isCancelledCheckIn

  let link = `/case/${crn}/activity/${activity.id}?back=${url}`
  if (isMpopManageableAppointment) {
    link = `/case/${crn}/appointments/appointment/${activity.id}/manage?back=${url}`
  } else if (activity.esupervisionId && !activity.isCancelledCheckIn) {
    link = `/case/${crn}/appointments/${activity.esupervisionId}/check-in/update?back=${url}`
  }

  const name = activity.displayName || activity.type

  if (activity.isCancelledCheckIn) {
    return [
      {
        href: link,
        text: 'View',
        attributes: { 'data-qa': 'view-link' },
      },
    ]
  }

  if (activity.esupervisionId) {
    return [
      {
        href: link,
        text: 'Manage',
        visuallyHiddenText: name,
        attributes: { 'data-qa': 'esup-manage-link' },
      },
    ]
  }

  const shouldPromptToRecordAnOutcome =
    !activity.isUpdatableContact &&
    activity.hasOutcome === false &&
    isInThePast(activity.startDateTime) &&
    activity.editable

  if (shouldPromptToRecordAnOutcome) {
    if (activity.esupervisionId) {
      return [
        {
          href: `/case/${crn}/appointments/${activity.esupervisionId}/check-in/update?back=${url}`,
          text: 'Update',
          attributes: { 'data-qa': 'update-link' },
        },
      ]
    }

    if (activity.deliusManaged) {
      return [
        {
          href: link,
          text: 'View',
          attributes: { 'data-qa': 'view-link', rel: 'noopener noreferrer' },
        },
        buildManageOnDeliusAction(activity, crn, name),
      ]
    }

    return [
      {
        href: `/case/${crn}/appointments/appointment/${activity.id}/manage?back=${url}`,
        text: 'Manage',
        attributes: { 'data-qa': 'manage-link' },
      },
    ]
  }

  const isMpopManageableType = activity.isUpdatableContact || isMpopManageableAppointment
  const actions: ContactTypeAction[] = [
    {
      href: link,
      text: activity.editable && isMpopManageableType ? 'Manage' : 'View',
      visuallyHiddenText: name,
      attributes: { 'data-qa': 'view-link', rel: 'noopener noreferrer' },
    },
  ]
  if (activity.editable && !isMpopManageableType) {
    actions.push(buildManageOnDeliusAction(activity, crn, name))
  }
  return actions
}

const buildManageOnDeliusAction = (activity: Activity, crn: string, name: string): ContactTypeAction => {
  let href: string
  if (deepLinkContactTypes.includes(activity.type) && activity.eventNumber) {
    const component = activity.type === 'CP/UPW - Appointment/Attendance (NS)' ? 'UPWWorksheet' : 'DrugHistory'
    href = deliusDeepLinkUrl(component, crn, activity.eventNumber)
  } else {
    href = deliusDeepLinkUrl('UpdateContact', crn, activity.id)
  }

  return {
    href,
    text: 'Manage on NDelius',
    visuallyHiddenText: `${name} (opens in new tab)`,
    attributes: {
      'data-qa': 'manage-on-delius-link',
      target: '_blank',
      rel: 'external noopener noreferrer',
    },
  }
}

export const buildContactTypeResults = (
  activities: Activity[] = [],
  crn: string = '',
  url: string = '',
): ContactTypeCard[] =>
  activities.map(activity => ({
    titleCaption: { text: buildContactTypeCaption(activity) },
    title: { text: buildContactTypeCardTitle(activity) },
    actions: { items: buildContactTypeActions(activity, crn, url) },
  }))

const activityLogController: Controller<
  readonly ['getOrPostActivityLog', 'getActivity', 'redirectToActivityLog'],
  void
> = {
  redirectToActivityLog: () => {
    return async function redirectToActivityLog(req, res) {
      const { keywords = '', compliance = [] } = req.query
      const { crn } = req.params as Record<string, string>
      req.session.activityLogFilters = {
        keywords,
        compliance: Array.isArray(compliance) ? compliance : [compliance],
        crn,
      }
      return res.redirect(`/case/${crn}/activity-log`)
    }
  },
  getOrPostActivityLog: hmppsAuthClient => {
    return async function getOrPostActivityLog(req, res) {
      const { params } = req
      const { crn } = params as Record<string, string>

      if (req.query?.showSuccessBanner) {
        req.flash('contactCreated', req.query?.uploadFailed ? 'uploadFailed' : 'success')
        const cleanParams = new URLSearchParams(req.query as Record<string, string>)
        cleanParams.delete('showSuccessBanner')
        cleanParams.delete('uploadFailed')
        const cleanQuery = cleanParams.toString()
        return res.redirect(cleanQuery ? `${req.path}?${cleanQuery}` : req.path)
      }

      const { query } = req
      const { view = '' } = query
      const page = query.submit ? '0' : (query.page ?? '0')
      let currentView = view
      if (req?.query?.view === 'compact') {
        res.locals.compactView = true
        currentView = 'compact'
      } else {
        res.locals.defaultView = true
      }

      const [tierCalculation, personActivityResponse] = await getPersonActivity(req, res, hmppsAuthClient)
      let personActivity = personActivityResponse
      const queryParams = getQueryString(query)
      const currentPage = Number.parseInt(page as string, 10)
      const pageSize = ACTIVITY_LOG_PAGE_SIZE
      const resultsStart = currentPage > 0 ? pageSize * currentPage + 1 : 1
      let resultsEnd = currentPage > 0 ? (currentPage + 1) * pageSize : pageSize
      if (personActivity?.totalResults >= resultsStart && personActivity?.totalResults <= resultsEnd) {
        resultsEnd = personActivity.totalResults
      }
      personActivity = mapPersonActivityWithApprovedContactDisplayNames(personActivity, res.locals.flags)
      personActivity.activities = personActivity.activities.map(activity => ({
        ...activity,
        isCancelledCheckIn: isCancelledCheckIn(activity),
        isUpdatableContact: checkIsUpdatableContact(activity.type, res.locals.flags),
      }))

      await auditService.sendAuditMessage({
        action: 'VIEW_MAS_ACTIVITY_LOG',
        who: res.locals.user.username,
        subjectId: crn,
        subjectType: 'CRN',
        correlationId: v4(),
        service: 'hmpps-manage-people-on-probation-ui',
      })
      const baseUrl = req.url.split('?')[0]

      const showContactInformationWarning = res.locals.flags?.showContactInformationWarning === true
      const showContactCards = res.locals.flags?.enableContactCardDesign20261126Squad3 === true

      return res.render('pages/contact-log', {
        personActivity,
        crn,
        query: req.session.activityLogFilters,
        queryParams,
        page,
        view: currentView,
        tierCalculation,
        url: encodeURIComponent(req.url),
        baseUrl,
        resultsStart,
        resultsEnd,
        errorMessages: req.session.errorMessages,
        groupedActivities: groupActivitiesByDate(personActivity.activities)(req, res),
        showContactInformationWarning,
        ...(showContactCards && {
          contactTypeResults: buildContactTypeResults(personActivity.activities, crn, encodeURIComponent(req.url)),
        }),
      })
    }
  },
  getActivity: hmppsAuthClient => {
    return async function getActivity(req, res) {
      const { crn, id } = req.params as Record<string, string>
      const { back } = req.query
      if (req.query?.showSuccessBanner) {
        req.flash('contactUpdated', req.query?.uploadFailed === 'true' ? 'uploadFailed' : 'success')
        const cleanParams = new URLSearchParams(req.query as Record<string, string>)
        cleanParams.delete('showSuccessBanner')
        cleanParams.delete('uploadFailed')
        const cleanQuery = cleanParams.toString()
        return res.redirect(cleanQuery ? `${req.path}?${cleanQuery}` : req.path)
      }
      const contactUpdatedFlash = req.flash('contactUpdated')?.[0]
      const showSuccessBanner = !!contactUpdatedFlash
      const uploadFailed = contactUpdatedFlash === 'uploadFailed'

      let { url } = req
      url = encodeURIComponent(url)
      const token = await hmppsAuthClient.getSystemClientToken(res.locals.user.username)
      const masClient = new MasApiClient(token)
      const response = await masClient.getPersonAppointment(crn, id, res.locals.flags)
      const personAppointment = {
        ...response,
        appointment:
          res.locals.flags?.enablePreSentence === false
            ? overrideDeliusManagedFlag([response?.appointment])(req, res)[0]
            : response?.appointment,
      }

      const isEarlyTermination =
        res.locals.flags?.enableEarlyTermination20261103Squad3 &&
        personAppointment.appointment.displayName === 'Early termination request'

      const isUpdatableContact = checkIsUpdatableContact(personAppointment?.appointment?.type, res.locals.flags)

      if (isUpdatableContact) {
        personAppointment.appointment.isUpdatableContact = true
      } else {
        personAppointment.appointment.isUpdatableContact = false
      }
      personAppointment.appointment.isCancelledCheckIn = isCancelledCheckIn(personAppointment.appointment)
      if (
        personAppointment.appointment.isAppointment &&
        !personAppointment.appointment.deliusManaged &&
        !personAppointment.appointment.isCancelledCheckIn
      ) {
        if (back) {
          return res.redirect(`/case/${crn}/appointments/appointment/${id}/manage?back=${back}`)
        }
        return res.redirect(`/case/${crn}/appointments/appointment/${id}/manage`)
      }
      const isActivityLog = true
      const queryParams = getQueryString(req.query as Record<string, string>)
      await auditService.sendAuditMessage({
        action: 'VIEW_MAS_ACTIVITY_LOG_DETAIL',
        who: res.locals.user.username,
        subjectId: crn,
        subjectType: 'CRN',
        correlationId: v4(),
        service: 'hmpps-manage-people-on-probation-ui',
      })
      return res.render('pages/appointments/appointment', {
        queryParams,
        back,
        personAppointment,
        crn,
        id,
        url,
        isActivityLog,
        showSuccessBanner,
        uploadFailed,
        isEarlyTermination,
      })
    }
  },
}

export default activityLogController
