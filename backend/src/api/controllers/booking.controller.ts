import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { BookingModel } from '../../database/models/booking.model.js';
import { TripModel } from '../../database/models/trip.model.js';

const getUserId = (req: Request): string | null => {
  return (req as any).user?._id?.toString() || (req as any).user?.id?.toString() || null;
};

/**
 * GET /api/v1/bookings
 * Lists bookings for the authenticated user with filtering and aggregated stats.
 */
export const getUserBookings = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { status, type, tripId, search, page, limit } = req.query;
    const filter: Record<string, any> = { userId: new mongoose.Types.ObjectId(userId) };

    if (status && status !== 'all') {
      filter.status = status;
    }
    if (type && type !== 'all') {
      filter.type = type;
    }
    if (tripId && mongoose.Types.ObjectId.isValid(String(tripId))) {
      filter.tripId = new mongoose.Types.ObjectId(String(tripId));
    }
    if (search && String(search).trim()) {
      const regex = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ title: regex }, { details: regex }, { bookingRef: regex }];
    }

    const pageNum = Math.max(1, parseInt(String(page || '1'), 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(String(limit || '50'), 10) || 50));
    const skip = (pageNum - 1) * limitNum;

    const [bookings, totalFiltered, allUserBookings] = await Promise.all([
      BookingModel.find(filter)
        .populate('tripId', 'destination start_date endDate status')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
      BookingModel.countDocuments(filter),
      BookingModel.find({ userId: new mongoose.Types.ObjectId(userId) }).select('status price').lean(),
    ]);

    const stats = allUserBookings.reduce(
      (acc, b) => {
        acc.totalBookings += 1;
        if (b.status !== 'cancelled') {
          acc.totalSpent += b.price || 0;
        }
        if (b.status === 'confirmed') acc.confirmedCount += 1;
        if (b.status === 'pending') acc.pendingCount += 1;
        if (b.status === 'completed') acc.completedCount += 1;
        if (b.status === 'cancelled') acc.cancelledCount += 1;
        return acc;
      },
      {
        totalBookings: 0,
        totalSpent: 0,
        confirmedCount: 0,
        pendingCount: 0,
        completedCount: 0,
        cancelledCount: 0,
      }
    );

    res.status(200).json({
      success: true,
      bookings,
      stats,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total: totalFiltered,
        totalPages: Math.ceil(totalFiltered / limitNum) || 1,
      },
    });
  } catch (error) {
    console.error('Error fetching bookings:', error);
    res.status(500).json({ error: 'Failed to fetch bookings' });
  }
};

/**
 * POST /api/v1/bookings
 * Creates a new booking for the authenticated user.
 */
export const createBooking = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const { tripId, ...rest } = req.body;

    if (tripId) {
      if (!mongoose.Types.ObjectId.isValid(tripId)) {
        res.status(400).json({ error: 'Invalid tripId' });
        return;
      }
      const trip = await TripModel.findById(tripId);
      if (!trip) {
        res.status(404).json({ error: 'Associated trip not found' });
        return;
      }
      if (trip.userId.toString() !== userId) {
        res.status(403).json({ error: 'Forbidden' });
        return;
      }
    }

    const booking = await BookingModel.create({
      userId,
      ...(tripId ? { tripId } : {}),
      ...rest,
    });

    res.status(201).json({ success: true, booking });
  } catch (error) {
    console.error('Error creating booking:', error);
    res.status(500).json({ error: 'Failed to create booking' });
  }
};

/**
 * PATCH /api/v1/bookings/:bookingId
 * Updates booking status, details, or notes.
 */
export const updateBooking = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const bookingId = req.params.bookingId as string;
    if (!mongoose.Types.ObjectId.isValid(bookingId)) {
      res.status(400).json({ error: 'Invalid bookingId' });
      return;
    }

    const booking = await BookingModel.findById(bookingId);
    if (!booking) {
      res.status(404).json({ error: 'Booking not found' });
      return;
    }
    if (booking.userId.toString() !== userId) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    const allowedFields = ['status', 'date', 'time', 'details', 'price', 'notes'];
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        (booking as any)[field] = req.body[field];
      }
    }

    await booking.save();
    res.status(200).json({ success: true, booking });
  } catch (error) {
    console.error('Error updating booking:', error);
    res.status(500).json({ error: 'Failed to update booking' });
  }
};

/**
 * DELETE /api/v1/bookings/:bookingId
 * Deletes a booking owned by the authenticated user.
 */
export const deleteBooking = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const bookingId = req.params.bookingId as string;
    if (!mongoose.Types.ObjectId.isValid(bookingId)) {
      res.status(400).json({ error: 'Invalid bookingId' });
      return;
    }

    const booking = await BookingModel.findById(bookingId);
    if (!booking) {
      res.status(404).json({ error: 'Booking not found' });
      return;
    }
    if (booking.userId.toString() !== userId) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    await booking.deleteOne();
    res.status(200).json({ success: true, message: 'Booking deleted' });
  } catch (error) {
    console.error('Error deleting booking:', error);
    res.status(500).json({ error: 'Failed to delete booking' });
  }
};
