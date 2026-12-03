import { auditService } from '@ministryofjustice/hmpps-audit-client'
import { v4 } from 'uuid'
import * as Sentry from '@sentry/node'
import { Controller } from '../@types'
import ArnsApiClient from '../data/arnsApiClient'
import MasApiClient from '../data/masApiClient'
import { filterContacts, filterContactsMonths } from '../middleware/filterContacts'
import { getUpcomingCheckinDetails } from '../utils/getUpcomingCheckinDetails'
import { hasLocationMonitoring } from '../middleware/checkLocationMonitoring'
import { existsInEMDI } from '../middleware/existsInEMDI'
import logger from '../../logger'
import { getThroughcareRows } from '../utils/throughcare'
import { getCheckinEligibility } from '../utils/getCheckinEligibility'
import { fullName } from '../utils/fullName'

const caseController: Controller<readonly ['getCase'], void> = {
  getCase: hmppsAuthClient => {
    return async function getCase(req, res) {
      const { crn } = req.params as Record<string, string>
      const url = encodeURIComponent(req.url)
      const token = await hmppsAuthClient.getSystemClientToken(res.locals.user.username)
      const masClient = new MasApiClient(token)
      const arnsClient = new ArnsApiClient(token)
      // Preloads semantic search data into OpenSearch for this CRN; fire-and-forget, non-blocking.
      if (res.locals.flags.enableSemanticSearch) {
        masClient.preloadActivitySearch(crn).catch(err => {
          const eventId = Sentry.captureException(err, {
            tags: {
              service: 'Manage a Supervision API',
              operation: 'preloadActivitySearch',
            },
            extra: { crn },
          })
          logger.error(err, `Failed to preload activity search data for crn: ${crn}. Sentry eventId: ${eventId}`)
        })
      }
      const sentenceNumber = (req?.query?.sentenceNumber ?? '') as string
      await auditService.sendAuditMessage({
        action: 'VIEW_MAS_OVERVIEW',
        who: res.locals.user.username,
        subjectId: crn,
        subjectType: 'CRN',
        correlationId: v4(),
        service: 'hmpps-manage-people-on-probation-ui',
      })

      const [
        overview,
        needs,
        sanIndicatorResponse,
        contactResponse,
        practitioner,
        throughcare,
        { offenderCheckinsByCRNResponse, checkinEligibility },
      ] = await Promise.all([
        masClient.getOverview(crn, sentenceNumber),
        arnsClient.getNeeds(crn),
        arnsClient.getSanIndicator(crn),
        masClient.getOverdueOutcomes(crn),
        masClient.getProbationPractitioner(crn),
        res.locals.flags.enableNewOverview
          ? getThroughcareRows(
              token,
              req.session.data.personalDetails?.[crn]?.overview?.noms,
              res.locals.prisoner,
              res.locals.prisonerUnavailable,
            )
          : undefined,
        getCheckinEligibility(token, crn, res.locals),
      ])
      const outcomes = res.locals.flags.enable3MonthsOutcomes
        ? filterContactsMonths(contactResponse?.content)
        : filterContacts(contactResponse?.content)

      const hasDeceased = req.session.data.personalDetails?.[crn]?.overview?.dateOfDeath !== undefined
      const checkinStatus = offenderCheckinsByCRNResponse?.status
      const isEnrolled = checkinStatus === 'VERIFIED' || checkinStatus === 'INACTIVE'
      const deceasedHandlingEnabled = res.locals.flags?.enableDeceasedCheckins === true && hasDeceased
      const hideCheckinsCard = deceasedHandlingEnabled && !isEnrolled
      const deceasedCheckinsName = deceasedHandlingEnabled ? fullName(res.locals.headerPersonName) : undefined
      const hasPractitioner = practitioner ? !practitioner.unallocated : false
      const canAccessCheckins = hasPractitioner && res.locals.flags?.enableESupervisionCheckins === true
      const hasLocationMonitoringData = (res.locals?.sentences || []).some(item =>
        hasLocationMonitoring(item?.licenceConditions, item?.requirements),
      )
      const [upcomingCheckin, personExistsResponse] = await Promise.all([
        getUpcomingCheckinDetails(token, crn, offenderCheckinsByCRNResponse?.status),
        hasLocationMonitoringData ? existsInEMDI(crn, token) : undefined,
      ])
      return res.render('pages/overview', {
        overview,
        needs,
        crn,
        url,
        sanIndicator: sanIndicatorResponse?.sanIndicator,
        personalDetails: req.session.data.personalDetails[crn].overview,
        appointmentsWithoutAnOutcomeCount: outcomes?.length ?? 0,
        hasDeceased,
        hasPractitioner,
        canAccessCheckins,
        locationMonitoringUri: personExistsResponse?.uri,
        personExistsResponse,
        checkinEligibility,
        offenderCheckinsByCRNResponse,
        upcomingCheckin,
        throughcareRows: throughcare?.rows,
        throughcareUnavailable: throughcare?.unavailable,
        hideCheckinsCard,
        deceasedCheckinsName,
      })
    }
  },
}

export default caseController
