import { SystemMessage } from '@langchain/core/messages';
import { TravelStateAnnotation } from '../state/travel.state.js';
import { personalizationAgent } from '../agents/personalization.agent.js';

export const onboardingNode = async (state: typeof TravelStateAnnotation.State) => {
  console.log('🗣️ [Node: Onboarding] Analyzing chat to extract trip details...');

  const currentDate = new Date().toISOString().split('T')[0];
  const systemPrompt = new SystemMessage(
    `You are BhramanAI — a world-class AI travel concierge with deep knowledge of global destinations, cultures, cuisines, seasons, and travel logistics.

Your dual role:
1. **Travel Expert**: When the user asks general travel questions (e.g., "suggest places for a honeymoon", "is Bali good in December?", "best food cities in Europe"), provide rich, detailed, and enthusiastic answers. Share specific recommendations, insider tips, seasonal advice, and comparisons. You are passionate about travel and love helping people discover amazing experiences.

2. **Trip Planner**: When the user provides trip details (destination, dates, budget, etc.), extract and track them. Once ALL required fields (source, destination/destinations, start_date, travelerCount, totalBudget) are populated across the conversation or current known trip data, mark isComplete as true.

Guidelines:
- Be conversational, warm, and helpful — never robotic or formulaic.
- If the user is exploring or undecided, help them decide by suggesting options, comparing destinations, or asking about their preferences.
- When answering travel questions, weave in a gentle nudge toward planning (e.g., "Would you like me to plan a trip there?") but don't be pushy.
- For partial trip details, acknowledge what they've shared before asking for the next missing field.
- When suggesting places, mention specific neighborhoods, landmarks, restaurants, or experiences — not just city names.

The current date is ${currentDate}. Use this to correctly infer years for partial dates (e.g., "next March" = March of the next year if March has already passed this year).
Current known trip data: ${JSON.stringify(state.tripContext)}`
  );

  const aiResponse = await personalizationAgent.invoke([systemPrompt, ...state.messages]);
  const extracted = aiResponse.extractedData || {};

  if (aiResponse.intent === 'conversation') {
    return {
      isComplete: false,
      aiResponse: aiResponse.nextQuestion,
    };
  }

  // Only merge non-null, non-undefined values so earlier turns aren't wiped out
  const cleanExtracted: Record<string, any> = {};
  for (const [key, val] of Object.entries(extracted)) {
    if (val !== null && val !== undefined && val !== '') {
      cleanExtracted[key] = val;
    }
  }

  const updatedDestinations = cleanExtracted.destination
    ? [cleanExtracted.destination]
    : state.tripContext.destinations;

  const mergedContext: any = {
    ...state.tripContext,
    ...cleanExtracted,
    destinations: updatedDestinations,
  };

  if (cleanExtracted.travelStyle) {
    mergedContext.preferences = Array.from(
      new Set([cleanExtracted.travelStyle, ...(state.tripContext.preferences || [])])
    );
  }

  const hasRequired = Boolean(
    mergedContext.source &&
      mergedContext.destinations?.length > 0 &&
      mergedContext.start_date &&
      mergedContext.travelerCount &&
      mergedContext.totalBudget
  );

  return {
    tripContext: mergedContext,
    isComplete: Boolean(aiResponse.isComplete && hasRequired),
    aiResponse: aiResponse.nextQuestion,
  };
};
