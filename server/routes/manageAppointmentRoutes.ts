import multer from 'multer'
import { type Router } from 'express'
import controllers from '../controllers'
import { Services } from '../services'
import {
  getPersonalDetails,
  getPersonAppointment,
  autoStoreSessionData,
  getAppointmentTypes,
  getSentences,
  parseMultipartBody,
  forceValidation,
} from '../middleware'
import {
  getBackLink,
  getNotePrepend,
  getOutcomeProps,
  getOutcomeSentence,
  handlePutOutcome,
  restrictPageAccess,
} from '../middleware/appointment-outcomes'
import validate from '../middleware/validation/index'
import parallelMiddleware from '../middleware/parallelMiddleware'
import config from '../config'
import { multerErrorHandler } from '../middleware/validation/multerErrorHandler'

export default function manageAppointmentRoutes(
  router: Router,
  { hmppsAuthClient, arnsComponents, mpopComponents }: Services,
) {
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: config.maxFileSize,
      files: 1,
    },
  })

  router.all(
    '/case/:crn/appointments/appointment/:contactId/outcome/add-note',
    parallelMiddleware(
      getAppointmentTypes(hmppsAuthClient),
      getPersonAppointment(hmppsAuthClient),
      getSentences(hmppsAuthClient),
      getPersonalDetails(hmppsAuthClient, arnsComponents, mpopComponents),
    ),
    getOutcomeProps,
    getBackLink,
    getOutcomeSentence(hmppsAuthClient),
    getNotePrepend,
  )

  router.get(
    '/case/:crn/appointments/appointment/:contactId/outcome/add-note',
    restrictPageAccess,
    forceValidation,
    controllers.appointmentOutcomes.getAddNote(hmppsAuthClient),
  )

  router.post(
    '/case/:crn/appointments/appointment/:contactId/outcome/add-note',
    multerErrorHandler('fileUpload'),
    parseMultipartBody,
    validate.appointmentOutcomes,
    autoStoreSessionData(hmppsAuthClient),
    getOutcomeProps,
    handlePutOutcome(hmppsAuthClient, true),
    controllers.appointmentOutcomes.postAddNote(hmppsAuthClient),
  )

  router.post(
    '/appointments/file/upload',
    upload.array('documents'),
    controllers.fileUpload.postUploadFile(hmppsAuthClient),
  )
  router.post(
    '/appointments/file/delete',
    upload.single('file'),
    controllers.fileUpload.postDeleteFile(hmppsAuthClient),
  )

  return router
}
