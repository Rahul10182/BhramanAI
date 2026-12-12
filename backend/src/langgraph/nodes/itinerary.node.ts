import { SystemMessage, HumanMessage, ToolMessage } from '@langchain/core/messages';
import { itineraryLLM } from '../agents/itinerary.agent.js';
import { TravelStateAnnotation } from '../state/travel.state.js';
import { saveItineraryTool } from '../tools/itinerary.tool.js';

export const itineraryNode = async (state: typeof TravelStateAnnotation.State) => {
  console.log('\n📝 [Node: Itinerary] Structuring and Auto-Executing DB Save...');

  const {
    tripContext,
    selectedHotels,
    selectedActivities,
    selectedFood,
    weatherSummary,
    routeSummary,
    eventsSummary,
    budgetBreakdown,
    messages,
  } = state;

  const recentAgentNotes = messages
    .slice(-6)
    .map((m) => (typeof m.content === 'string' ? m.content : JSON.stringify(m.content)))
    .join('\n--- ');

  const tripDuration = tripContext?.totalDays || 5;
  const travelStyle =
    tripContext?.preferences?.join(', ') || (tripContext as any)?.travelStyle || 'standard';
  const destinations = tripContext?.destinations?.join(', ') || 'the destination';

  const systemPrompt = `You are the Lead Travel Architect for BhramanAI.
Your objective is to synthesize raw JSON travel data and agent research notes into a flawless, chronological, and engaging ${tripDuration}-day itinerary.

CRITICAL INSTRUCTIONS:
1. EXACT DURATION: You MUST generate exactly ${tripDuration} days of itinerary. Do not stop early.
2. THEMATIC CONSISTENCY: The user's preferred travel style is "${travelStyle}". Tailor descriptions, pacing, and any invented filler activities specifically to this vibe.
3. DATA PRIORITIZATION: Use the provided JSON data (Hotels, Flights, Activities, Food) first. If you run out of provided items, you MUST INVENT highly realistic, context-appropriate suggestions for ${destinations} that match the "${travelStyle}" vibe.
4. LOGICAL LOGISTICS:
   - Day 1 MUST include Arrival/Flight info and Hotel Check-in.
   - Day ${tripDuration} MUST include Hotel Check-out and Departure/Flight info.
   - Ensure reasonable travel time between activities.
   - If exact flight data wasn't provided, INVENT a realistic flight itinerary using the nearest major airports.
5. WEATHER AWARENESS: Read the agent research notes. If weather warnings exist, adjust the itinerary accordingly.

CRITICAL SCHEMA RULES (DO NOT VIOLATE):
- You MUST call the 'save_final_itinerary' tool to finalize the output.
- The 'category' field for each activity MUST be strictly chosen from: "flight", "hotel", "food", "attraction", "transport", "leisure", "shopping", "other".
- You MUST pass the exact tripId (${tripContext?.tripId}) and startDate (${tripContext?.start_date}) to the tool.`;

  const rawDataMessage = `
### Trip Context
Trip ID: ${tripContext?.tripId || 'UNKNOWN_ID'}
Start Date: ${tripContext?.start_date || 'UNKNOWN_DATE'}
Total Days: ${tripDuration}
Destinations: ${destinations}
Travel Style/Vibe: ${travelStyle}
Estimated Budget: ${tripContext?.totalBudget || (tripContext as any)?.budget || 'Unknown'}

### MCP Agent Structured Insights:
- Weather Summary: ${weatherSummary ? JSON.stringify(weatherSummary) : 'None'}
- Route & Distance Summary: ${routeSummary ? JSON.stringify(routeSummary) : 'None'}
- Local Events (Concerts/Festivals/Sports): ${eventsSummary?.length ? JSON.stringify(eventsSummary) : 'None'}
- Budget Breakdown: ${budgetBreakdown ? JSON.stringify(budgetBreakdown) : 'None'}

### Agent Research Notes (Contains Weather, Events & Flights):
${recentAgentNotes}

### Structured Data:
- Hotels: ${selectedHotels?.length > 0 ? JSON.stringify(selectedHotels) : `None provided. Invent a ${travelStyle} stay.`}
- Activities: ${selectedActivities?.length > 0 ? JSON.stringify(selectedActivities) : `None provided. Suggest ${travelStyle} activities.`}
- Food: ${selectedFood?.length > 0 ? JSON.stringify(selectedFood) : `None provided. Suggest dining fitting a ${travelStyle} vibe.`}
`;

  try {
    let aiResponse = await itineraryLLM.invoke([
      new SystemMessage(systemPrompt),
      new HumanMessage(rawDataMessage),
    ]);

    let toolCall = aiResponse.tool_calls?.find((tc) => tc.name === 'save_final_itinerary');

    // Retry once with explicit reminder if LLM didn't invoke the save tool
    if (!toolCall) {
      console.warn('⚠️ [Node: Itinerary] AI did not invoke save_final_itinerary on first pass. Retrying...');
      aiResponse = await itineraryLLM.invoke([
        new SystemMessage(systemPrompt),
        new HumanMessage(rawDataMessage),
        aiResponse,
        new HumanMessage(
          `You must call the 'save_final_itinerary' tool right now with tripId="${tripContext?.tripId}", startDate="${tripContext?.start_date}", and all ${tripDuration} days.`
        ),
      ]);
      toolCall = aiResponse.tool_calls?.find((tc) => tc.name === 'save_final_itinerary');
    }

    if (!toolCall) {
      throw new Error('Itinerary generation failed: AI did not produce structured itinerary output.');
    }

    console.log(`🛠️ [Node: Itinerary] Executing tool: ${toolCall.name}`);
    const toolInput = toolCall.args as unknown as Parameters<typeof saveItineraryTool.invoke>[0];
    const toolOutput = await saveItineraryTool.invoke(toolInput);

    const toolMessage = new ToolMessage({
      content: typeof toolOutput === 'string' ? toolOutput : JSON.stringify(toolOutput),
      tool_call_id: toolCall.id!,
    });

    console.log('✅ [Node: Itinerary] Tool execution finished and state updated.');

    return {
      messages: [aiResponse, toolMessage],
      currentStage: 'completed',
    };
  } catch (error: any) {
    console.error('❌ [Node: Itinerary] Failed to generate/save itinerary:', error);
    throw error;
  }
};
