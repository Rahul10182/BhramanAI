import { API_V1 } from '../config/api.config';
const API_BASE = API_V1;

export interface MCPAgentEnvelope<T> {
  protocol: 'mcp-agent-v1';
  agent: 'weather' | 'maps' | 'events' | 'budget' | 'itinerary';
  mcpServer: string;
  toolName: string;
  status: 'ok' | 'fallback' | 'error';
  timestamp: string;
  summary: string;
  data: T;
}

export interface DailyForecast {
  date: string;
  tempHigh: number;
  tempLow: number;
  precipitationMm: number;
  condition: string;
}

export interface WeatherAgentResult {
  destination: string;
  startDate: string;
  days: number;
  avgTempHigh: number;
  avgTempLow: number;
  rainyDays: number;
  overallCondition: string;
  packingTips: string[];
  daily: DailyForecast[];
}

export interface MapsAgentResult {
  source: string;
  destination: string;
  distanceKm: number;
  drivingDuration: string;
  trainDurationEstimate: string;
  flightDurationEstimate: string;
  recommendedMode: 'flight' | 'train' | 'drive';
  timezone: string;
  routeSteps: string[];
}

export interface LocalEventItem {
  id: string;
  title: string;
  category: 'concert' | 'festival' | 'sports' | 'cultural';
  date: string;
  venue: string;
  description: string;
  estimatedPrice: number;
  url?: string;
  source?: string;
}

export interface EventsAgentResult {
  destination: string;
  startDate: string;
  endDate: string;
  events: LocalEventItem[];
}

export interface BudgetBreakdown {
  currency: string;
  travelOptions: {
    fuel: number;
    publicTransport: number;
    flight: number;
  };
  recommendedTransportMode: 'flight' | 'publicTransport' | 'fuel';
  recommendedTransportCost: number;
  stayEstimate: number;
  foodEstimate: number;
  activitiesEstimate: number;
  totalEstimatedCost: number;
  perPersonCost: number;
}

export interface BudgetOptimizationTip {
  id: string;
  category: 'transport' | 'accommodation' | 'activities';
  title: string;
  description: string;
  currentCost: number;
  optimizedCost: number;
  savings: number;
  applyMode?: 'train' | 'fuel' | 'budget_stay';
}

export interface BudgetOptimizerResult {
  breakdown: BudgetBreakdown;
  optimizations: BudgetOptimizationTip[];
  totalPotentialSavings: number;
  withinBudget: boolean;
  budgetGap: number;
}

export interface DestinationComparisonItem {
  destination: string;
  weather: WeatherAgentResult;
  route: MapsAgentResult;
  events: LocalEventItem[];
  budget: BudgetBreakdown;
  score: number;
  pros: string[];
  cons: string[];
}

export interface ComparisonResult {
  _id?: string;
  source: string;
  startDate: string;
  endDate: string;
  travelers: number;
  budget: number;
  currency: string;
  winner: string;
  winnerReason: string;
  items: DestinationComparisonItem[];
  createdAt?: string;
}

export const agentsApi = {
  getWeather: async (payload: {
    destination: string;
    start_date?: string;
    days?: number;
  }): Promise<{ success: boolean; envelope: MCPAgentEnvelope<WeatherAgentResult> }> => {
    const res = await fetch(`${API_BASE}/agents/weather`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      credentials: 'include',
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `Server error: ${res.status}`);
    return data;
  },

  getRoute: async (payload: {
    source: string;
    destination: string;
  }): Promise<{ success: boolean; envelope: MCPAgentEnvelope<MapsAgentResult> }> => {
    const res = await fetch(`${API_BASE}/agents/maps`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      credentials: 'include',
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `Server error: ${res.status}`);
    return data;
  },

  getEvents: async (payload: {
    destination: string;
    start_date?: string;
    end_date?: string;
    category?: 'all' | 'concert' | 'festival' | 'sports' | 'cultural';
  }): Promise<{ success: boolean; envelope: MCPAgentEnvelope<EventsAgentResult> }> => {
    const res = await fetch(`${API_BASE}/agents/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      credentials: 'include',
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `Server error: ${res.status}`);
    return data;
  },

  estimateBudget: async (payload: {
    source?: string;
    destination: string;
    start_date?: string;
    endDate?: string;
    totalDays?: number;
    travelers?: number;
    travelStyle?: string;
    budget?: number;
    baseCurrency?: string;
  }): Promise<{
    success: boolean;
    envelope: MCPAgentEnvelope<BudgetOptimizerResult>;
    routeSummary?: MapsAgentResult | null;
  }> => {
    const res = await fetch(`${API_BASE}/agents/budget-estimate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      credentials: 'include',
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `Server error: ${res.status}`);
    return data;
  },

  compareDestinations: async (payload: {
    source: string;
    destinations: string[];
    start_date: string;
    endDate: string;
    travelers: number;
    budget: number;
    baseCurrency?: string;
  }): Promise<{ success: boolean; comparison: ComparisonResult }> => {
    const res = await fetch(`${API_BASE}/agents/compare`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      credentials: 'include',
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `Server error: ${res.status}`);
    return data;
  },

  getComparisons: async (): Promise<{ success: boolean; comparisons: ComparisonResult[] }> => {
    const res = await fetch(`${API_BASE}/agents/comparisons`, { credentials: 'include' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || `Server error: ${res.status}`);
    return data;
  },
};
