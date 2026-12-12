# BhramanAI Deployment Guide

## Architecture Overview

- **Frontend:** React 19 + TypeScript + Vite SPA (served by Nginx in Docker, or Vercel/Netlify)
- **Backend:** Node.js + Express 5 + LangGraph + Passport.js + MCP Orchestrator
- **Database:** MongoDB (MongoDB Atlas or containerized Mongo 7)
- **MCP Tool Servers:** Local stdio subprocesses (`activity-mcp`, `currency-mcp`, `distance-time-mcp`, `flights-mcp`, `hotels-mcp`, `weather-mcp`)

---

## 1. Environment Configuration

### Backend (`backend/.env`)
Copy `backend/.env.example` to `backend/.env` and fill in your credentials:
- `MONGODB_URI`: MongoDB connection string
- `SESSION_SECRET`: Strong 32+ character random secret
- `FRONTEND_URL`: Comma-separated allowed origins (e.g., `https://app.bhramanai.com`)
- `OPENAI_API_KEY`: OpenAI API key for LangGraph agents
- `TAVILY_API_KEY`: Tavily search API key
- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_CALLBACK_URL`: Google OAuth2 + Calendar sync credentials

> **Security Note:** Never commit `.env` files with real secrets. Rotate any keys previously committed to git history before going live.

### Frontend (`frontend/.env`)
Copy `frontend/.env.example` to `frontend/.env`:
- `VITE_API_URL`: Public URL of the backend server (e.g., `https://api.bhramanai.com` or `http://localhost:3000`)

---

## 2. Local Development

1. Build MCP servers:
   ```bash
   for d in mcp-servers/*; do (cd "$d" && npm install && npm run build); done
   ```
2. Start backend:
   ```bash
   cd backend && npm install && npm run dev
   ```
3. Start frontend:
   ```bash
   cd frontend && npm install && npm run dev
   ```

---

## 3. Docker Compose Deployment (Single-Host / VM)

```bash
# Build and start MongoDB, Backend (with MCP servers), and Frontend
docker compose up -d --build

# Check health
curl http://localhost:3000/health
```

---

## 4. Managed Cloud Deployment (Vercel + Railway/Render + MongoDB Atlas)

### Database (MongoDB Atlas)
1. Create a MongoDB Atlas cluster and database user.
2. Allow inbound network access from your backend host IP (or `0.0.0.0/0` with strong credentials).
3. Mongoose automatically creates configured indexes (`User`, `Trip`, `Itinerary`, `Booking`, `Conversation`) on startup.

### Backend (Railway or Render)
1. Set repository root as build context using `backend/Dockerfile` (so `mcp-servers/*` are compiled alongside `backend`).
2. Set environment variables from `backend/.env.example` with `NODE_ENV=production`.
3. Set `FRONTEND_URL` to your deployed frontend HTTPS origin (required for CORS and cross-origin `SameSite=None; Secure` session cookies).
4. Set `GOOGLE_CALLBACK_URL` to `https://<your-backend-domain>/api/auth/google/callback` and register it in Google Cloud Console.
5. Configure health check path `/health`.

### Frontend (Vercel)
1. Set Root Directory to `frontend`.
2. Build Command: `npm run build`, Output Directory: `dist`.
3. Add environment variable `VITE_API_URL=https://<your-backend-domain>`.
4. Add `vercel.json` rewrite rule if needed so SPA routes fall back to `/index.html`.
