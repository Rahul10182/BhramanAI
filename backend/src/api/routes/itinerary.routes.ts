import { Router } from 'express';
import {
  saveItinerary,
  getTripItinerary,
  updateItineraryDay,
  deleteItineraryDay,
  addActivity,
  patchActivity,
  replaceActivity,
  getAlternativeActivities,
} from '../controllers/itinerary.controller.js';
import { authMiddleware } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { activitySchema, patchActivitySchema } from '../validators/itinerary.validator.js';

const router = Router();

router.use(authMiddleware);

router.post('/', saveItinerary);
router.get('/:tripId', getTripItinerary);
router.get('/:dayId/alternatives/:activityIndex', getAlternativeActivities);
router.post('/:dayId/activities', validate(activitySchema), addActivity);
router.patch('/:dayId/activities/:activityIndex', validate(patchActivitySchema), patchActivity);
router.put('/:dayId/activities/:activityIndex', replaceActivity);
router.put('/:id', updateItineraryDay);
router.delete('/:id', deleteItineraryDay);

export default router;
