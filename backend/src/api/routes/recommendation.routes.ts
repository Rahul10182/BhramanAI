import { Router } from 'express';
import { getRecommendations, applyRecommendations } from '../controllers/recommendation.controller.js';
import { authMiddleware } from '../middlewares/auth.middleware.js';

const router = Router();

// Protected: fetch recommendations for a trip
router.get('/:tripId', authMiddleware, getRecommendations);

// Protected: apply selected hotel & activities to trip, itinerary, and bookings
router.post('/:tripId/apply', authMiddleware, applyRecommendations);

export default router;
