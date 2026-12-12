import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { ItineraryModel } from '../../database/models/itinerary.model.js';
import { TripModel } from '../../database/models/trip.model.js';
import { RecommendationService } from '../../services/recommendation.service.js';

const getUserId = (req: Request): string | null => {
  return (req as any).user?._id?.toString() || (req as any).user?.id?.toString() || null;
};

const verifyTripOwnership = async (tripId: string, userId: string | null) => {
  if (!userId) return { ok: false as const, status: 401, error: 'Unauthorized' };
  if (!mongoose.Types.ObjectId.isValid(tripId)) {
    return { ok: false as const, status: 400, error: 'Invalid trip ID' };
  }
  const trip = await TripModel.findById(tripId);
  if (!trip) return { ok: false as const, status: 404, error: 'Trip not found' };
  if (trip.userId.toString() !== userId) {
    return { ok: false as const, status: 403, error: 'Forbidden' };
  }
  return { ok: true as const, trip };
};

/**
 * 1. CREATE: Manually add a new day to an itinerary.
 */
export const saveItinerary = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = getUserId(req);
    const { tripId, dayNumber, date, activities } = req.body;

    const authCheck = await verifyTripOwnership(tripId, userId);
    if (!authCheck.ok) {
      res.status(authCheck.status).json({ error: authCheck.error });
      return;
    }

    const dailyBudget = (activities || []).reduce(
      (sum: number, a: any) => sum + (Number(a.estimatedCost) || 0),
      0
    );

    const itinerary = new ItineraryModel({
      tripId,
      dayNumber,
      date,
      activities: activities || [],
      dailyBudget,
    });

    await itinerary.save();
    res.status(201).json(itinerary);
  } catch (error) {
    console.error('Error saving itinerary:', error);
    res.status(500).json({ error: 'Failed to save itinerary day' });
  }
};

/**
 * 2. READ: Fetch the complete, chronological itinerary for a specific trip.
 */
export const getTripItinerary = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = getUserId(req);
    const tripId = req.params.tripId as string;

    const authCheck = await verifyTripOwnership(tripId, userId);
    if (!authCheck.ok) {
      res.status(authCheck.status).json({ error: authCheck.error });
      return;
    }

    const itinerary = await ItineraryModel.find({ tripId }).sort({ dayNumber: 1 });
    res.status(200).json(itinerary);
  } catch (error) {
    console.error('Error fetching trip itinerary:', error);
    res.status(500).json({ error: 'Failed to fetch itinerary' });
  }
};

/**
 * 3. UPDATE: Edit a specific day's activities, date, or details.
 */
export const updateItineraryDay = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = getUserId(req);
    const itineraryDayId = req.params.id as string;

    if (!mongoose.Types.ObjectId.isValid(itineraryDayId)) {
      res.status(400).json({ error: 'Invalid itinerary day ID' });
      return;
    }

    const existingDay = await ItineraryModel.findById(itineraryDayId);
    if (!existingDay) {
      res.status(404).json({ error: 'Itinerary day not found' });
      return;
    }

    const authCheck = await verifyTripOwnership(existingDay.tripId.toString(), userId);
    if (!authCheck.ok) {
      res.status(authCheck.status).json({ error: authCheck.error });
      return;
    }

    const allowedUpdates: Record<string, any> = {};
    if (req.body.activities !== undefined) {
      allowedUpdates.activities = req.body.activities;
      allowedUpdates.dailyBudget = req.body.activities.reduce(
        (sum: number, a: any) => sum + (Number(a.estimatedCost) || 0),
        0
      );
    }
    if (req.body.date !== undefined) allowedUpdates.date = req.body.date;
    if (req.body.dailyBudget !== undefined && req.body.activities === undefined) {
      allowedUpdates.dailyBudget = req.body.dailyBudget;
    }

    const updatedItinerary = await ItineraryModel.findByIdAndUpdate(
      itineraryDayId,
      { $set: allowedUpdates },
      { new: true, runValidators: true }
    );

    res.status(200).json(updatedItinerary);
  } catch (error) {
    console.error('Error updating itinerary:', error);
    res.status(500).json({ error: 'Failed to update itinerary day' });
  }
};

