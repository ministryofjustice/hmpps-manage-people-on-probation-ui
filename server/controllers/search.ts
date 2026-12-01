import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { Controller } from '../@types'
import sendAuditMessage, { SubjectType } from '../middleware/sendAuditMessage'
import { HmppsAuthClient } from '../data'
import PersonRecordApiClient from '../data/personRecordApiClient'
import { mapResults } from '../utils/mapResults'
import ESupervisionClient from '../data/eSupervisionClient'
import { convertToTitleCase } from '../utils'
import MasApiClient from '../data/masApiClient'
import { Provider, Team, User } from '../data/model/caseload'

const searchController: Controller<
  readonly ['getSearch', 'getPhoto', 'getPractitionerSearch', 'postPractitionerSearch', 'postPractitionerFilter'],
  void
> = {
  getSearch: (hmppsAuthClient: HmppsAuthClient) => {
    return async function getSearch(req, res) {
      req.session.backLink = '/search'
      await sendAuditMessage(res, 'VIEW_MAS_SEARCH', res.locals.user.username, SubjectType.USER)
      if (res.locals.flags.enableSearchV2) {
        const token = await hmppsAuthClient.getSystemClientToken(req.user.username)
        const onlineCheckInsClient = new ESupervisionClient(token)
        const config = {
          results: {
            ...res.locals.searchResults,
            response: {
              ...res.locals.searchResults?.response,
              ...(res.locals.searchResponse
                ? await mapResults(
                    res.locals.searchResponse,
                    res.locals.searchRequest,
                    onlineCheckInsClient,
                    res.locals.flags.enableESUPCheckInPhotosForSearch,
                  )
                : {}),
            },
          },
        }
        return res.render('pages/search-new', config)
      }
      return res.render('pages/search')
    }
  },

  getPhoto: (hmppsAuthClient: HmppsAuthClient) => {
    return async function getPhoto(req, res) {
      let data: Readable
      const token = await hmppsAuthClient.getSystemClientToken(req.user.username)
      if (req.params.prisonerId && res.locals.flags?.enableSearchV2) {
        data = await new PersonRecordApiClient(token).getImageData(req.params.prisonerId as string)
      }

      if (data) {
        res.set('Cache-Control', 'private, max-age=86400')
        res.removeHeader('pragma')
        res.type('image/jpeg')
        await pipeline(Readable.from(data), res)
      } else {
        res.redirect('/assets/images/NoPhoto@2x.png')
      }
    }
  },

  getPractitionerSearch: (hmppsAuthClient: HmppsAuthClient) => {
    return async function getPractitionerSearch(req, res) {
      const { username } = res.locals.user

      // eslint-disable-next-line no-useless-escape
      const regexIgnoreValuesInParentheses = /[\(\)]/

      const { providerCode: providerCodeQuery, teamCode: teamCodeQuery } = req.query as Record<string, string>

      const token = await hmppsAuthClient.getSystemClientToken(username)
      const masClient = new MasApiClient(token)

      const providerCode = providerCodeQuery || ''
      const teamCode = teamCodeQuery || ''

      const { defaultUserDetails, providers, teams, users } = await masClient.getUserProviders(
        username,
        providerCode,
        teamCode,
      )

      let providerOptions = providers.map(({ code, name }) => {
        const option: Provider = { code, name }
        if (providerCode !== '') {
          if (code === providerCode) {
            option.selected = 'selected'
          }
        } else if (name === defaultUserDetails?.homeArea) {
          option.selected = 'selected'
        }
        return option
      })
      providerOptions = providerOptions.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))

      let teamOptions = teams.map(({ code, description }) => {
        const option: Team = { code, description }
        if (teamCode !== '') {
          if (code === teamCode) {
            option.selected = 'selected'
          }
        } else if (description === defaultUserDetails?.team) {
          option.selected = 'selected'
        }
        return option
      })
      teamOptions = teamOptions.sort((a, b) =>
        a.description.localeCompare(b.description, undefined, { sensitivity: 'base' }),
      )

      let userOptions = users.map(user => {
        const { username: staffUsername, nameAndRole, staffCode, email, name } = user
        const option: User = {
          username: staffUsername,
          nameAndRole: convertToTitleCase(nameAndRole, [], regexIgnoreValuesInParentheses),
          staffCode,
          email,
          name,
        }
        return option
      })
      userOptions = userOptions.sort((a, b) =>
        a.nameAndRole.localeCompare(b.nameAndRole, undefined, { sensitivity: 'base' }),
      )

      res.locals.userProviders = providerOptions
      res.locals.userTeams = teamOptions
      res.locals.userStaff = userOptions
      res.locals.providerCode = providerCode
      res.locals.teamCode = teamCode

      return res.render(`pages/practitioner/search`)
    }
  },

  postPractitionerSearch: () => {
    return async function getPractitionerSearch(req, res) {
      const { body } = req
      const username = body?.search?.practitioner?.username
      return res.redirect(`/practitioner/${username}`)
    }
  },

  postPractitionerFilter: (hmppsAuthClient: HmppsAuthClient) => {
    return async function postPractitionerFilter(req, res) {
      const { username } = res.locals.user

      // eslint-disable-next-line no-useless-escape
      const regexIgnoreValuesInParentheses = /[\(\)]/

      const { providerCode: providerCodeQuery, teamCode: teamCodeQuery } = req.query as Record<string, string>

      const token = await hmppsAuthClient.getSystemClientToken(username)
      const masClient = new MasApiClient(token)

      const providerCode = providerCodeQuery || ''
      const teamCode = teamCodeQuery || ''

      const { defaultUserDetails, providers, teams, users } = await masClient.getUserProviders(
        username,
        providerCode,
        teamCode,
      )

      let providerOptions = providers.map(({ code, name }) => {
        const option: Provider = { code, name }
        if (providerCode !== '') {
          if (code === providerCode) {
            option.selected = 'selected'
          }
        } else if (name === defaultUserDetails?.homeArea) {
          option.selected = 'selected'
        }
        return option
      })
      providerOptions = providerOptions.sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))

      let teamOptions = teams.map(({ code, description }) => {
        const option: Team = { code, description }
        if (teamCode !== '') {
          if (code === teamCode) {
            option.selected = 'selected'
          }
        } else if (description === defaultUserDetails?.team) {
          option.selected = 'selected'
        }
        return option
      })
      teamOptions = teamOptions.sort((a, b) =>
        a.description.localeCompare(b.description, undefined, { sensitivity: 'base' }),
      )

      let userOptions = users.map(user => {
        const { username: staffUsername, nameAndRole, staffCode, email, name } = user
        const option: User = {
          username: staffUsername,
          nameAndRole: convertToTitleCase(nameAndRole, [], regexIgnoreValuesInParentheses),
          staffCode,
          email,
          name,
        }
        return option
      })
      userOptions = userOptions.sort((a, b) =>
        a.nameAndRole.localeCompare(b.nameAndRole, undefined, { sensitivity: 'base' }),
      )

      res.locals.userProviders = providerOptions
      res.locals.userTeams = teamOptions
      res.locals.userStaff = userOptions
      res.locals.providerCode = providerCode
      res.locals.teamCode = teamCode

      const response = {
        providers: providerOptions,
        teams: teamOptions,
        users: userOptions,
      }
      res.json(response)
    }
  },
}

export default searchController
