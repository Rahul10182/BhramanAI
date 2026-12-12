import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import session from 'express-session';
import MongoStore from 'connect-mongo';
import passport from 'passport';
import { securityHeaders } from './api/middlewares/security.middleware.js';
import authRoutes from './api/routes/auth.routes.js';
import './config/passport.config.js';
import tripRoutes from './api/routes/trip.routes.js';
import itineraryRoutes from './api/routes/itinerary.routes.js';
import userRoutes from './api/routes/user.routes.js';
import chatRoutes from './api/routes/chat.routes.js';
import recommendationRoutes from './api/routes/recommendation.routes.js';
import bookingRoutes from './api/routes/booking.routes.js';
import agentRoutes from './api/routes/agent.routes.js';

const app = express();
const isProd = process.env.NODE_ENV === 'production';
const isTest = process.env.NODE_ENV === 'test';

if (isProd) {
  app.set('trust proxy', 1);
  if (!process.env.SESSION_SECRET || process.env.SESSION_SECRET === 'secret-key') {
    console.warn('⚠️ [Security] SESSION_SECRET should be set to a strong secret in production.');
  }
}

// Security headers
app.use(securityHeaders);

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later.' },
});
app.use('/api/', limiter);

// Stricter limiter for auth endpoints
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts, please try again later.' },
});

app.use(
  cors({
    origin: (origin, callback) => {
      const allowedOrigins = (process.env.FRONTEND_URL || 'http://localhost:5173')
        .split(',')
        .map((o) => o.trim());
      if (!origin || allowedOrigins.includes(origin)) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '5mb' }));
app.use(express.urlencoded({ extended: true }));

// Session configuration
app.use(
  session({
    secret: process.env.SESSION_SECRET || 'bhramanai-dev-session-secret',
    resave: false,
    saveUninitialized: false,
    ...(isTest
      ? {}
      : {
          store: MongoStore.create({
            mongoUrl: process.env.MONGODB_URI || 'mongodb://localhost:27017/bhramanai',
          }),
        }),
    cookie: {
      maxAge: 1000 * 60 * 60 * 24 * 7, // 7 days
      httpOnly: true,
      secure: isProd,
      sameSite: isProd ? 'none' : 'lax',
    },
  })
);

app.use(passport.initialize());
app.use(passport.session());

// Routes
app.use('/api/auth', authLimiter, authRoutes);
app.use('/api/v1/trips', tripRoutes);
app.use('/api/v1/itineraries', itineraryRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/chat', chatRoutes);
app.use('/api/v1/recommendations', recommendationRoutes);
app.use('/api/v1/bookings', bookingRoutes);
app.use('/api/v1/agents', agentRoutes);

// Health check
app.get('/health', (_req, res) => {
  res.json({
    status: 'OK',
    message: 'BhramanAI server running',
    timestamp: new Date().toISOString(),
    version: '1.0.0',
  });
});

// Global error handler
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[Error]', err.message);
  if (err.message === 'Not allowed by CORS') {
    res.status(403).json({ error: 'CORS policy violation' });
    return;
  }
  res.status(err.status || 500).json({ error: err.message || 'Internal server error' });
});

export default app;
