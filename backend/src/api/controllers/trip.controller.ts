import { Request, Response } from 'express';
import crypto from 'crypto';
import mongoose from 'mongoose';
import { TripModel } from '../../database/models/trip.model.js';
import { ItineraryModel } from '../../database/models/itinerary.model.js';
import { BookingModel } from '../../database/models/booking.model.js';
import { ConversationModel } from '../../database/models/conversation.model.js';
import { TripService } from '../../services/trip.service.js';
import { GoogleCalendarService } from '../../services/google-calendar.service.js';
import { SseService } from '../../services/sse.service.js';

const getUserId = (req: Request): string | null => {
  return (req as any).user?._id?.toString() || (req as any).user?.id?.toString() || null;
};

export const planTrip = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }

    const {
      destination,
      source,
      start_date,
      endDate,
      budget,
      travelers,
      travelStyle,
      baseCurrency,
    } = req.body;

    const trip = new TripModel({
      userId,
      source: source || '',
      destination,
      start_date,
      endDate,
      budget,
      baseCurrency: baseCurrency || 'INR',
      travelers,
      travelStyle: travelStyle || 'balanced',
      status: 'planning',
    });

    await trip.save();

    // Fire and forget AI generation in background
    TripService.generateAITrip(trip._id.toString(), {
      destination,
      source: source || 'DEL',
      start_date,
      endDate,
      budget,
      travelers,
      travelStyle,
      baseCurrency: baseCurrency || 'INR',
    });

    res.status(202).json({
      message: 'AI is planning your trip. This may take up to 60 seconds.',
      tripId: trip._id,
      status: 'planning',
    });
  } catch (error) {
    console.error('Error initiating trip planning:', error);
    res.status(500).json({ error: 'Failed to initiate trip planning' });
  }
};

export const getTripById = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = getUserId(req);
    const tripId = req.params.tripId as string;

    if (!mongoose.Types.ObjectId.isValid(tripId)) {
      res.status(400).json({ error: 'Invalid trip ID' });
      return;
    }

    const trip = await TripModel.findById(tripId);
    if (!trip) {
      res.status(404).json({ error: 'Trip not found' });
      return;
    }

    if (userId && trip.userId.toString() !== userId) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    res.status(200).json(trip);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch trip status' });
  }
};

export const getUserTrips = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = req.params.userId as string;
    const requestingUserId = getUserId(req);

    if (!requestingUserId || requestingUserId !== userId) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    const { status, search } = req.query;
    const filter: Record<string, any> = { userId };

    if (status && status !== 'all') {
      filter.status = status;
    }
    if (search && String(search).trim()) {
      const regex = new RegExp(String(search).trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ destination: regex }, { travelStyle: regex }, { source: regex }];
    }

    const trips = await TripModel.find(filter).sort({ createdAt: -1 });
    res.status(200).json(trips);
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch trips' });
  }
};

export const updateTrip = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = getUserId(req);
    const tripId = req.params.tripId as string;

    if (!mongoose.Types.ObjectId.isValid(tripId)) {
      res.status(400).json({ error: 'Invalid trip ID' });
      return;
    }

    const existingTrip = await TripModel.findById(tripId);
    if (!existingTrip) {
      res.status(404).json({ error: 'Trip not found' });
      return;
    }
    if (!userId || existingTrip.userId.toString() !== userId) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    const allowedFields = [
      'destination',
      'source',
      'start_date',
      'endDate',
      'budget',
      'baseCurrency',
      'travelers',
      'travelStyle',
      'status',
      'notes',
    ];
    const updates: Record<string, any> = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    const updatedTrip = await TripModel.findByIdAndUpdate(tripId, { $set: updates }, {
      new: true,
      runValidators: true,
    });

    res.status(200).json(updatedTrip);
  } catch (error) {
    console.error('Error updating trip:', error);
    res.status(500).json({ error: 'Failed to update trip' });
  }
};

export const deleteTrip = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = getUserId(req);
    const tripId = req.params.tripId as string;

    if (!mongoose.Types.ObjectId.isValid(tripId)) {
      res.status(400).json({ error: 'Invalid trip ID' });
      return;
    }

    const existingTrip = await TripModel.findById(tripId);
    if (!existingTrip) {
      res.status(404).json({ error: 'Trip not found' });
      return;
    }
    if (!userId || existingTrip.userId.toString() !== userId) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    await Promise.all([
      TripModel.findByIdAndDelete(tripId),
      ItineraryModel.deleteMany({ tripId }),
      BookingModel.deleteMany({ tripId }),
      ConversationModel.updateMany({ tripId }, { $unset: { tripId: '' } }),
    ]);

    res.status(200).json({ message: 'Trip and associated itinerary successfully deleted' });
  } catch (error) {
    console.error('Error deleting trip:', error);
    res.status(500).json({ error: 'Failed to delete trip' });
  }
};

