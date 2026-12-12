import { AIMessage } from '@langchain/core/messages';
import { TravelStateAnnotation } from '../state/travel.state.js';
import { AgentsService } from '../../services/agents.service.js';

/**
 * Weather Node: Fetches MCP weather forecasts for the trip destination & dates.
 */
export const weatherNode = async (state: typeof TravelStateAnnotation.State) => {
  console.log('🌤️ [Node: Weather] Fetching MCP forecast for destination...');
  const { tripContext } = state;
  const destination = tripContext.destinations[0] || 'Unknown';

  const envelope = await AgentsService.runWeatherAgent({
    destination,
    startDate: tripContext.start_date,
    days: Math.min(7, Math.max(1, tripContext.totalDays || 4)),
  });

  const summaryText = `Weather Forecast (${envelope.data.overallCondition}): ${envelope.data.avgTempLow}°C–${envelope.data.avgTempHigh}°C, ${envelope.data.rainyDays} rainy day(s). Packing tips: ${envelope.data.packingTips.join('; ')}.`;

  return {
    weatherSummary: envelope.data,
    mcpEnvelopes: [envelope],
    messages: [new AIMessage(`[Weather Agent MCP]: ${summaryText}`)],
  };
};
