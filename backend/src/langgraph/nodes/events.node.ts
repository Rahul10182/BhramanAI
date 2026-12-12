import { AIMessage } from '@langchain/core/messages';
import { TravelStateAnnotation } from '../state/travel.state.js';
import { AgentsService } from '../../services/agents.service.js';

/**
 * Events Node: Discovers concerts, festivals, sports matches, and cultural events during the trip.
 */
export const eventsNode = async (state: typeof TravelStateAnnotation.State) => {
  console.log('🎉 [Node: Events] Discovering local events via Events MCP...');
  const { tripContext } = state;
  const destination = tripContext.destinations[0] || 'Unknown';

  const envelope = await AgentsService.runEventsAgent({
    destination,
    startDate: tripContext.start_date,
    endDate: tripContext.endDate,
  });

  const eventLines = envelope.data.events
    .map((e) => `${e.title} (${e.category} on ${e.date} @ ${e.venue})`)
    .join('; ');

  return {
    eventsSummary: envelope.data.events,
    mcpEnvelopes: [envelope],
    messages: [
      new AIMessage(
        `[Events Agent MCP]: Found ${envelope.data.events.length} local events in ${destination}: ${eventLines || 'None found'}.`
      ),
    ],
  };
};
