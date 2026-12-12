import { API_V1 } from '../config/api.config';
import type {
  WeatherAgentResult,
  MapsAgentResult,
  LocalEventItem,
  BudgetBreakdown,
  BudgetOptimizationTip,
} from './agentsApi';
const API_BASE = API_V1;

export interface TripDetail {
  _id: string;
  userId: string;
  chatId?: string;
  source?: string;
  destination: string;
  start_date: string;
  endDate: string;
  budget: number;
  baseCurrency?: string;
  travelers: number;
  travelStyle: string;
  status: 'planning' | 'booked' | 'completed' | 'failed';
  shareToken?: string;
  isShared?: boolean;
  selectedHotel?: {
    id?: string;
    name: string;
    price: number;
    rating?: number;
    location?: string;
    image?: string;
    amenities?: string[];
  };
  notes?: string;
  weatherSummary?: WeatherAgentResult;
  routeSummary?: MapsAgentResult;
  eventsSummary?: LocalEventItem[];
  budgetBreakdown?: BudgetBreakdown;
  budgetOptimizations?: BudgetOptimizationTip[];
  easyGuideSummary?: string[];
  createdAt: string;
  updatedAt: string;
}

export interface ActivityDetail {
  time: string;
  title: string;
  description: string;
  location: string;
  category: string;
  estimatedCost: number;
  aiGenerated: boolean;
  completed?: boolean;
  notes?: string;
}

export interface WeatherDetail {
  condition: string;
  tempHigh: number;
  tempLow: number;
  icon: string;
}

export interface ItineraryDayDetail {
  _id: string;
  tripId: string;
  dayNumber: number;
  date: string;
  activities: ActivityDetail[];
  weather?: WeatherDetail;
  dailyBudget: number;
}

export interface AlternativesResponse {
  currentActivity: ActivityDetail;
  alternatives: (ActivityDetail & { name?: string; price?: number; duration?: string })[];
  dayId: string;
  activityIndex: number;
}

export interface PlanTripPayload {
  destination: string;
  source?: string;
  start_date: string;
  endDate: string;
  budget: number;
  travelers: number;
  travelStyle?: string;
  baseCurrency?: string;
}

