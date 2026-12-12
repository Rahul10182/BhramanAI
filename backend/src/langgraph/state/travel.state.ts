import { Annotation, messagesStateReducer } from '@langchain/langgraph';
import { BaseMessage } from '@langchain/core/messages';

export interface TripContext {
  tripId: string;
  source: string;
  start_date: string;
  destinations: string[];
  endDate?: string;
  totalDays: number;
  totalBudget?: number;
  baseCurrency: string;
  travelerCount: number;
  preferences: string[];
}

export const TravelStateAnnotation = Annotation.Root({
  messages: Annotation<BaseMessage[]>({
    reducer: messagesStateReducer,
    default: () => [],
  }),

  tripContext: Annotation<TripContext>({
    reducer: (curr, update) => ({ ...curr, ...update }),
    default: () => ({
      tripId: '',
      source: '',
      start_date: '',
      destinations: [],
      totalDays: 0,
      totalBudget: 0,
      baseCurrency: 'INR',
      travelerCount: 1,
      preferences: [],
    }),
  }),

  isComplete: Annotation<boolean>({
    reducer: (_curr, update) => update,
    default: () => false,
  }),

  aiResponse: Annotation<string>({
    reducer: (_curr, update) => update,
    default: () => '',
  }),

  researchNotes: Annotation<string[]>({
    reducer: (_curr, update) => update,
    default: () => [],
  }),

  weatherSummary: Annotation<Record<string, any> | null>({
    reducer: (_curr, update) => update,
    default: () => null,
  }),

  routeSummary: Annotation<Record<string, any> | null>({
    reducer: (_curr, update) => update,
    default: () => null,
  }),

  eventsSummary: Annotation<any[]>({
    reducer: (_curr, update) => update,
    default: () => [],
  }),

  budgetBreakdown: Annotation<Record<string, any> | null>({
    reducer: (_curr, update) => update,
    default: () => null,
  }),

  budgetOptimizations: Annotation<any[]>({
    reducer: (_curr, update) => update,
    default: () => [],
  }),

  mcpEnvelopes: Annotation<any[]>({
    reducer: (curr, update) => [...curr, ...update],
    default: () => [],
  }),

  selectedHotels: Annotation<any[]>({
    reducer: (_curr, update) => update,
    default: () => [],
  }),

  selectedActivities: Annotation<any[]>({
    reducer: (_curr, update) => update,
    default: () => [],
  }),

  selectedFood: Annotation<any[]>({
    reducer: (_curr, update) => update,
    default: () => [],
  }),

  selectedFlights: Annotation<any[]>({
    reducer: (_curr, update) => update,
    default: () => [],
  }),

  estimatedCost: Annotation<number>({
    reducer: (curr, update) => update ?? curr,
    default: () => 0,
  }),

  currentStage: Annotation<'planning' | 'booking' | 'completed'>({
    reducer: (_curr, update) => update,
    default: () => 'planning',
  }),
});

export type TravelState = typeof TravelStateAnnotation.State;
