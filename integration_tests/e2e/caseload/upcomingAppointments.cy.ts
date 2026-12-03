import UserAppointments from '../../pages/userAppointments'
import { getWiremockData, Wiremock } from '../../utils'
import mockResponse from '../../../wiremock/mappings/user-schedule.json'
import { UserActivity } from '../../../server/data/model/userSchedule'
import { yearsSince } from '../../../server/utils/yearsSince'
import ManageAppointmentPage from '../../pages/appointments/manage-appointment.page'

const mockData = mockResponse as Wiremock

const mockAppointments = getWiremockData<UserActivity[]>(mockData, '/mas/user/.*/schedule/upcoming', 'appointments')

const checkColumnHeading = (
  page: UserAppointments,
  index: number,
  label: string,
  name: string,
  action: string,
  sort = 'none',
) => {
  page.getTableColumnHeading(index).should('contain.text', label)
  page.getTableColumnHeading(index).should('have.attr', 'aria-sort', sort)
  page.getTableColumnHeading(index).should('have.attr', 'data-sort-name', name)
  page.getTableColumnHeading(index).should('have.attr', 'data-sort-action', action)
  page.getTableColumnHeading(index).find('button').should('exist')
}

context('Upcoming appointments', () => {
  afterEach(() => {
    cy.task('resetMocks')
  })
  it('Upcoming appointments page is rendered', () => {
    cy.visit('/practitioner/USER1/appointments/upcoming')
    const page = new UserAppointments()
    page.checkPageTitle('Upcoming appointments')
    checkColumnHeading(page, 0, 'Name / CRN', 'name', '/practitioner/USER1/appointments/upcoming')
    checkColumnHeading(page, 1, 'DOB / Age', 'dob', '/practitioner/USER1/appointments/upcoming')
    checkColumnHeading(page, 2, 'Sentence', 'sentence', '/practitioner/USER1/appointments/upcoming')
    checkColumnHeading(page, 3, 'Appointment', 'appointment', '/practitioner/USER1/appointments/upcoming')
    checkColumnHeading(page, 4, 'Date and time', 'date', '/practitioner/USER1/appointments/upcoming', 'ascending')

    page
      .getTableCell(1, 1)
      .find('a')
      .should('contain.text', 'Berge, Alton')
      .should('have.attr', 'href', '/case/X778160')
    page.getTableCell(1, 1).find('span').should('contain.text', 'X778160')
    page.getTableCell(1, 2).should('contain.text', '25 September 1975')
    page
      .getTableCell(1, 2)
      .find('span')
      .should('contain.text', `Age ${yearsSince(mockAppointments[0].dob)}`)
    page.getTableCell(1, 3).should('contain.text', 'Adult Custody < 12m')
    page
      .getTableCell(1, 3)
      .find('a')
      .should('contain.text', '+ 3 more')
      .should('have.attr', 'href', '/case/X778160/sentence')
    page.getTableCell(2, 3).find('a').should('contain.text', '+ 1 more')
    page
      .getTableCell(1, 4)
      .find('a')
      .should('contain.text', 'Home visit')
      .should(
        'have.attr',
        'href',
        '/case/X778160/appointments/appointment/1/manage?back=/practitioner/USER1/appointments/upcoming',
      )
    page.getTableCell(1, 5).should('contain.text', '27 August 2026').should('contain.text', '9:30am')
    page.getTableCell(2, 5).should('contain.text', '28 August 2026').should('contain.text', '9:30am to 10:30am')
    cy.get('.govuk-pagination').should('exist')
    page
      .getPaginationItem(1)
      .find('a')
      .should('contain.text', '1')
      .should('have.attr', 'href', 'http://localhost:3007/practitioner/USER1/appointments/upcoming?page=1')
      .should('have.attr', 'aria-current', 'page')
    page
      .getPaginationItem(2)
      .find('a')
      .should('contain.text', '2')
      .should('have.attr', 'href', 'http://localhost:3007/practitioner/USER1/appointments/upcoming?page=2')
      .should('not.have.attr', 'aria-current', 'page')
    page
      .getPaginationItem(3)
      .find('a')
      .should('contain.text', '3')
      .should('have.attr', 'href', 'http://localhost:3007/practitioner/USER1/appointments/upcoming?page=3')
      .should('not.have.attr', 'aria-current', 'page')
    page
      .getPaginationItem(4)
      .find('a')
      .should('contain.text', '4')
      .should('have.attr', 'href', 'http://localhost:3007/practitioner/USER1/appointments/upcoming?page=4')
      .should('not.have.attr', 'aria-current', 'page')

    page.getPaginationItem(5).should('contain.text', '⋯')
    cy.get('.govuk-pagination__previous').should('not.exist')
    cy.get('.govuk-pagination__next')
      .should('exist')
      .find('a')
      .should('contain.text', 'Next')
      .should('have.attr', 'href', 'http://localhost:3007/practitioner/USER1/appointments/upcoming?page=2')
  })
  it('upcoming appointments page is rendered ordered by appointment ascending', () => {
    cy.visit('/practitioner/USER1/appointments/upcoming')
    const page = new UserAppointments()
    page.getTableColumnHeading(3).find('button').click()
    checkColumnHeading(page, 0, 'Name / CRN', 'name', '/practitioner/USER1/appointments/upcoming')
    checkColumnHeading(page, 1, 'DOB / Age', 'dob', '/practitioner/USER1/appointments/upcoming')
    checkColumnHeading(page, 2, 'Sentence', 'sentence', '/practitioner/USER1/appointments/upcoming')
    checkColumnHeading(page, 3, 'Appointment', 'appointment', '/practitioner/USER1/appointments/upcoming', 'ascending')
    checkColumnHeading(page, 4, 'Date and time', 'date', '/practitioner/USER1/appointments/upcoming')
  })
  it('upcoming appointments page is rendered ordered by name descending', () => {
    cy.visit('/practitioner/USER1/appointments/upcoming')
    const page = new UserAppointments()
    page.getTableColumnHeading(0).find('button').click()
    page.getTableColumnHeading(0).find('button').click()
    checkColumnHeading(page, 0, 'Name / CRN', 'name', '/practitioner/USER1/appointments/upcoming', 'descending')
    checkColumnHeading(page, 1, 'DOB / Age', 'dob', '/practitioner/USER1/appointments/upcoming')
    checkColumnHeading(page, 2, 'Sentence', 'sentence', '/practitioner/USER1/appointments/upcoming')
    checkColumnHeading(page, 3, 'Appointment', 'appointment', '/practitioner/USER1/appointments/upcoming')
    checkColumnHeading(page, 4, 'Date and time', 'date', '/practitioner/USER1/appointments/upcoming')
  })
  it('Upcoming appointments page 2 is rendered', () => {
    cy.visit('/practitioner/USER1/appointments/upcoming?page=2')
    const page = new UserAppointments()
    cy.get('.govuk-pagination__prev')
      .should('exist')
      .find('a')
      .should('contain.text', 'Previous')
      .should('have.attr', 'href', 'http://localhost:3007/practitioner/USER1/appointments/upcoming?page=1')
    page.getPaginationItem(1).find('a').should('contain.text', '1').should('not.have.attr', 'aria-current', 'page')
    page.getPaginationItem(2).find('a').should('contain.text', '2').should('have.attr', 'aria-current', 'page')
    page.getPaginationItem(3).find('a').should('contain.text', '3').should('not.have.attr', 'aria-current', 'page')
    page.getPaginationItem(4).find('a').should('contain.text', '4').should('not.have.attr', 'aria-current', 'page')
    page.getPaginationItem(5).find('a').should('contain.text', '5').should('not.have.attr', 'aria-current', 'page')
    page.getPaginationItem(6).should('contain.text', '⋯')
    cy.get('.govuk-pagination__next')
      .should('exist')
      .find('a')
      .should('have.attr', 'href', 'http://localhost:3007/practitioner/USER1/appointments/upcoming?page=3')
  })
  it('Upcoming appointments page 5 is rendered', () => {
    cy.visit('/practitioner/USER1/appointments/upcoming?page=5')
    const page = new UserAppointments()
    cy.get('.govuk-pagination__prev')
      .should('exist')
      .find('a')
      .should('contain.text', 'Previous')
      .should('have.attr', 'href', 'http://localhost:3007/practitioner/USER1/appointments/upcoming?page=4')
    page.getPaginationItem(1).should('contain.text', '⋯')
    page.getPaginationItem(2).find('a').should('contain.text', '2').should('not.have.attr', 'aria-current', 'page')
    page.getPaginationItem(3).find('a').should('contain.text', '3').should('not.have.attr', 'aria-current', 'page')
    page.getPaginationItem(4).find('a').should('contain.text', '4').should('not.have.attr', 'aria-current', 'page')
    page.getPaginationItem(5).find('a').should('contain.text', '5').should('have.attr', 'aria-current', 'page')
    page.getPaginationItem(6).find('a').should('contain.text', '6').should('not.have.attr', 'aria-current', 'page')
  })
  it('Upcoming appointments page is rendered with no results', () => {
    cy.task('stubNoUpcomingAppointments')
    cy.visit('/practitioner/USER1/appointments/upcoming')
    cy.get('h1').should('contain.text', 'Upcoming appointments')
    cy.get('p').should('contain.text', 'No upcoming appointments.')
    cy.get('table').should('not.exist')
    cy.get('.govuk-pagination').should('not.exist')
  })
  it('BackLink is correct when accessing an appointment', () => {
    cy.visit('/practitioner/USER1/appointments/upcoming')
    const page = new UserAppointments()
    page.getTableCell(1, 4).find('a').click()
    const managePage = new ManageAppointmentPage()
    managePage.getBackLink().click()
    page.checkPageTitle('Upcoming appointments')
  })
})