/**
 * 4. DELETE: Remove a specific day from the itinerary entirely.
 */
export const deleteItineraryDay = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = getUserId(req);
    const itineraryDayId = req.params.id as string;

    if (!mongoose.Types.ObjectId.isValid(itineraryDayId)) {
      res.status(400).json({ error: 'Invalid itinerary day ID' });
      return;
    }

    const existingDay = await ItineraryModel.findById(itineraryDayId);
    if (!existingDay) {
      res.status(404).json({ error: 'Itinerary day not found' });
      return;
    }

    const authCheck = await verifyTripOwnership(existingDay.tripId.toString(), userId);
    if (!authCheck.ok) {
      res.status(authCheck.status).json({ error: authCheck.error });
      return;
    }

    await existingDay.deleteOne();
    res.status(200).json({ message: 'Itinerary day successfully deleted' });
  } catch (error) {
    console.error('Error deleting itinerary:', error);
    res.status(500).json({ error: 'Failed to delete itinerary day' });
  }
};

/**
 * 5. ADD ACTIVITY: Append a custom activity to an itinerary day.
 * POST /api/v1/itineraries/:dayId/activities
 */
export const addActivity = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = getUserId(req);
    const dayId = req.params.dayId as string;

    if (!mongoose.Types.ObjectId.isValid(dayId)) {
      res.status(400).json({ error: 'Invalid itinerary day ID' });
      return;
    }

    const day = await ItineraryModel.findById(dayId);
    if (!day) {
      res.status(404).json({ error: 'Itinerary day not found' });
      return;
    }

    const authCheck = await verifyTripOwnership(day.tripId.toString(), userId);
    if (!authCheck.ok) {
      res.status(authCheck.status).json({ error: authCheck.error });
      return;
    }

    day.activities.push({
      time: req.body.time,
      title: req.body.title,
      description: req.body.description || '',
      location: req.body.location || '',
      category: req.body.category || 'other',
      estimatedCost: Number(req.body.estimatedCost) || 0,
      aiGenerated: false,
      completed: Boolean(req.body.completed),
      notes: req.body.notes || '',
    });

    day.dailyBudget = day.activities.reduce((sum, a) => sum + (a.estimatedCost || 0), 0);
    await day.save();

    res.status(201).json(day);
  } catch (error) {
    console.error('Error adding activity:', error);
    res.status(500).json({ error: 'Failed to add activity' });
  }
};

/**
 * 6. PATCH ACTIVITY: Update specific fields (completed, notes, title, time, cost, etc.).
 * PATCH /api/v1/itineraries/:dayId/activities/:activityIndex
 */
export const patchActivity = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = getUserId(req);
    const dayId = req.params.dayId as string;
    const idx = parseInt(req.params.activityIndex as string, 10);

    if (!mongoose.Types.ObjectId.isValid(dayId)) {
      res.status(400).json({ error: 'Invalid itinerary day ID' });
      return;
    }

    const day = await ItineraryModel.findById(dayId);
    if (!day) {
      res.status(404).json({ error: 'Itinerary day not found' });
      return;
    }

    const authCheck = await verifyTripOwnership(day.tripId.toString(), userId);
    if (!authCheck.ok) {
      res.status(authCheck.status).json({ error: authCheck.error });
      return;
    }

    if (isNaN(idx) || idx < 0 || idx >= day.activities.length || !day.activities[idx]) {
      res.status(400).json({ error: 'Invalid activity index' });
      return;
    }

    const target = day.activities[idx]!;
    const fields = ['time', 'title', 'description', 'location', 'category', 'estimatedCost', 'completed', 'notes'] as const;
    for (const f of fields) {
      if (req.body[f] !== undefined) {
        (target as any)[f] = req.body[f];
      }
    }

    day.dailyBudget = day.activities.reduce((sum, a) => sum + (a.estimatedCost || 0), 0);
    await day.save();

    res.status(200).json(day);
  } catch (error) {
    console.error('Error patching activity:', error);
    res.status(500).json({ error: 'Failed to update activity' });
  }
};

