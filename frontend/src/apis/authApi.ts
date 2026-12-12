import { API_BASE } from '../config/api.config';
const API_URL = API_BASE;

export interface User {
  id: string;
  email: string;
  name?: string;
  avatar?: string;
  provider?: 'local' | 'google';
  phone?: string;
  location?: string;
  bio?: string;
  travelStyle?: string[];
  languages?: string[];
  createdAt?: string;
}

export interface ProfileUpdateData {
  name?: string;
  phone?: string;
  location?: string;
  bio?: string;
  travelStyle?: string[];
  languages?: string[];
  avatar?: string;
}

export interface LoginCredentials {
  email: string;
  password: string;
  rememberMe?: boolean;
}

export interface RegisterData {
  name: string;
  email: string;
  phone?: string;
  password: string;
}

class AuthApi {
  private static instance: AuthApi;

  private constructor() {}

  static getInstance(): AuthApi {
    if (!AuthApi.instance) {
      AuthApi.instance = new AuthApi();
    }
    return AuthApi.instance;
  }

  private mapUser(data: Record<string, unknown>): User {
    return {
      id: String(data._id || data.id || ''),
      email: String(data.email || ''),
      name: data.name as string | undefined,
      avatar: data.avatar as string | undefined,
      provider: data.provider as 'local' | 'google' | undefined,
      phone: data.phone as string | undefined,
      location: data.location as string | undefined,
      bio: data.bio as string | undefined,
      travelStyle: data.travelStyle as string[] | undefined,
      languages: data.languages as string[] | undefined,
      createdAt: data.createdAt as string | undefined,
    };
  }

  async login(credentials: LoginCredentials): Promise<{ success: boolean; user?: User; error?: string }> {
    try {
      const response = await fetch(`${API_URL}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: credentials.email,
          password: credentials.password,
        }),
        credentials: 'include',
      });

      const data = await response.json();

      if (response.ok && data.success !== false) {
        const user = this.mapUser(data);
        localStorage.setItem('user', JSON.stringify(user));
        return { success: true, user };
      }
      return { success: false, error: data.error || 'Login failed' };
    } catch (error) {
      console.error('Login error:', error);
      return { success: false, error: 'Network error - Make sure backend is running' };
    }
  }

  async register(userData: RegisterData): Promise<{ success: boolean; user?: User; error?: string }> {
    try {
      const response = await fetch(`${API_URL}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: userData.name,
          email: userData.email,
          password: userData.password,
          phone: userData.phone,
        }),
        credentials: 'include',
      });

      const data = await response.json();

      if (response.ok) {
        const user = this.mapUser(data);
        localStorage.setItem('user', JSON.stringify(user));
        return { success: true, user };
      }
      return { success: false, error: data.error || 'Registration failed' };
    } catch (error) {
      console.error('Registration error:', error);
      return { success: false, error: 'Network error - Make sure backend is running' };
    }
  }

  async getCurrentUser(): Promise<{ success: boolean; user?: User; error?: string }> {
    try {
      const response = await fetch(`${API_URL}/auth/me`, {
        method: 'GET',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });

      if (response.status === 401 || response.status === 403) {
        localStorage.removeItem('user');
        return { success: false, error: 'Not authenticated' };
      }

      const data = await response.json();

      if (response.ok && data.success) {
        const user = this.mapUser(data.user);
        localStorage.setItem('user', JSON.stringify(user));
        return { success: true, user };
      }

      localStorage.removeItem('user');
      return { success: false, error: 'Not authenticated' };
    } catch (error) {
      console.error('Get user error:', error);
      return { success: false, error: 'Network error' };
    }
  }

  async getFullProfile(): Promise<{ success: boolean; user?: User; error?: string }> {
    try {
      const response = await fetch(`${API_URL}/v1/users/me`, {
        method: 'GET',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });

      const result = await response.json();

      if (response.ok && result.success) {
        const user = this.mapUser(result.user);
        localStorage.setItem('user', JSON.stringify(user));
        return { success: true, user };
      }
      return { success: false, error: result.error || 'Failed to fetch profile' };
    } catch (error) {
      console.error('Get profile error:', error);
      return { success: false, error: 'Network error' };
    }
  }

  async updateProfile(data: ProfileUpdateData): Promise<{ success: boolean; user?: User; error?: string }> {
    try {
      const response = await fetch(`${API_URL}/v1/users/me`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      const result = await response.json();

      if (response.ok && result.success) {
        const user = this.mapUser(result.user);
        localStorage.setItem('user', JSON.stringify(user));
        return { success: true, user };
      }
      return { success: false, error: result.error || 'Update failed' };
    } catch (error) {
      console.error('Update profile error:', error);
      return { success: false, error: 'Network error' };
    }
  }

  async logout(): Promise<{ success: boolean; error?: string }> {
    try {
      const response = await fetch(`${API_URL}/auth/logout`, {
        method: 'POST',
        credentials: 'include',
      });

      localStorage.removeItem('user');

      if (response.ok) {
        return { success: true };
      }
      return { success: false, error: 'Logout failed' };
    } catch (error) {
      console.error('Logout error:', error);
      localStorage.removeItem('user');
      return { success: false, error: 'Network error' };
    }
  }

  googleLogin(): void {
    window.location.href = `${API_URL}/auth/google`;
  }

  isAuthenticated(): boolean {
    return localStorage.getItem('user') !== null;
  }

  getStoredUser(): User | null {
    const user = localStorage.getItem('user');
    if (!user) return null;
    try {
      return JSON.parse(user);
    } catch {
      return null;
    }
  }

  async getRecommendations(tripId: string): Promise<{ success: boolean; data?: Record<string, unknown>; error?: string }> {
    try {
      const response = await fetch(`${API_URL}/v1/recommendations/${tripId}`, {
        method: 'GET',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
      });

      const result = await response.json();

      if (response.ok && result.success) {
        return { success: true, data: result };
      }
      return { success: false, error: result.error || 'Failed to fetch recommendations' };
    } catch (error) {
      console.error('Recommendations error:', error);
      return { success: false, error: 'Network error' };
    }
  }
}

export const authApi = AuthApi.getInstance();
export type { User as UserType };
