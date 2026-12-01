import { PersonActivity, ContactTypeCard } from '../../data/model/activityLog'

export const mockActivities = {
  size: 10,
  page: 0,
  totalResults: 1,
  totalPages: 1,
  personSummary: {
    name: {
      forename: 'Eula',
      surname: 'Schmeler',
    },
    crn: 'X000001',
    dateOfBirth: '1979-08-18',
  },
  activities: [
    {
      id: 11,
      type: 'Phone call',
      displayName: 'Phone call',
      startDateTime: '2044-12-22T09:15:00.382936Z',
      endDateTime: '2044-12-22T09:30:00.382936Z',
      rarToolKit: 'Choices and Changes',
      rarCategory: 'Stepping Stones',
      isSensitive: false,
      hasOutcome: false,
      wasAbsent: true,
      notes: '',
      isAppointment: false,
      isCommunication: true,
      isPhoneCallFromPop: true,
      isUpdatableContact: false,
      isCancelledCheckIn: false,
    },
  ],
} as unknown as PersonActivity

export const mockContactTypeCards: ContactTypeCard[] = [
  {
    titleCaption: { text: 'Thu 22 Dec 2044 from 9:15am to 9:30am' },
    title: {
      text: 'Phone call',
    },
    actions: {
      items: [
        {
          href: '/case/X000001/activity/11?back=',
          text: 'View',
          visuallyHiddenText: 'Phone call',
          attributes: { 'data-qa': 'view-link', rel: 'noopener noreferrer' },
        },
      ],
    },
  },
]