export const confirmTrip = async (req: Request, res: Response): Promise<void> => {
  try {
    const tripId = req.params.tripId as string;
    const userId = getUserId(req);

    if (!userId) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    if (!mongoose.Types.ObjectId.isValid(tripId)) {
      res.status(400).json({ error: 'Invalid trip ID' });
      return;
    }

    const existingTrip = await TripModel.findById(tripId);
    if (!existingTrip) {
      res.status(404).json({ error: 'Trip not found' });
      return;
    }
    if (existingTrip.userId.toString() !== userId) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    const trip = await TripModel.findByIdAndUpdate(
      tripId,
      { status: 'booked' },
      { new: true, runValidators: true }
    );

    // Promote any pending bookings for this trip to confirmed
    await BookingModel.updateMany(
      { tripId, userId, status: 'pending' },
      { $set: { status: 'confirmed' } }
    );

    try {
      const eventIds = await GoogleCalendarService.createTripEvents(userId, tripId);
      res.status(200).json({
        message: 'Trip booked and added to Google Calendar',
        trip,
        calendarEvents: eventIds,
      });
    } catch (calendarError: any) {
      console.warn('Trip booked but calendar sync skipped:', calendarError.message);
      res.status(200).json({
        message: 'Trip booked successfully! (Google Calendar sync skipped — connect a Google account to auto-sync)',
        trip,
        calendarSyncError: calendarError.message,
      });
    }
  } catch (error) {
    console.error('Error confirming trip:', error);
    res.status(500).json({ error: 'Failed to confirm trip' });
  }
};

export const shareTrip = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = getUserId(req);
    const tripId = req.params.tripId as string;

    if (!userId) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    if (!mongoose.Types.ObjectId.isValid(tripId)) {
      res.status(400).json({ error: 'Invalid trip ID' });
      return;
    }

    const trip = await TripModel.findById(tripId);
    if (!trip) {
      res.status(404).json({ error: 'Trip not found' });
      return;
    }
    if (trip.userId.toString() !== userId) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    if (!trip.shareToken) {
      trip.shareToken = crypto.randomBytes(12).toString('hex');
    }
    trip.isShared = true;
    await trip.save();

    res.status(200).json({
      success: true,
      shareToken: trip.shareToken,
      isShared: trip.isShared,
    });
  } catch (error) {
    console.error('Error sharing trip:', error);
    res.status(500).json({ error: 'Failed to generate share link' });
  }
};

export const unshareTrip = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = getUserId(req);
    const tripId = req.params.tripId as string;

    if (!userId) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    if (!mongoose.Types.ObjectId.isValid(tripId)) {
      res.status(400).json({ error: 'Invalid trip ID' });
      return;
    }

    const trip = await TripModel.findById(tripId);
    if (!trip) {
      res.status(404).json({ error: 'Trip not found' });
      return;
    }
    if (trip.userId.toString() !== userId) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    trip.isShared = false;
    await trip.save();

    res.status(200).json({ success: true, isShared: false });
  } catch (error) {
    console.error('Error unsharing trip:', error);
    res.status(500).json({ error: 'Failed to disable share link' });
  }
};

export const getSharedTrip = async (req: Request, res: Response): Promise<void> => {
  try {
    const shareToken = req.params.shareToken as string;
    const trip = await TripModel.findOne({ shareToken, isShared: true }).select(
      'destination source start_date endDate budget baseCurrency travelers travelStyle status selectedHotel createdAt'
    );

    if (!trip) {
      res.status(404).json({ error: 'Shared trip not found or link expired' });
      return;
    }

    const itinerary = await ItineraryModel.find({ tripId: trip._id })
      .sort({ dayNumber: 1 })
      .select('dayNumber date activities weather dailyBudget');

    res.status(200).json({ success: true, trip, itinerary });
  } catch (error) {
    console.error('Error loading shared trip:', error);
    res.status(500).json({ error: 'Failed to load shared trip' });
  }
};

export const streamTripProgress = async (req: Request, res: Response): Promise<void> => {
  try {
    const tripId = req.params.tripId as string;
    const userId = getUserId(req);

    if (!userId) {
      res.status(401).json({ success: false, error: 'Unauthorized' });
      return;
    }

    if (!tripId || !mongoose.Types.ObjectId.isValid(tripId)) {
      res.status(400).json({ success: false, error: 'Valid Trip ID is required' });
      return;
    }

    const trip = await TripModel.findById(tripId).lean();
    if (!trip) {
      res.status(404).json({ success: false, error: 'Trip not found' });
      return;
    }

    if (trip.userId.toString() !== userId) {
      res.status(403).json({ success: false, error: 'Forbidden' });
      return;
    }

    SseService.addClient(tripId, req, res);

    if (trip.status === 'completed' || trip.status === 'booked') {
      SseService.sendEvent(tripId, 'complete', {
        tripId,
        status: trip.status,
        message: 'Trip planning is already complete',
      });
    } else if (trip.status === 'failed') {
      SseService.sendEvent(tripId, 'error', {
        tripId,
        status: 'failed',
        message: 'Trip planning failed',
      });
    }
  } catch (error) {
    console.error('[TripController] streamTripProgress error:', error);
    if (!res.headersSent) {
      res.status(500).json({ success: false, error: 'Internal Server Error' });
    }
  }
};

