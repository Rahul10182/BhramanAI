import { StateGraph, START, END } from '@langchain/langgraph';
import { TravelStateAnnotation } from '../state/travel.state.js';

import { researcherNode } from '../nodes/researcher.node.js';
import { weatherNode } from '../nodes/weather.node.js';
import { distanceTimeNode } from '../nodes/distance-time.node.js';
import { eventsNode } from '../nodes/events.node.js';
import { budgetingNode } from '../nodes/budgeting.node.js';
import { itineraryNode } from '../nodes/itinerary.node.js';
import { plannerGraph } from './planner.graph.js';

const workflow = new StateGraph(TravelStateAnnotation)
  .addNode('researcher', researcherNode)
  .addNode('weather', weatherNode)
  .addNode('logistics', distanceTimeNode)
  .addNode('events', eventsNode)
  .addNode('planner', plannerGraph)
  .addNode('budgeting', budgetingNode)
  .addNode('itinerary', itineraryNode)

  // Parallel fan-out from researcher to Weather, Maps (logistics), and Events MCP agents
  .addEdge(START, 'researcher')
  .addEdge('researcher', 'weather')
  .addEdge('researcher', 'logistics')
  .addEdge('researcher', 'events')

  // Converge into Planner -> Budgeting -> Itinerary
  .addEdge('weather', 'planner')
  .addEdge('logistics', 'planner')
  .addEdge('events', 'planner')
  .addEdge('planner', 'budgeting')
  .addEdge('budgeting', 'itinerary')
  .addEdge('itinerary', END);

export const travelGraph = workflow.compile();
