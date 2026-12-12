import { AIMessage } from '@langchain/core/messages';
import { TravelStateAnnotation } from '../state/travel.state.js';
import { AgentsService } from '../../services/agents.service.js';

/**
 * Maps & Routing Node: Computes distance, driving/train/flight times, and timezone via MCP.
 */
export const distanceTimeNode = async (state: typeof TravelStateAnnotation.State) => {
  console.log('🚗 [Node: Maps/DistanceTime] Calculating route via MCP...');
  const { tripContext } = state;
  const source = tripContext.source || 'Delhi';
  const destination = tripContext.destinations[0] || 'Unknown';

  const envelope = await AgentsService.runMapsAgent({ source, destination });

  const summaryText = `Route ${envelope.data.source} → ${envelope.data.destination}: ${envelope.data.distanceKm} km. Drive: ${envelope.data.drivingDuration}, Train: ${envelope.data.trainDurationEstimate}, Flight: ${envelope.data.flightDurationEstimate}. Recommended: ${envelope.data.recommendedMode}.`;

  return {
    routeSummary: envelope.data,
    mcpEnvelopes: [envelope],
    messages: [new AIMessage(`[Maps Agent MCP]: ${summaryText}`)],
  };
};
