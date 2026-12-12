import { Router } from 'express';
import {
  getUserBookings,
  createBooking,
  updateBooking,
  deleteBooking,
} from '../controllers/booking.controller.js';
import { authMiddleware } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import { createBookingSchema, updateBookingSchema } from '../validators/booking.validator.js';

const router = Router();

router.use(authMiddleware);

router.get('/', getUserBookings);
router.post('/', validate(createBookingSchema), createBooking);
router.patch('/:bookingId', validate(updateBookingSchema), updateBooking);
router.delete('/:bookingId', deleteBooking);

export default router;
