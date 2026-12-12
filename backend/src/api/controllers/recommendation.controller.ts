import { Request, Response } from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';
import { RecommendationService } from '../../services/recommendation.service.js';
import { TripModel } from '../../database/models/trip.model.js';
import { ItineraryModel } from '../../database/models/itinerary.model.js';
import { BookingModel } from '../../database/models/booking.model.js';

const getUserId = (req: Request): string | null => {
  return (req as any).user?._id?.toString() || (req as any).user?.id?.toString() || null;
};

const applyRecommendationsSchema = z.object({
  selectedHotel: z
    .object({
      id: z.string().optional(),
      name: z.string().min(1),
      price: z.coerce.number().min(0).default(0),
      rating: z.coerce.number().optional(),
      location: z.string().optional(),
      image: z.string().optional(),
      amenities: z.array(z.string()).optional(),
      description: z.string().optional(),
    })
    .nullable()
    .optional(),
  selectedActivities: z
    .array(
      z.object({
        id: z.string().optional(),
        name: z.string().min(1),
        description: z.string().optional().default(''),
        duration: z.string().optional(),
        image: z.string().optional(),
        category: z.string().optional().default('attraction'),
        price: z.coerce.number().min(0).optional().default(0),
      })
    )
    .optional()
    .default([]),
  addToItinerary: z.boolean().optional().default(true),
  createBookings: z.boolean().optional().default(true),
});

const mapCategory = (cat?: string): string => {
  const lower = (cat || '').toLowerCase();
  if (lower.includes('food') || lower.includes('dining')) return 'food';
  if (lower.includes('hotel') || lower.includes('stay')) return 'hotel';
  if (lower.includes('flight')) return 'flight';
  if (lower.includes('shop')) return 'shopping';
  if (lower.includes('transport')) return 'transport';
  if (lower.includes('nature') || lower.includes('relax') || lower.includes('leisure')) return 'leisure';
  return 'attraction';
};

/**
 * GET /api/v1/recommendations/:tripId
 * Fetches hotel and activity recommendations for a trip's destination.
 */
export const getRecommendations = async (req: Request, res: Response): Promise<void> => {
  try {
    const tripId = req.params.tripId as string;
    if (!mongoose.Types.ObjectId.isValid(tripId)) {
      res.status(400).json({ success: false, error: 'Invalid trip ID' });
      return;
    }

    const userId = getUserId(req);
    const trip = await TripModel.findById(tripId);
    if (!trip) {
      res.status(404).json({ success: false, error: 'Trip not found' });
      return;
    }
    if (userId && trip.userId.toString() !== userId) {
      res.status(403).json({ success: false, error: 'Forbidden' });
      return;
    }

    const data = await RecommendationService.getRecommendations(tripId);

    res.status(200).json({
      success: true,
      selectedHotel: trip.selectedHotel || null,
      ...data,
    });
  } catch (error: any) {
    console.error('[RecommendationController] Error:', error.message);

    if (error.message === 'Trip not found') {
      res.status(404).json({ success: false, error: 'Trip not found' });
      return;
    }

    res.status(500).json({ success: false, error: 'Failed to fetch recommendations' });
  }
};

/**
 * POST /api/v1/recommendations/:tripId/apply
 * Persists selected hotel & activities into Trip, Bookings, and Itinerary days.
 */
