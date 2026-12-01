import { PersonSummary } from './personalDetails'
import { Activity } from './schedule'

export interface PersonActivity {
  size: number
  page: number
  totalResults: number
  totalPages: number
  personSummary: PersonSummary
  activities: Activity[]
}

export interface ContactTypeCard {
  titleCaption?: {
    text: string
  }
  title: {
    text: string
  }
  actions?: {
    items: { href: string; text: string }[]
  }
}
