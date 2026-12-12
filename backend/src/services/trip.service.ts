import { TripRepository } from '../database/repositories/trip.repository.js';
import { ConversationRepository } from '../database/repositories/conversation.repository.js';
import { ItineraryModel } from '../database/models/itinerary.model.js';
import { TripModel } from '../database/models/trip.model.js';
import { travelGraph } from '../langgraph/graph/travel.graph.js';
import { SseService } from './sse.service.js';
import { AgentsService } from './agents.service.js';
import { HumanMessage } from '@langchain/core/messages';

export class TripService {
  /**
   * Builds easy-language step-by-step guidance from saved itinerary days.
   */
  public static buildEasyGuide(destination: string, days: any[]): string[] {
    return days.map((day, idx) => {
      const titles = (day.activities || []).slice(0, 3).map((a: any) => a.title);
      const phase =
        idx === 0
          ? 'Travel & Arrival'
          : idx === days.length - 1
          ? 'Wrap-up & Departure'
          : 'Explore & Experience';
      const summaryList = titles.length > 0 ? titles.join(', then ') : `Enjoy ${destination} at your own pace`;
      return `Day ${day.dayNumber}: ${phase} — ${summaryList}.`;
    });
  }

  /**
   * Refreshes or populates Weather, Maps/Route, Events, Budget Estimator/Optimizer, and Easy Guide on a trip.
   */
  public static async refreshTripInsights(tripId: string) {
    const trip = await TripModel.findById(tripId);
    if (!trip) throw new Error('Trip not found');

    const startDate = trip.start_date.toISOString().split('T')[0]!;
    const endDate = trip.endDate.toISOString().split('T')[0]!;
    const totalDays = Math.max(
      1,
      Math.ceil(Math.abs(trip.endDate.getTime() - trip.start_date.getTime()) / 86400000) + 1
    );

    const [weatherEnv, mapsEnv, eventsEnv, days] = await Promise.all([
      AgentsService.runWeatherAgent({
        destination: trip.destination,
        startDate,
        days: Math.min(7, totalDays),
      }),
      AgentsService.runMapsAgent({
        source: trip.source || 'Delhi',
        destination: trip.destination,
      }),
      AgentsService.runEventsAgent({
        destination: trip.destination,
        startDate,
        endDate,
      }),
      ItineraryModel.find({ tripId }).sort({ dayNumber: 1 }).lean(),
    ]);

    const budgetEnv = AgentsService.runBudgetEstimatorAndOptimizer({
      source: trip.source || 'Delhi',
      destination: trip.destination,
      distanceKm: mapsEnv.data.distanceKm,
      totalDays,
      travelers: trip.travelers,
      travelStyle: trip.travelStyle,
      budget: trip.budget,
      currency: trip.baseCurrency || 'INR',
      selectedHotelPricePerNight: trip.selectedHotel?.price,
    });

    const easyGuideSummary = this.buildEasyGuide(trip.destination, days);

    const updated = await TripModel.findByIdAndUpdate(
      tripId,
      {
        $set: {
          weatherSummary: weatherEnv.data,
          routeSummary: mapsEnv.data,
          eventsSummary: eventsEnv.data.events,
          budgetBreakdown: budgetEnv.data.breakdown,
          budgetOptimizations: budgetEnv.data.optimizations,
          easyGuideSummary,
        },
      },
      { new: true }
    );

    return updated;
  }

