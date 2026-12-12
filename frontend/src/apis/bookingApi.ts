import { API_V1 } from '../config/api.config';
const API_BASE = API_V1;

export type BookingType = 'flight' | 'hotel' | 'activity' | 'food' | 'transport';
export type BookingStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';

export interface BookingDetail {
  _id: string;
  userId: string;
  tripId?: {
    _id: string;
    destination: string;
    start_date: string;
    endDate: string;
    status: string;
  } | string;
  type: BookingType;
  title: string;
  details: string;
  date: string;
  time: string;
  status: BookingStatus;
  price: number;
  currency: string;
  bookingRef: string;
  image?: string;
  notes?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface BookingStats {
  totalBookings: number;
  totalSpent: number;
  confirmedCount: number;
  pendingCount: number;
  completedCount: number;
  cancelledCount: number;
}

export interface BookingsListResponse {
  success: boolean;
  bookings: BookingDetail[];
  stats: BookingStats;
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export const bookingApi = {
  getBookings: async (params?: {
    type?: string;
    status?: string;
    tripId?: string;
    search?: string;
    page?: number;
    limit?: number;
  }): Promise<BookingsListResponse> => {
    const query = new URLSearchParams();
    if (params?.type && params.type !== 'all') query.set('type', params.type);
    if (params?.status && params.status !== 'all') query.set('status', params.status);
    if (params?.tripId) query.set('tripId', params.tripId);
    if (params?.search) query.set('search', params.search);
    if (params?.page) query.set('page', String(params.page));
    if (params?.limit) query.set('limit', String(params.limit));

    const qs = query.toString() ? `?${query.toString()}` : '';
    const response = await fetch(`${API_BASE}/bookings${qs}`, { credentials: 'include' });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || `Server error: ${response.status}`);
    return data;
  },

  createBooking: async (payload: {
    tripId?: string;
    type: BookingType;
    title: string;
    details?: string;
    date?: string;
    time?: string;
    status?: BookingStatus;
    price?: number;
    currency?: string;
    notes?: string;
  }): Promise<{ success: boolean; booking: BookingDetail }> => {
    const response = await fetch(`${API_BASE}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      credentials: 'include',
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || `Server error: ${response.status}`);
    return data;
  },

  updateBooking: async (
    bookingId: string,
    updates: {
      status?: BookingStatus;
      date?: string;
      time?: string;
      details?: string;
      price?: number;
      notes?: string;
    }
  ): Promise<{ success: boolean; booking: BookingDetail }> => {
    const response = await fetch(`${API_BASE}/bookings/${bookingId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(updates),
      credentials: 'include',
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || `Server error: ${response.status}`);
    return data;
  },

  deleteBooking: async (bookingId: string): Promise<{ success: boolean; message: string }> => {
    const response = await fetch(`${API_BASE}/bookings/${bookingId}`, {
      method: 'DELETE',
      credentials: 'include',
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || `Server error: ${response.status}`);
    return data;
  },
};
