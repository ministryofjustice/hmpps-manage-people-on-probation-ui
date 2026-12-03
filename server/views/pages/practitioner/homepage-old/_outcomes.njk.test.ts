import * as cheerio from 'cheerio'
import { createNunjucksTestEnv } from '../../../../testutils/nunjucksTestEnv'

const render = (input: Record<string, unknown>) => {
  const env = createNunjucksTestEnv()
  return env.render('pages/practitioner/homepage-old/_outcomes.njk', input)
}

describe('pages/practitioner/homepage-old/_outcomes.njk', () => {
  it('renders the feature disabled message when disableUserAppointments is set', () => {
    const html = render({ outcomes: [], disableUserAppointments: true })
    const $ = cheerio.load(html)

    expect($('[data-qa="outcomesFeatureDisabled"]').text()).toContain('Outcomes to log are currently unavailable.')
    expect($('[data-qa="outcomesTimeoutError"]')).toHaveLength(0)
  })

  it('renders the timeout error message when appointmentsTimeoutError is set and disableUserAppointments is not', () => {
    const html = render({ outcomes: [], appointmentsTimeoutError: true })
    const $ = cheerio.load(html)

    expect($('[data-qa="outcomesTimeoutError"]').text()).toContain('Outcomes to log are currently unavailable.')
    expect($('[data-qa="outcomesFeatureDisabled"]')).toHaveLength(0)
  })

  it('renders the no outcomes message when neither flag nor timeout error is set', () => {
    const html = render({ outcomes: [] })
    const $ = cheerio.load(html)

    expect(html).toContain('There are no outcomes to log.')
    expect($('[data-qa="outcomesFeatureDisabled"]')).toHaveLength(0)
    expect($('[data-qa="outcomesTimeoutError"]')).toHaveLength(0)
  })
})
