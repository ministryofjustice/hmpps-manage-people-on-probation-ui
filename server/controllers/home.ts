import { Controller } from '../@types'

const homeController: Controller<readonly ['getLogin', 'getPlatformHome'], void> = {
  getLogin: _hmppsAuthClient => {
    return async function getLogin(req, res) {
      if (res.locals.hasCaseload) {
        res.redirect(`/practitioner/${res.locals.user.username}`)
      } else {
        res.redirect('/')
      }
    }
  },

  getPlatformHome: _hmppsAuthClient => {
    return async function getPlatformHome(req, res) {
      res.render('pages/platform/home')
    }
  },
}

export default homeController
