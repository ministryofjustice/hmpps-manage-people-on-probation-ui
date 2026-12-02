import Page from '../pages'
import AlertsPage from '../pages/alerts'
import OverviewPage from '../pages/overview'

context('Alerts Dashboard', () => {
  afterEach(() => {
    cy.task('resetMocks')
  })
  it('Alerts page renders "No alerts" message when the list is empty', () => {
    cy.task('stubNoUserAlerts', { token: 'token-no-alerts' })
    cy.visit('/practitioner/USER1/alerts')
    const page = Page.verifyOnPage(AlertsPage)
    page.noAlertsMessage().should('be.visible')
    page.getElement('[data-qa="alertsTable"]').should('not.exist')
    page.getElement('[data-qa="clearSelectedAlerts"]').should('not.exist')
  })

  it('Alerts page renders ARNS Unavailable message if 500 response', () => {
    cy.task('stubArnsUnavailable')
    cy.visit('/practitioner/USER1/alerts')
    const page = Page.verifyOnPage(AlertsPage)
    cy.get('.govuk-error-summary__list').should(
      'contain.text',
      'Risk information from the Assess and plan service is currently unavailable.',
    )
    page.getElement('[data-qa="alertRisk"]').should('contain.text', 'UNKNOWN')
  })

  it('Alerts page does not render ARNS Unavailable message if 404 response', () => {
    cy.task('stubArnsUnavailable', 404)
    cy.visit('/practitioner/USER1/alerts')
    const page = Page.verifyOnPage(AlertsPage)
    cy.get('[data-module=govuk-error-summary]').should('not.exist')
    page.getElement('[data-qa="alertRisk"]').should('contain.text', 'UNKNOWN')
  })
  it('Alerts page renders ARNS Unavailable message if server error', () => {
    cy.task('stubArnsServerError')
    cy.visit('/practitioner/USER1/alerts')
    const page = Page.verifyOnPage(AlertsPage)
    cy.get('.govuk-error-summary__list').should(
      'contain.text',
      'Risk information from the Assess and plan service is currently unavailable.',
    )
    page.getElement('[data-qa="alertRisk"]').should('contain.text', 'UNKNOWN')
  })

  it('Alerts page renders alerts when they exist', () => {
    cy.visit('/practitioner/USER1/alerts')
    const page = Page.verifyOnPage(AlertsPage)
    page.noAlertsMessage().should('not.exist')
    page
      .getElement('[data-qa="alertsTable"]')
      .should('be.visible')
      .within(() => {
        cy.get('tbody tr')
          .first()
          .within(() => {
            cy.get('[data-qa="alertPerson"]').invoke('text').should('contain', 'Wolff, Caroline')
            cy.get('[data-qa="alertDate"]').invoke('text').should('contain', '10 Jul 2025')

            cy.get('.alert-checkbox')
              .invoke('attr', 'aria-label')
              .should('equal', 'Select alert for Caroline Wolff on 10 July 2025')
          })
        cy.get('tbody tr')
          .eq(3)
          .within(() => {
            cy.get('[data-qa="alertPerson"]').invoke('text').should('contain', 'Berge, Alton')
            cy.get('[data-qa="alertDate"]').invoke('text').should('contain', '9 Jul 2025')

            cy.get('.alert-checkbox')
              .invoke('attr', 'aria-label')
              .should('equal', 'Select alert for Alton Berge on 9 July 2025')
          })
      })

    page.getElement('[data-qa="clearSelectedAlerts"]').should('be.visible')
  })

  it('Select all alerts button aria is set based on if all alerts are selected', () => {
    cy.visit('/practitioner/USER1/alerts')
    Page.verifyOnPage(AlertsPage)
    cy.get('button[id="select-all-alerts"]').invoke('attr', 'aria-pressed').should('equal', 'false')
    cy.get('button[id="select-all-alerts"]').click()
    cy.get('button[id="select-all-alerts"]').invoke('attr', 'aria-pressed').should('equal', 'true')
    cy.get('.alert-checkbox').eq(0).click()
    cy.get('button[id="select-all-alerts"]').invoke('attr', 'aria-pressed').should('equal', 'false')
    cy.get('button[id="select-all-alerts"]').click()
    cy.get('button[id="select-all-alerts"]').invoke('attr', 'aria-pressed').should('equal', 'true')
    cy.get('button[id="select-all-alerts"]').click()
    cy.get('button[id="select-all-alerts"]').invoke('attr', 'aria-pressed').should('equal', 'false')
  })

  it('Person link should navigate to case overview', () => {
    cy.visit('/practitioner/USER1/alerts')
    Page.verifyOnPage(AlertsPage)
    cy.get('.govuk-table__row').eq(1).find('[data-qa="alertPerson"]').find('a').click()
    const overviewPage = new OverviewPage()
    overviewPage.checkOnPage()
  })

  it('Update link opens in NDelius', () => {
    cy.visit('/practitioner/USER1/alerts')
    Page.verifyOnPage(AlertsPage)
    cy.get('.govuk-table__row')
      .eq(1)
      .find('[data-qa="alertActions"]')
      .find('a')
      .should('contain.text', 'Update')
      .should(
        'have.attr',
        'href',
        'https://ndelius-dummy-url/NDelius-war/delius/JSP/deeplink.xhtml?component=UpdateContact&CRN=X000001&contactID=1',
      )
      .should('have.attr', 'target', '_blank')
  })

  it('Note is not visible by default', () => {
    cy.visit('/practitioner/USER1/alerts')
    Page.verifyOnPage(AlertsPage)
    cy.get('[data-qa="moreInfo-1"]').find('[data-qa="alertNotes-1"]').should('not.contain.text')
  })
  it('Note becomes visible after clicking', () => {
    cy.visit('/practitioner/USER1/alerts')
    Page.verifyOnPage(AlertsPage)
    cy.get('[data-qa="moreInfo-1"]').click()
    cy.get('[data-qa="moreInfo-1"]')
      .find('[data-qa="alertNotes-1"]')
      .should(
        'contain.text',
        'Person did not attend appointment at 2pm. No contact made prior to appointment time. Phone call attempted but no answer.',
      )
  })

  it('View full note', () => {
    cy.visit('/practitioner/USER1/alerts')
    Page.verifyOnPage(AlertsPage)
    cy.get('[data-qa="moreInfo-8"]').click()
    cy.get('[data-qa="moreInfo-8"]')
      .find('[data-qa="alertNotes-8"]')
      .find('a')
      .should(
        'have.attr',
        'href',
        `/practitioner/USER1/alerts/8/note/0?back=${encodeURIComponent('/practitioner/USER1/alerts')}`,
      )
  })

  it('Clear alerts fails if no alerts selected', () => {
    cy.visit('/practitioner/USER1/alerts')
    Page.verifyOnPage(AlertsPage)
    cy.get('[data-qa="clearSelectedAlerts"]').click()
    cy.get('[class="moj-alert__content"]').should('contain.text', 'Select an alert to clear it.')
  })

  it('Modal dialog required when clearing alerts', () => {
    cy.visit('/practitioner/USER1/alerts')
    Page.verifyOnPage(AlertsPage)
    cy.get('button[id="select-all-alerts"]').click()
    cy.get('[data-qa="clearSelectedAlerts"]').click()
    cy.get('[id="modal-description"]').should('contain.text', 'You have selected to clear all 10 alerts on this page.')
    cy.get('button[id="confirm-clear-btn"]').click()
    cy.get('[class="moj-alert__content"]').should('contain.text', "You've cleared 10 alerts")
  })

  it('Modal dialog text depends on alerts selected', () => {
    cy.visit('/practitioner/USER1/alerts')
    Page.verifyOnPage(AlertsPage)
    cy.get('[data-qa="alertCheckbox"]').first().find('input').click()
    cy.get('[data-qa="clearSelectedAlerts"]').click()
    cy.get('[id="modal-description"]').should('contain.text', 'You have selected to clear 1 alert.')
    cy.get('button[id="close-modal-btn"]').click()
    cy.get('[data-qa="alertCheckbox"]').eq(1).find('input').click()
    cy.get('[data-qa="clearSelectedAlerts"]').click()
    cy.get('[id="modal-description"]').should('contain.text', 'You have selected to clear 2 alerts.')
  })

  it('Button text, when all check boxes are selected and deselected', () => {
    cy.visit('/practitioner/USER1/alerts')
    Page.verifyOnPage(AlertsPage)
    cy.get('button[id="select-all-alerts"]').click()
    cy.get('button[id="select-all-alerts"]').should('contain.text', 'Deselect all alerts on this page')
    cy.get('button[id="select-all-alerts"]').click()
    cy.get('button[id="select-all-alerts"]').should('contain.text', 'Select all alerts on this page')
  })
})
