import { Router } from 'express';
import {
  planTrip,
  getUserTrips,
  getTripById,
  updateTrip,
  deleteTrip,
  confirmTrip,
  shareTrip,
  unshareTrip,
  getSharedTrip,
  streamTripProgress,
  refreshTripInsights,
  applyBudgetOptimization,
  downloadTripCalendarIcs,
} from '../controllers/trip.controller.js';
import { authMiddleware } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { planTripSchema, updateTripSchema } from '../validators/trip.validator.js';

const router = Router();

// Public shared trip view (read-only via cryptographic share token)
router.get('/shared/:shareToken', getSharedTrip);

// Trigger the AI to plan a new trip
router.post('/plan', authMiddleware, validate(planTripSchema), planTrip);

// Fetch all trips for a user dashboard
router.get('/user/:userId', authMiddleware, getUserTrips);

// SSE Progress stream
router.get('/stream/:tripId', authMiddleware, streamTripProgress);

// Individual Trip Operations
router.get('/:tripId', authMiddleware, getTripById);
router.post('/:tripId/confirm', authMiddleware, confirmTrip);
router.post('/:tripId/refresh-insights', authMiddleware, refreshTripInsights);
router.post('/:tripId/apply-optimization', authMiddleware, applyBudgetOptimization);
router.get('/:tripId/calendar.ics', authMiddleware, downloadTripCalendarIcs);
router.post('/:tripId/share', authMiddleware, shareTrip);
router.delete('/:tripId/share', authMiddleware, unshareTrip);
router.put('/:tripId', authMiddleware, validate(updateTripSchema), updateTrip);
router.delete('/:tripId', authMiddleware, deleteTrip);

export default router;
