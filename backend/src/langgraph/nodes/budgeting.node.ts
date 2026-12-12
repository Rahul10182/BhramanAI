import { AIMessage } from '@langchain/core/messages';
import { TravelStateAnnotation } from '../state/travel.state.js';
import { AgentsService } from '../../services/agents.service.js';

/**
 * Budget Estimator & Optimizer Node: Computes transport modes (fuel/public transport/flight) & AI savings.
 */
export const budgetingNode = async (state: typeof TravelStateAnnotation.State) => {
  console.log('💰 [Node: Budgeting] Computing breakdown & AI budget optimizations...');
  const { tripContext, routeSummary } = state;

  const destination = tripContext.destinations[0] || 'Unknown';
  const distanceKm = Number(routeSummary?.distanceKm) || 500;

  const envelope = AgentsService.runBudgetEstimatorAndOptimizer({
    source: tripContext.source || 'Delhi',
    destination,
    distanceKm,
    totalDays: tripContext.totalDays || 4,
    travelers: tripContext.travelerCount || 1,
    travelStyle: tripContext.preferences?.[0] || 'balanced',
    budget: tripContext.totalBudget,
    currency: tripContext.baseCurrency || 'INR',
  });

  return {
    budgetBreakdown: envelope.data.breakdown,
    budgetOptimizations: envelope.data.optimizations,
    estimatedCost: state.estimatedCost || envelope.data.breakdown.totalEstimatedCost,
    mcpEnvelopes: [envelope],
    messages: [new AIMessage(`[Budget Agent MCP]: ${envelope.summary}`)],
  };
};
