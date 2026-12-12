import { API_V1 } from '../config/api.config';
const API_BASE = API_V1;

export interface TripContext {
  source?: string | null;
  destination?: string | null;
  destinations?: string[];
  start_date?: string | null;
  endDate?: string | null;
  travelerCount?: number | null;
  totalBudget?: number | null;
  baseCurrency?: string;
  preferences?: string[];
}

export interface ChatResponse {
  status: 'chatting' | 'planning_initiated';
  reply: string;
  extractedData?: TripContext;
  tripId?: string;
}

export interface ItineraryActivity {
  time: string;
  title: string;
  description: string;
  location?: string;
  category?: string;
  aiGenerated?: boolean;
}

export interface ItineraryDay {
  _id: string;
  tripId: string;
  dayNumber: number;
  date: string;
  activities: ItineraryActivity[];
}

export interface ConversationSummary {
  chatId: string;
  title: string;
  status: 'chatting' | 'planning' | 'complete';
  updatedAt: string;
}

export interface ConversationFull {
  chatId: string;
  title: string;
  status: 'chatting' | 'planning' | 'complete';
  messages: { role: 'user' | 'assistant'; content: string; timestamp: string }[];
  extractedData: TripContext;
  tripId?: string;
}

export const chatApi = {
  sendMessage: async (chatId: string, userId: string, messages: { role: string; content: string }[]): Promise<ChatResponse> => {
    const response = await fetch(`${API_BASE}/chat/${chatId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userId, messages }),
      credentials: 'include',
    });
    
    if (!response.ok) {
      throw new Error(`Server error: ${response.status}`);
    }
    return response.json();
  },

  /**
   * GET /api/v1/chat/ — List all conversations for the authenticated user
   */
  getConversations: async (): Promise<ConversationSummary[]> => {
    const response = await fetch(`${API_BASE}/chat/`, { credentials: 'include' });
    if (!response.ok) {
      throw new Error(`Server error: ${response.status}`);
    }
    return response.json();
  },

  /**
   * GET /api/v1/chat/:chatId — Load a full conversation with all messages
   */
  getConversation: async (chatId: string): Promise<ConversationFull | null> => {
    const response = await fetch(`${API_BASE}/chat/${chatId}`, { credentials: 'include' });
    if (!response.ok) {
      throw new Error(`Server error: ${response.status}`);
    }
    return response.json();
  },

  getTripStatus: async (tripId: string) => {
    const response = await fetch(`${API_BASE}/trips/${tripId}`, { credentials: 'include' });
    if (!response.ok) {
      throw new Error(`Server error: ${response.status}`);
    }
    return response.json();
  },

  getItinerary: async (tripId: string): Promise<ItineraryDay[]> => {
    const response = await fetch(`${API_BASE}/itineraries/${tripId}`, { credentials: 'include' });
    if (!response.ok) {
      throw new Error(`Server error: ${response.status}`);
    }
    return response.json();
  },

  deleteConversation: async (chatId: string): Promise<void> => {
    const response = await fetch(`${API_BASE}/chat/${chatId}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    if (!response.ok) {
      throw new Error(`Server error: ${response.status}`);
    }
  }
};
