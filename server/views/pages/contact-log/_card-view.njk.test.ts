import * as cheerio from 'cheerio'
import { createNunjucksTestEnv } from '../../../testutils/nunjucksTestEnv'
import { ContactTypeCard } from '../../../data/model/activityLog'

const env = createNunjucksTestEnv()

const render = (contactTypeResults: ContactTypeCard[]): cheerio.CheerioAPI =>
  cheerio.load(env.renderString('{% include "pages/contact-log/_card-view.njk" %}', { contactTypeResults }))

const card = (overrides: Partial<ContactTypeCard> = {}): ContactTypeCard => ({
  titleCaption: { text: 'Thu 9 Feb 2023' },
  title: { text: 'Home visit' },
  actions: { items: [{ href: '/add', text: 'Add' }] },
  ...overrides,
})

const caption = ($: cheerio.CheerioAPI, index: number): string =>
  $('.app-contact-type-card__caption').eq(index).text().trim()

const title = ($: cheerio.CheerioAPI, index: number): string =>
  $('.govuk-summary-card__title').eq(index).clone().find('.app-contact-type-card__caption').remove().end().text().trim()

describe('Contact log card view', () => {
  it('renders nothing when there are no contact type results', () => {
    expect(render([])('.govuk-summary-card')).toHaveLength(0)
  })

  it('renders a card per contact type result', () => {
    const $ = render([card(), card({ title: { text: 'Office visit' } }), card()])
    expect($('.govuk-summary-card.app-contact-type-card')).toHaveLength(3)
    expect(title($, 1)).toBe('Office visit')
  })

  it('shows the caption on each card', () => {
    const $ = render([card(), card({ titleCaption: { text: 'Wed 8 Feb 2023' } })])
    expect(caption($, 0)).toBe('Thu 9 Feb 2023')
    expect(caption($, 1)).toBe('Wed 8 Feb 2023')
  })

  it('renders the actions on each card', () => {
    const $ = render([card()])
    const link = $('.govuk-summary-card__actions a')
    expect(link.attr('href')).toBe('/add')
    expect(link.clone().find('.govuk-visually-hidden').remove().end().text().trim()).toBe('Add')
  })
})