  /**
   * Executes the LangGraph multi-agent MCP orchestration in the background.
   */
  public static async generateAITrip(tripId: string, tripDetails: any): Promise<void> {
    console.log(`\n🚀 [TripService] Starting background AI generation for Trip ID: ${tripId}`);
    const chatId: string | undefined = tripDetails.chatId;

    try {
      const destination =
        tripDetails.destination ||
        (tripDetails.destinations && tripDetails.destinations[0]) ||
        'Unknown';
      const budget = tripDetails.budget || tripDetails.totalBudget || 50000;
      const travelers = tripDetails.travelers || tripDetails.travelerCount || 1;
      const source = tripDetails.source || 'Delhi';
      const travelStyle =
        tripDetails.travelStyle ||
        (tripDetails.preferences && tripDetails.preferences[0]) ||
        'balanced';
      const baseCurrency = tripDetails.baseCurrency || 'INR';

      const start = new Date(tripDetails.start_date || Date.now());
      const end = tripDetails.endDate
        ? new Date(tripDetails.endDate)
        : new Date(start.getTime() + 4 * 24 * 60 * 60 * 1000);
      const diffTime = Math.max(0, end.getTime() - start.getTime());
      const totalDays = Math.min(21, Math.max(1, Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1));

      const prompt = `
        Plan a ${totalDays}-day ${travelStyle} trip to ${destination} for ${travelers} people.
        Departure: ${source}
        Dates: ${start.toDateString()} to ${end.toDateString()}
        Total Budget: ${budget} ${baseCurrency}
        
        Requirements:
        - Create a logical daily itinerary for exactly ${totalDays} days.
        - Prioritize ${travelStyle} accommodations, local events, and activities.
        - Keep the total estimated cost within the budget.
      `.trim();

      const initialState = {
        messages: [new HumanMessage(prompt)],
        tripContext: {
          tripId,
          source,
          start_date: start.toISOString(),
          endDate: end.toISOString(),
          totalDays,
          destinations: [destination],
          totalBudget: Number(budget),
          baseCurrency,
          travelerCount: Number(travelers),
          preferences: [travelStyle, 'sightseeing', 'food'],
        },
        selectedFlights: [],
        selectedHotels: [],
        selectedActivities: [],
        selectedFood: [],
        estimatedCost: 0,
        currentStage: 'planning' as const,
      };

      SseService.sendEvent(tripId, 'progress', {
        step: 'Initialization',
        message: 'Coordinating Weather, Maps, Events & Planner MCP agents...',
        status: 'started',
      });

      const stream = await travelGraph.stream(initialState);
      let weatherSummary: any = null;
      let routeSummary: any = null;
      let eventsSummary: any[] = [];
      let budgetBreakdown: any = null;
      let budgetOptimizations: any[] = [];

      for await (const chunk of stream) {
        const nodeName = Object.keys(chunk)[0] || 'step';
        const nodeData = (chunk as any)[nodeName] || {};

        if (nodeData.weatherSummary) weatherSummary = nodeData.weatherSummary;
        if (nodeData.routeSummary) routeSummary = nodeData.routeSummary;
        if (nodeData.eventsSummary) eventsSummary = nodeData.eventsSummary;
        if (nodeData.budgetBreakdown) budgetBreakdown = nodeData.budgetBreakdown;
        if (nodeData.budgetOptimizations) budgetOptimizations = nodeData.budgetOptimizations;

        let message = `Finished processing ${nodeName}`;
        if (nodeName === 'researcher') message = 'Prepared multi-agent trip context';
        if (nodeName === 'weather') message = 'Weather Agent fetched travel-date forecast';
        if (nodeName === 'logistics') message = 'Maps Agent calculated distance & route durations';
        if (nodeName === 'events') message = 'Events Agent found concerts, festivals & local events';
        if (nodeName === 'planner') message = 'Researched flights, hotels, dining & activities';
        if (nodeName === 'budgeting') message = 'Budget Agent estimated & optimized trip costs';
        if (nodeName === 'itinerary') message = 'Generated and saved your day-by-day itinerary';

        SseService.sendEvent(tripId, 'progress', {
          step: nodeName,
          message,
          status: 'in-progress',
        });
      }

      const savedDays = await ItineraryModel.find({ tripId }).sort({ dayNumber: 1 }).lean();
      if (savedDays.length === 0) {
        throw new Error('Itinerary generation completed without saving any days');
      }

      const easyGuideSummary = this.buildEasyGuide(destination, savedDays);

      await TripRepository.updateTrip(tripId, {
        status: 'completed',
        ...(weatherSummary ? { weatherSummary } : {}),
        ...(routeSummary ? { routeSummary } : {}),
        eventsSummary,
        ...(budgetBreakdown ? { budgetBreakdown } : {}),
        budgetOptimizations,
        easyGuideSummary,
      });

      if (chatId) {
        await ConversationRepository.updateStatus(chatId, 'complete', tripId);
      }
      SseService.sendEvent(tripId, 'complete', {
        message: 'Trip generation successful',
        tripId,
      });
      console.log(`✅ [TripService] Trip generation successful for ID: ${tripId}`);
    } catch (error: any) {
      console.error(`❌ [TripService] AI Generation failed for Trip ID: ${tripId}`, error);
      await TripRepository.markAsFailed(tripId);
      if (chatId) {
        await ConversationRepository.updateStatus(chatId, 'chatting', tripId);
      }
      SseService.sendEvent(tripId, 'error', {
        message: error.message || 'Generation failed',
      });
    }
  }
}