export const refreshTripInsights = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = getUserId(req);
    const tripId = req.params.tripId as string;

    if (!userId) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    if (!mongoose.Types.ObjectId.isValid(tripId)) {
      res.status(400).json({ error: 'Invalid trip ID' });
      return;
    }

    const existingTrip = await TripModel.findById(tripId);
    if (!existingTrip) {
      res.status(404).json({ error: 'Trip not found' });
      return;
    }
    if (existingTrip.userId.toString() !== userId) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    const updatedTrip = await TripService.refreshTripInsights(tripId);
    res.status(200).json({ success: true, trip: updatedTrip });
  } catch (error) {
    console.error('Error refreshing trip insights:', error);
    res.status(500).json({ error: 'Failed to refresh trip insights' });
  }
};

export const applyBudgetOptimization = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = getUserId(req);
    const tripId = req.params.tripId as string;
    const { optimizationId } = req.body;

    if (!userId) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    if (!mongoose.Types.ObjectId.isValid(tripId)) {
      res.status(400).json({ error: 'Invalid trip ID' });
      return;
    }

    const trip = await TripModel.findById(tripId);
    if (!trip) {
      res.status(404).json({ error: 'Trip not found' });
      return;
    }
    if (trip.userId.toString() !== userId) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    const optimizations = Array.isArray(trip.budgetOptimizations) ? trip.budgetOptimizations : [];
    const target = optimizations.find((o: any) => o.id === optimizationId);
    if (!target) {
      res.status(404).json({ error: 'Optimization option not found' });
      return;
    }

    const breakdown: any = { ...(trip.budgetBreakdown || {}) };
    if (target.category === 'transport') {
      breakdown.recommendedTransportMode = target.applyMode === 'fuel' ? 'fuel' : 'publicTransport';
      breakdown.recommendedTransportCost = target.optimizedCost;
    } else if (target.category === 'accommodation') {
      breakdown.stayEstimate = target.optimizedCost;
      trip.travelStyle = 'budget';
    } else if (target.category === 'activities') {
      breakdown.activitiesEstimate = target.optimizedCost;
    }

    const newTotal =
      (Number(breakdown.recommendedTransportCost) || 0) +
      (Number(breakdown.stayEstimate) || 0) +
      (Number(breakdown.foodEstimate) || 0) +
      (Number(breakdown.activitiesEstimate) || 0);
    breakdown.totalEstimatedCost = newTotal;
    breakdown.perPersonCost = Math.round(newTotal / Math.max(1, trip.travelers));

    trip.budgetBreakdown = breakdown;
    trip.budgetOptimizations = optimizations.filter((o: any) => o.id !== optimizationId);
    trip.notes = `${trip.notes ? trip.notes + '\n' : ''}Applied optimization: ${target.title} (Saved ${trip.baseCurrency} ${target.savings})`;
    await trip.save();

    res.status(200).json({
      success: true,
      message: `Applied "${target.title}" — saved ${trip.baseCurrency} ${Number(target.savings).toLocaleString()}!`,
      trip,
    });
  } catch (error) {
    console.error('Error applying optimization:', error);
    res.status(500).json({ error: 'Failed to apply optimization' });
  }
};

export const downloadTripCalendarIcs = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = getUserId(req);
    const tripId = req.params.tripId as string;

    if (!userId) {
      res.status(401).json({ error: 'Unauthorized' });
      return;
    }
    if (!mongoose.Types.ObjectId.isValid(tripId)) {
      res.status(400).json({ error: 'Invalid trip ID' });
      return;
    }

    const trip = await TripModel.findById(tripId);
    if (!trip) {
      res.status(404).json({ error: 'Trip not found' });
      return;
    }
    if (trip.userId.toString() !== userId) {
      res.status(403).json({ error: 'Forbidden' });
      return;
    }

    const itineraryDays = await ItineraryModel.find({ tripId }).sort({ dayNumber: 1 });
    const ics = GoogleCalendarService.generateIcsCalendar(trip, itineraryDays);

    const filename = `${trip.destination.replace(/[^a-z0-9]/gi, '_').toLowerCase()}_calendar.ics`;
    res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.status(200).send(ics);
  } catch (error) {
    console.error('Error generating ICS calendar:', error);
    res.status(500).json({ error: 'Failed to generate calendar file' });
  }
};
