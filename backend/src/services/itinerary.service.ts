import mongoose from 'mongoose';
import { ItineraryRepository } from '../database/repositories/itinerary.repository.js';
import { ItineraryModel } from '../database/models/itinerary.model.js';

export class ItineraryService {
    public static async saveGeneratedItinerary(tripId: string, startDateStr: string, aiDays: any[]) {
        console.log(`\n💾 [Service: Itinerary] Formatting and saving ${aiDays.length} days to database...`);
        
        const baseDate = new Date(startDateStr);

        // Idempotent: clear any partial/prior days for this tripId before inserting
        await ItineraryModel.deleteMany({ tripId });
        
        // 1. Map the LLM output to the Mongoose Schema
        const itinerariesToSave = aiDays.map((dayData: any) => {
            const dayDate = new Date(baseDate);
            dayDate.setDate(dayDate.getDate() + (dayData.dayNumber - 1));

            const activities = dayData.activities.map((act: any) => ({
                time: act.time,
                title: act.title,
                description: act.description,
                location: act.location || "Location not specified",
                category: act.category || "other",
                estimatedCost: act.estimatedCost || act.estimated_cost || 0,
                aiGenerated: true
            }));

            const dailyBudget = activities.reduce((sum: number, a: any) => sum + (a.estimatedCost || 0), 0);

            return {
                tripId: tripId as unknown as mongoose.Types.ObjectId,
                dayNumber: dayData.dayNumber,
                date: dayDate,
                activities,
                weather: dayData.weather || null,
                dailyBudget
            };
        });

        // 2. Save to DB via Repository
        const savedItineraries = await ItineraryRepository.createBulk(itinerariesToSave);
        console.log(`✅ [Service: Itinerary] Successfully saved to MongoDB.`);
        return savedItineraries;
    }
}