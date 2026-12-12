import { z } from 'zod';

export const weatherAgentSchema = z.object({
  destination: z.string().trim().min(2, 'Destination is required').max(200),
  start_date: z.string().optional(),
  days: z.coerce.number().int().min(1).max(14).optional().default(4),
});

export const mapsAgentSchema = z.object({
  source: z.string().trim().min(2, 'Source location is required').max(200),
  destination: z.string().trim().min(2, 'Destination is required').max(200),
});

export const eventsAgentSchema = z.object({
  destination: z.string().trim().min(2, 'Destination is required').max(200),
  start_date: z.string().optional(),
  end_date: z.string().optional(),
  category: z.enum(['all', 'concert', 'festival', 'sports', 'cultural']).optional().default('all'),
});

export const budgetEstimateSchema = z.object({
  source: z.string().trim().min(2).max(200).optional().default('Delhi'),
  destination: z.string().trim().min(2, 'Destination is required').max(200),
  distanceKm: z.coerce.number().min(1).max(25000).optional(),
  start_date: z.string().optional(),
  endDate: z.string().optional(),
  totalDays: z.coerce.number().int().min(1).max(30).optional().default(4),
  travelers: z.coerce.number().int().min(1).max(50).optional().default(2),
  travelStyle: z.string().optional().default('balanced'),
  budget: z.coerce.number().positive().max(100000000).optional(),
  baseCurrency: z.string().trim().max(10).optional().default('INR'),
});

export const compareDestinationsSchema = z.object({
  source: z.string().trim().min(2, 'Source city is required').max(200),
  destinations: z
    .array(z.string().trim().min(2).max(200))
    .min(2, 'Provide at least 2 destinations to compare')
    .max(3, 'You can compare up to 3 destinations at once'),
  start_date: z.string().refine((d) => !isNaN(Date.parse(d)), 'Invalid start date'),
  endDate: z.string().refine((d) => !isNaN(Date.parse(d)), 'Invalid end date'),
  travelers: z.coerce.number().int().min(1).max(50).optional().default(2),
  budget: z.coerce.number().positive('Budget must be positive').max(100000000),
  baseCurrency: z.string().trim().max(10).optional().default('INR'),
});
