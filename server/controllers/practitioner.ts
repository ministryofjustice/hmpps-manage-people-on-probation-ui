import { DateTime } from 'luxon'
import { auditService } from '@ministryofjustice/hmpps-audit-client'
import { v4 } from 'uuid'
import getPaginationLinks, { Pagination } from '@ministryofjustice/probation-search-frontend/utils/pagination'
import { addParameters } from '@ministryofjustice/probation-search-frontend/utils/url'
import { Controller } from '../@types'
import config from '../config'
import DeliusClient, { Homepage } from '../data/deliusClient'
import MasApiClient from '../data/masApiClient'
import { UserAppontment } from '../data/model/caseload'
import { EnforcementContact, EnforcementContactsResponse } from '../data/model/schedule'
import sendAuditMessage, { SubjectType } from '../middleware/sendAuditMessage'
import TierApiClient from '../data/tierApiClient'

const practitionerController: Controller<
  readonly [
    'getPractitioner',
    'getPractitionerOld',
    'getPractitionerCaseload',
    'postPractitionerCaseload',
    'showCaseload',
  ],
  void
> = {
  getPractitioner: hmppsAuthClient => {
    return async function getPractitionerHome(req, res) {
      if (!res.locals.flags?.enableDeliusClient)
        return practitionerController.getPractitionerOld(hmppsAuthClient)(req, res)
      const practitionerUsername = req.params?.username as string
      const token = await hmppsAuthClient.getSystemClientToken(res.locals.user.username)
      const deliusClient = new DeliusClient(token)
      const homePage: Homepage = await deliusClient.getHomepage(practitionerUsername)
      const { appointmentsRequiringOutcome } = homePage
      const { appointmentsRequiringOutcomeCount } = homePage

      const pageNum: number = req.query.page ? Number.parseInt(req.query.page as string, 10) : 1

      const masClient = new MasApiClient(token)

      let enforcementActions: EnforcementContact[] = []
      const enforcementContactResponse: EnforcementContactsResponse = res.locals.flags?.disableEnforcementContacts
        ? { size: 0, page: 0, totalResults: 0, totalPages: 0, enforcementContacts: [], timeoutError: undefined }
        : await masClient.getEnforcementContacts(
            practitionerUsername,
            (pageNum - 1).toString(),
            true,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            res.locals.flags,
          )
      enforcementActions = enforcementContactResponse.enforcementContacts

      const { upcomingAppointments } = homePage
      const url = encodeURIComponent(req.url)
      await sendAuditMessage(res, 'VIEW_MAS_HOME', res.locals.user.username, SubjectType.USER)
      return res.render('pages/practitioner/homepage/homepage', {
        practitionerUsername,
        isPractitioner: practitionerUsername === res.locals.user.username,
        upcomingAppointments: upcomingAppointments ?? [],
        appointmentsRequiringOutcome: appointmentsRequiringOutcome ?? [],
        appointmentsRequiringOutcomeCount,
        enforcementActions: enforcementActions ?? [],
        url,
        appointmentsTimeoutError: homePage.timeoutError,
        enforcementTimeoutError: enforcementContactResponse.timeoutError,
        delius_link: config.delius.link,
        oasys_link: config.oaSys.link,
        interventions_link: config.interventions.link,
        recall_link: config.recall.link,
        cas1_link: config.cas1.link,
        cas3_link: config.cas3.link,
        caval_link: config.caval.link,
        epf2_link: config.epf2.link,
      })
    }
  },

  getPractitionerOld: hmppsAuthClient => {
    return async function getPractitionerHomeOld(req, res) {
      const practitionerUsername = req.params?.username as string
      const token = await hmppsAuthClient.getSystemClientToken(res.locals.user.username)
      const masClient = new MasApiClient(token)
      let homepage: UserAppontment
      if (!res.locals.flags?.disableUserAppointments) {
        const today = DateTime.now().setZone('Europe/London').startOf('day')
        const fromDate = res.locals.flags?.enable3MonthsOutcomes
          ? today.minus({ months: 3 })
          : today.minus({ years: 2 })
        homepage = res.locals.flags?.enableHomePageV2API
          ? await masClient.getUserAppointmentsV2(
              practitionerUsername,
              fromDate.toFormat('yyyy-MM-dd') as unknown as string,
            )
          : await masClient.getUserAppointments(res.locals.user.username)
      } else {
        homepage = { appointments: [], outcomes: [], totalAppointments: 0, totalOutcomes: 0, timeoutError: undefined }
      }
      const {
        appointments,
        outcomes,
        totalAppointments,
        totalOutcomes,
        timeoutError: appointmentsTimeoutError,
      } = homepage
      const pageNum: number = req.query.page ? Number.parseInt(req.query.page as string, 10) : 1

      let enforcementActions: EnforcementContact[] = []
      const enforcementContactResponse: EnforcementContactsResponse = res.locals.flags?.disableEnforcementContacts
        ? { size: 0, page: 0, totalResults: 0, totalPages: 0, enforcementContacts: [], timeoutError: undefined }
        : await masClient.getEnforcementContacts(
            practitionerUsername,
            (pageNum - 1).toString(),
            true,
            undefined,
            undefined,
            undefined,
            undefined,
            undefined,
            res.locals.flags,
          )
      enforcementActions = enforcementContactResponse.enforcementContacts
      const appointmentsRequiringOutcome = outcomes
      const url = encodeURIComponent(req.url)
      return res.render('pages/practitioner/homepage-old/homepage', {
        practitionerUsername,
        isPractitioner: practitionerUsername === res.locals.user.username,
        homepage,
        totalAppointments,
        totalOutcomes,
        appointments: appointments ?? [],
        outcomes: appointmentsRequiringOutcome ?? [],
        enforcementActions: enforcementActions ?? [],
        enforcementTimeoutError: enforcementContactResponse.timeoutError,
        appointmentsTimeoutError,
        disableUserAppointments: res.locals.flags?.disableUserAppointments,
        disableEnforcementContacts: res.locals.flags?.disableEnforcementContacts,
        url,
        delius_link: config.delius.link,
        oasys_link: config.oaSys.link,
        interventions_link: config.interventions.link,
        recall_link: config.recall.link,
        cas1_link: config.cas1.link,
        cas3_link: config.cas3.link,
        caval_link: config.caval.link,
        epf2_link: config.epf2.link,
      })
    }
  },

  showCaseload: hmppsAuthClient => {
    return async function showCaseload(req, res, _next, args) {
      const token = await hmppsAuthClient.getSystemClientToken(res.locals.user.username)
      const masClient = new MasApiClient(token)

      const { sortBy: sortByQuery = 'nameOrCrn.asc' } = req.query as Record<string, string>
      const pageNum: number = req.query.page
        ? Number.parseInt(req.query.page as string, config.apis.masApi.pageSize)
        : 1

      const caseload = await masClient.searchUserCaseload(
        res.locals.user.username,
        (pageNum - 1).toString(),
        sortByQuery,
        req.session.caseFilter,
      )
      const uniqueCrns = [...new Set(caseload?.caseload?.map(item => item.crn))].filter(Boolean)
      const tierClient = new TierApiClient(token)
      const tiers = await tierClient.getTiers(uniqueCrns)
      const { filter } = args

      const url = encodeURIComponent(req.url)

      let newCaseload = caseload
      const currentNavSection = 'yourCases'
      await auditService.sendAuditMessage({
        action: 'VIEW_MAS_CASELOAD',
        who: res.locals.user.username,
        subjectId: res.locals.user.username,
        subjectType: 'USER',
        correlationId: v4(),
        service: 'hmpps-manage-people-on-probation-ui',
      })
      const pagination: Pagination = getPaginationLinks(
        req.query.page ? pageNum : 1,
        caseload?.totalPages || 0,
        caseload?.totalElements || 0,
        page => addParameters(req, { page: page.toString() }),
        caseload?.pageSize || 10,
      )
      if (caseload) {
        newCaseload = {
          ...caseload,
          sortedBy: req?.query?.sortBy ? (req.query.sortBy as string) : caseload.sortedBy,
          caseload: caseload?.caseload?.map(val => ({
            ...val,
            newCase: val.allocatedOn ? DateTime.fromISO(val.allocatedOn) >= DateTime.now().minus({ days: 21 }) : false,
            tier: tiers ? tiers[val.crn]?.tierScore : undefined,
          })),
        }
      }
      res.render('pages/practitioner/caseload/minimal-cases', {
        pagination,
        caseload: newCaseload,
        currentNavSection,
        filter,
        url,
        tiers,
      })
    }
  },
  postPractitionerCaseload: hmppsAuthClient => {
    return async function postCase(req, res, next) {
      req.session.caseFilter = {
        nameOrCrn: req.body.nameOrCrn,
        sentenceCode: req.body.sentenceCode,
        nextContactCode: req.body.nextContactCode,
      }
      await practitionerController.showCaseload(hmppsAuthClient)(req, res, next, {
        filter: req.session.caseFilter,
      })
    }
  },
  getPractitionerCaseload: hmppsAuthClient => {
    return async function getCase(req, res, next) {
      req.session.backLink = '/case'
      if (req.query.clear === 'true') {
        req.session.caseFilter = {
          nameOrCrn: null,
          sentenceCode: null,
          nextContactCode: null,
        }
      }
      await practitionerController.showCaseload(hmppsAuthClient)(req, res, next, {
        filter: req.session.caseFilter,
      })
    }
  },
}

export default practitionerController