/**
 * 7. REPLACE ACTIVITY: Swap a single activity at a given index within a day.
 * PUT /api/v1/itineraries/:dayId/activities/:activityIndex
 */
export const replaceActivity = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = getUserId(req);
    const dayId = req.params.dayId as string;
    const activityIndex = req.params.activityIndex as string;
    const newActivity = req.body;
    const idx = parseInt(activityIndex, 10);

    if (!mongoose.Types.ObjectId.isValid(dayId)) {
      res.status(400).json({ error: 'Invalid itinerary day ID' });
      return;
    }

    const day = await ItineraryModel.findById(dayId);
    if (!day) {
      res.status(404).json({ error: 'Itinerary day not found' });
      return;
    }

    const authCheck = await verifyTripOwnership(day.tripId.toString(), userId);
    if (!authCheck.ok) {
      res.status(authCheck.status).json({ error: authCheck.error });
      return;
    }

    if (isNaN(idx) || idx < 0 || idx >= day.activities.length) {
      res.status(400).json({ error: 'Invalid activity index' });
      return;
    }

    const currentActivity = day.activities[idx];
    if (!currentActivity) {
      res.status(400).json({ error: 'Invalid activity index' });
      return;
    }

    day.activities[idx] = {
      time: newActivity.time || currentActivity.time,
      title: newActivity.title,
      description: newActivity.description || '',
      location: newActivity.location || '',
      category: newActivity.category || currentActivity.category,
      estimatedCost: newActivity.estimatedCost || 0,
      aiGenerated: false,
      completed: false,
      notes: newActivity.notes || '',
    };

    day.dailyBudget = day.activities.reduce((sum, a) => sum + (a.estimatedCost || 0), 0);
    await day.save();

    res.status(200).json(day);
  } catch (error) {
    console.error('Error replacing activity:', error);
    res.status(500).json({ error: 'Failed to replace activity' });
  }
};

/**
 * 8. GET ALTERNATIVES: Fetch alternative activities for a specific slot.
 * GET /api/v1/itineraries/:dayId/alternatives/:activityIndex
 */
export const getAlternativeActivities = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = getUserId(req);
    const dayId = req.params.dayId as string;
    const activityIndex = req.params.activityIndex as string;
    const idx = parseInt(activityIndex, 10);

    if (!mongoose.Types.ObjectId.isValid(dayId)) {
      res.status(400).json({ error: 'Invalid itinerary day ID' });
      return;
    }

    const day = await ItineraryModel.findById(dayId);
    if (!day) {
      res.status(404).json({ error: 'Itinerary day not found' });
      return;
    }

    const authCheck = await verifyTripOwnership(day.tripId.toString(), userId);
    if (!authCheck.ok) {
      res.status(authCheck.status).json({ error: authCheck.error });
      return;
    }

    if (isNaN(idx) || idx < 0 || idx >= day.activities.length) {
      res.status(400).json({ error: 'Invalid activity index' });
      return;
    }

    const currentActivity = day.activities[idx];
    if (!currentActivity) {
      res.status(400).json({ error: 'Invalid activity index' });
      return;
    }

    const data = await RecommendationService.getRecommendations(authCheck.trip._id.toString());

    const alternatives = (data.activities || []).map((a: any) => ({
      ...a,
      title: a.name,
      description: a.description,
      location: authCheck.trip.destination,
      category: currentActivity.category,
      estimatedCost: a.price || 0,
      time: currentActivity.time,
    }));

    res.status(200).json({
      currentActivity,
      alternatives,
      dayId,
      activityIndex: idx,
    });
  } catch (error) {
    console.error('Error fetching alternatives:', error);
    res.status(500).json({ error: 'Failed to fetch alternative activities' });
  }
};
