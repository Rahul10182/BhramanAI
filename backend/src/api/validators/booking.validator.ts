import { z } from 'zod';

export const createBookingSchema = z.object({
  tripId: z.string().optional(),
  type: z.enum(['flight', 'hotel', 'activity', 'food', 'transport']),
  title: z.string().trim().min(1, 'Title is required').max(200),
  details: z.string().trim().max(500).optional().default(''),
  date: z.string().trim().max(100).optional().default(''),
  time: z.string().trim().max(100).optional().default(''),
  status: z.enum(['pending', 'confirmed', 'completed', 'cancelled']).optional().default('pending'),
  price: z.coerce.number().min(0).max(100000000).optional().default(0),
  currency: z.string().trim().max(10).optional().default('INR'),
  image: z.string().trim().max(1000).optional().default(''),
  notes: z.string().max(2000).optional().default(''),
  metadata: z.record(z.string(), z.any()).optional().default({}),
});

export const updateBookingSchema = z.object({
  status: z.enum(['pending', 'confirmed', 'completed', 'cancelled']).optional(),
  date: z.string().trim().max(100).optional(),
  time: z.string().trim().max(100).optional(),
  details: z.string().trim().max(500).optional(),
  price: z.coerce.number().min(0).max(100000000).optional(),
  notes: z.string().max(2000).optional(),
});