export const tripApi = {
  planTrip: async (payload: PlanTripPayload): Promise<{ message: string; tripId: string; status: string }> => {
    const response = await fetch(`${API_BASE}/trips/plan`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      credentials: 'include',
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || `Server error: ${response.status}`);
    return data;
  },

  getTripById: async (tripId: string): Promise<TripDetail> => {
    const response = await fetch(`${API_BASE}/trips/${tripId}`, { credentials: 'include' });
    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      throw new Error(err.error || `Server error: ${response.status}`);
    }
    return response.json();
  },

  getUserTrips: async (
    userId: string,
    params?: { status?: string; search?: string }
  ): Promise<TripDetail[]> => {
    const query = new URLSearchParams();
    if (params?.status && params.status !== 'all') query.set('status', params.status);
    if (params?.search) query.set('search', params.search);
    const qs = query.toString() ? `?${query.toString()}` : '';
    const response = await fetch(`${API_BASE}/trips/user/${userId}${qs}`, {
      credentials: 'include',
    });
    if (!response.ok) throw new Error(`Server error: ${response.status}`);
    return response.json();
  },

  updateTrip: async (tripId: string, updates: Partial<TripDetail>): Promise<TripDetail> => {
    const response = await fetch(`${API_BASE}/trips/${tripId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
      credentials: 'include',
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || `Server error: ${response.status}`);
    return data;
  },

  deleteTrip: async (tripId: string): Promise<{ message: string }> => {
    const response = await fetch(`${API_BASE}/trips/${tripId}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || `Server error: ${response.status}`);
    return data;
  },

  confirmTrip: async (
    tripId: string
  ): Promise<{ message: string; trip: TripDetail; calendarEvents?: string[]; calendarSyncError?: string }> => {
    const response = await fetch(`${API_BASE}/trips/${tripId}/confirm`, {
      method: 'POST',
      credentials: 'include',
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || `Server error: ${response.status}`);
    return data;
  },

  shareTrip: async (
    tripId: string
  ): Promise<{ success: boolean; shareToken: string; isShared: boolean }> => {
    const response = await fetch(`${API_BASE}/trips/${tripId}/share`, {
      method: 'POST',
      credentials: 'include',
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || `Server error: ${response.status}`);
    return data;
  },

  unshareTrip: async (tripId: string): Promise<{ success: boolean; isShared: boolean }> => {
    const response = await fetch(`${API_BASE}/trips/${tripId}/share`, {
      method: 'DELETE',
      credentials: 'include',
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || `Server error: ${response.status}`);
    return data;
  },

  getSharedTrip: async (
    shareToken: string
  ): Promise<{ success: boolean; trip: TripDetail; itinerary: ItineraryDayDetail[] }> => {
    const response = await fetch(`${API_BASE}/trips/shared/${shareToken}`);
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || `Server error: ${response.status}`);
    return data;
  },

  getItinerary: async (tripId: string): Promise<ItineraryDayDetail[]> => {
    const response = await fetch(`${API_BASE}/itineraries/${tripId}`, { credentials: 'include' });
    if (!response.ok) throw new Error(`Server error: ${response.status}`);
    return response.json();
  },

  addActivity: async (
    dayId: string,
    activity: Omit<ActivityDetail, 'aiGenerated'>
  ): Promise<ItineraryDayDetail> => {
    const response = await fetch(`${API_BASE}/itineraries/${dayId}/activities`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(activity),
      credentials: 'include',
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || `Server error: ${response.status}`);
    return data;
  },

  patchActivity: async (
    dayId: string,
    activityIndex: number,
    updates: Partial<ActivityDetail>
  ): Promise<ItineraryDayDetail> => {
    const response = await fetch(`${API_BASE}/itineraries/${dayId}/activities/${activityIndex}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
      credentials: 'include',
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || `Server error: ${response.status}`);
    return data;
  },

  replaceActivity: async (
    dayId: string,
    activityIndex: number,
    activity: Partial<ActivityDetail>
  ): Promise<ItineraryDayDetail> => {
    const response = await fetch(`${API_BASE}/itineraries/${dayId}/activities/${activityIndex}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(activity),
      credentials: 'include',
    });
    if (!response.ok) throw new Error(`Server error: ${response.status}`);
    return response.json();
  },

  getAlternatives: async (
    dayId: string,
    activityIndex: number
  ): Promise<AlternativesResponse> => {
    const response = await fetch(`${API_BASE}/itineraries/${dayId}/alternatives/${activityIndex}`, {
      credentials: 'include',
    });
    if (!response.ok) throw new Error(`Server error: ${response.status}`);
    return response.json();
  },

  updateItineraryDay: async (
    dayId: string,
    updates: Partial<ItineraryDayDetail>
  ): Promise<ItineraryDayDetail> => {
    const response = await fetch(`${API_BASE}/itineraries/${dayId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
      credentials: 'include',
    });
    if (!response.ok) throw new Error(`Server error: ${response.status}`);
    return response.json();
  },

  deleteActivity: async (
    dayId: string,
    activityIndex: number,
    currentActivities: ActivityDetail[]
  ): Promise<ItineraryDayDetail> => {
    const updated = currentActivities.filter((_, i) => i !== activityIndex);
    const response = await fetch(`${API_BASE}/itineraries/${dayId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        activities: updated,
        dailyBudget: updated.reduce((sum, a) => sum + (a.estimatedCost || 0), 0),
      }),
      credentials: 'include',
    });
    if (!response.ok) throw new Error(`Server error: ${response.status}`);
    return response.json();
  },

  applyRecommendations: async (
    tripId: string,
    payload: {
      selectedHotel?: Record<string, unknown> | null;
      selectedActivities?: Record<string, unknown>[];
      addToItinerary?: boolean;
      createBookings?: boolean;
    }
  ): Promise<{
    success: boolean;
    message: string;
    bookingsCreatedCount: number;
    itineraryUpdatedCount: number;
    trip: TripDetail;
  }> => {
    const response = await fetch(`${API_BASE}/recommendations/${tripId}/apply`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      credentials: 'include',
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || `Server error: ${response.status}`);
    return data;
  },

  getStreamUrl: (tripId: string): string => `${API_BASE}/trips/stream/${tripId}`,

  refreshInsights: async (tripId: string): Promise<{ success: boolean; trip: TripDetail }> => {
    const response = await fetch(`${API_BASE}/trips/${tripId}/refresh-insights`, {
      method: 'POST',
      credentials: 'include',
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || `Server error: ${response.status}`);
    return data;
  },

  applyOptimization: async (
    tripId: string,
    optimizationId: string
  ): Promise<{ success: boolean; message: string; trip: TripDetail }> => {
    const response = await fetch(`${API_BASE}/trips/${tripId}/apply-optimization`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ optimizationId }),
      credentials: 'include',
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || `Server error: ${response.status}`);
    return data;
  },

  getCalendarIcsUrl: (tripId: string): string => `${API_BASE}/trips/${tripId}/calendar.ics`,
};
