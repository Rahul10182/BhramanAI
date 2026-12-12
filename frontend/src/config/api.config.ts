// frontend/src/config/api.config.ts
// Central API configuration - reads from environment variables
// In development: VITE_API_URL=http://localhost:3000
// In production: VITE_API_URL=https://your-backend.railway.app

export const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';
export const API_BASE = `${API_URL}/api`;
export const API_V1 = `${API_URL}/api/v1`;
