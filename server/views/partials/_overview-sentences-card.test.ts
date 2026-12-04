import * as cheerio from 'cheerio'
import { createNunjucksTestEnv } from '../../testutils/nunjucksTestEnv'
import { SentencesOverviewRow } from '../../utils/sentencesOverview'
import { normaliseText } from '../../testutils/normaliseText'

const collapseBlankLines = (input: string) => input.replace(/(\n(\s*))+$/gm, '')
const render = (context: Record<string, unknown>) => {
  const env = createNunjucksTestEnv()
  return collapseBlankLines(env.render('partials/_overview-sentences-card.njk', context))
}

const baseSentenceRow: SentencesOverviewRow = {
  eventNumber: '4',
  order: 'CJA - Deferred Sentence',
  startDate: '2026-11-30',
  endDate: '2027-01-30',
  length: 2,
  elapsed: '3 days',
  mainOffence: 'Fraud',
  additionalOffencesCount: 2,
  requirements: [{ text: 'Some requirement' }, { text: 'Another requirement' }],
  licenceConditions: [{ text: 'Licence condition' }],
}

describe('Overview sentences card', () => {
  it('renders the sentence card with one sentence', () => {
    const html = render({
      crn: 'X456123',
      cardClasses: 'app-summary-card--light',
      sentencesRows: [baseSentenceRow],
    })

    expect(html).toMatchSnapshot()
  })

  it('makes the card title plural if there are several sentences', () => {
    const html = render({
      sentencesRows: [baseSentenceRow, baseSentenceRow],
    })
    const $ = cheerio.load(html)

    expect(normaliseText($('h3').text())).toEqual('Sentences')
  })

  it('renders the sentence card when there are no sentences', () => {
    const html = render({
      crn: 'X456123',
      sentencesRows: [] as SentencesOverviewRow[],
    })

    expect(html).toMatchSnapshot()
  })

  it('renders the sentence name as Pre-sentence if there is no order data', () => {
    const html = render({
      sentencesRows: [
        {
          ...baseSentenceRow,
          order: undefined,
        },
      ],
    })
    const $ = cheerio.load(html)

    expect(normaliseText($('.govuk-details__summary-text').text())).toEqual('Pre-sentence')
    expect(normaliseText($('[data-qa="orderValue"]').text())).toEqual('Pre-sentence')
  })

  it('does not show requirements or licence conditions if there are none', () => {
    const html = render({
      sentencesRows: [
        {
          ...baseSentenceRow,
          requirements: [],
          licenceConditions: [],
        },
      ],
    })
    const $ = cheerio.load(html)

    expect($('[data-qa="requirementsLabel"], [data-qa="requirementsValue"]').length).toEqual(0)
    expect($('[data-qa="licenceConditionsLabel"], [data-qa="licenceConditionsValue"]').length).toEqual(0)
  })

  it('renders an EMDI link for requirements and licence conditions with location monitoring', () => {
    const html = render({
      sentencesRows: [
        {
          ...baseSentenceRow,
          requirements: [{ text: 'Location Monitoring', emdiUrl: 'https://emdi/X456789' }],
          licenceConditions: [{ text: 'Location Monitoring', emdiUrl: 'https://emdi/X456789' }],
        },
      ],
    })
    const $ = cheerio.load(html)

    const requirementEmdiLink = $('[data-qa="requirementsEMDILink"]')

    expect($('[data-qa="requirementsValue"]').text()).toContain('Location Monitoring')
    expect(requirementEmdiLink).toHaveLength(1)
    expect(normaliseText(requirementEmdiLink.text())).toEqual('View (GPS tagging) Trail Monitoring data')
    expect(requirementEmdiLink.attr('href')).toEqual('https://emdi/X456789')

    const licenceConditionEmdiLink = $('[data-qa="licenceConditionsEMDILink"]')

    expect($('[data-qa="licenceConditionsValue"]').text()).toContain('Location Monitoring')
    expect(licenceConditionEmdiLink).toHaveLength(1)
    expect(normaliseText(licenceConditionEmdiLink.text())).toEqual('View (GPS tagging) Trail Monitoring data')
    expect(licenceConditionEmdiLink.attr('href')).toEqual('https://emdi/X456789')
  })
})