export const applyRecommendations = async (req: Request, res: Response): Promise<void> => {
  try {
    const userId = getUserId(req);
    if (!userId) {
      res.status(401).json({ success: false, error: 'Unauthorized' });
      return;
    }

    const tripId = req.params.tripId as string;
    if (!mongoose.Types.ObjectId.isValid(tripId)) {
      res.status(400).json({ success: false, error: 'Invalid trip ID' });
      return;
    }

    const parsed = applyRecommendationsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: parsed.error.issues[0]?.message || 'Invalid selection payload',
      });
      return;
    }

    const trip = await TripModel.findById(tripId);
    if (!trip) {
      res.status(404).json({ success: false, error: 'Trip not found' });
      return;
    }
    if (trip.userId.toString() !== userId) {
      res.status(403).json({ success: false, error: 'Forbidden' });
      return;
    }

    const { selectedHotel, selectedActivities, addToItinerary, createBookings } = parsed.data;
    const bookingsCreated: any[] = [];
    let itineraryUpdatedCount = 0;

    // 1. Save selected hotel on Trip
    if (selectedHotel) {
      trip.selectedHotel = {
        id: selectedHotel.id,
        name: selectedHotel.name,
        price: selectedHotel.price || 0,
        rating: selectedHotel.rating,
        location: selectedHotel.location || trip.destination,
        image: selectedHotel.image,
        amenities: selectedHotel.amenities || [],
      };
      await trip.save();
    }

    // 2. Create Booking entries (skip duplicates for same tripId + title)
    if (createBookings) {
      const startDateStr = new Date(trip.start_date).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });
      const endDateStr = new Date(trip.endDate).toLocaleDateString('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      });

      if (selectedHotel) {
        const existingHotelBooking = await BookingModel.findOne({
          userId,
          tripId: trip._id,
          type: 'hotel',
          title: selectedHotel.name,
          status: { $ne: 'cancelled' },
        });
        if (!existingHotelBooking) {
          const daysCount = Math.max(
            1,
            Math.ceil((new Date(trip.endDate).getTime() - new Date(trip.start_date).getTime()) / (1000 * 60 * 60 * 24))
          );
          const created = await BookingModel.create({
            userId,
            tripId: trip._id,
            type: 'hotel',
            title: selectedHotel.name,
            details: selectedHotel.location || trip.destination,
            date: `${startDateStr} - ${endDateStr}`,
            time: '2:00 PM Check-in',
            status: 'pending',
            price: (selectedHotel.price || 0) * daysCount,
            currency: trip.baseCurrency || 'INR',
            image: selectedHotel.image || '',
            metadata: {
              pricePerNight: selectedHotel.price || 0,
              nights: daysCount,
              rating: selectedHotel.rating,
              amenities: selectedHotel.amenities || [],
            },
          });
          bookingsCreated.push(created);
        }
      }

      for (const act of selectedActivities) {
        const existingActBooking = await BookingModel.findOne({
          userId,
          tripId: trip._id,
          type: 'activity',
          title: act.name,
          status: { $ne: 'cancelled' },
        });
        if (!existingActBooking) {
          const created = await BookingModel.create({
            userId,
            tripId: trip._id,
            type: 'activity',
            title: act.name,
            details: trip.destination,
            date: startDateStr,
            time: '10:00 AM',
            status: 'pending',
            price: act.price || 0,
            currency: trip.baseCurrency || 'INR',
            image: act.image || '',
            metadata: {
              category: act.category,
              duration: act.duration,
              description: act.description,
            },
          });
          bookingsCreated.push(created);
        }
      }
    }

    // 3. Apply into Itinerary Days if itinerary exists
    if (addToItinerary) {
      const days = await ItineraryModel.find({ tripId: trip._id }).sort({ dayNumber: 1 });
      if (days.length > 0) {
        // Add hotel check-in to Day 1 if not already present
        if (selectedHotel) {
          const day1 = days[0]!;
          const alreadyHasHotel = day1.activities.some(
            (a) => a.title.toLowerCase() === selectedHotel.name.toLowerCase() || a.title.toLowerCase().includes(selectedHotel.name.toLowerCase())
          );
          if (!alreadyHasHotel) {
            day1.activities.unshift({
              time: '02:00 PM',
              title: `Check-in: ${selectedHotel.name}`,
              description: selectedHotel.description || `Stay at ${selectedHotel.name} (${selectedHotel.location || trip.destination})`,
              location: selectedHotel.location || trip.destination,
              category: 'hotel',
              estimatedCost: selectedHotel.price || 0,
              aiGenerated: false,
              completed: false,
              notes: '',
            });
            day1.dailyBudget = day1.activities.reduce((s, a) => s + (a.estimatedCost || 0), 0);
            await day1.save();
            itineraryUpdatedCount += 1;
          }
        }

        // Distribute selected activities across days if not already present
        const existingTitles = new Set(
          days.flatMap((d) => d.activities.map((a) => a.title.toLowerCase()))
        );

        let dayCursor = 0;
        for (const act of selectedActivities) {
          if (existingTitles.has(act.name.toLowerCase())) continue;
          const targetDay = days[dayCursor % days.length]!;
          targetDay.activities.push({
            time: '04:00 PM',
            title: act.name,
            description: act.description || `Recommended ${act.category || 'activity'} in ${trip.destination}`,
            location: trip.destination,
            category: mapCategory(act.category),
            estimatedCost: act.price || 0,
            aiGenerated: false,
            completed: false,
            notes: '',
          });
          targetDay.dailyBudget = targetDay.activities.reduce((s, a) => s + (a.estimatedCost || 0), 0);
          await targetDay.save();
          existingTitles.add(act.name.toLowerCase());
          itineraryUpdatedCount += 1;
          dayCursor += 1;
        }
      }
    }

    res.status(200).json({
      success: true,
      message: 'Selections saved to your trip and bookings',
      bookingsCreatedCount: bookingsCreated.length,
      itineraryUpdatedCount,
      trip,
    });
  } catch (error: any) {
    console.error('[RecommendationController] Apply error:', error.message);
    res.status(500).json({ success: false, error: 'Failed to apply recommendations' });
  }
};
