import { z } from 'zod';

export const planTripSchema = z
  .object({
    destination: z.string().trim().min(2, 'Destination must be at least 2 characters').max(200),
    source: z.string().trim().max(200).optional().default(''),
    start_date: z.string().refine((d) => !isNaN(Date.parse(d)), 'Invalid start date'),
    endDate: z.string().refine((d) => !isNaN(Date.parse(d)), 'Invalid end date'),
    budget: z.coerce.number().positive('Budget must be positive').max(100000000),
    travelers: z.coerce.number().int().min(1).max(50),
    travelStyle: z.string().trim().optional().default('balanced'),
    baseCurrency: z.string().trim().max(10).optional().default('INR'),
  })
  .refine((data) => new Date(data.endDate) >= new Date(data.start_date), {
    message: 'End date must be on or after start date',
    path: ['endDate'],
  });

export const updateTripSchema = z.object({
  destination: z.string().trim().min(2).max(200).optional(),
  source: z.string().trim().max(200).optional(),
  start_date: z.string().refine((d) => !isNaN(Date.parse(d)), 'Invalid start date').optional(),
  endDate: z.string().refine((d) => !isNaN(Date.parse(d)), 'Invalid end date').optional(),
  budget: z.coerce.number().positive().max(100000000).optional(),
  baseCurrency: z.string().trim().max(10).optional(),
  travelers: z.coerce.number().int().min(1).max(50).optional(),
  travelStyle: z.string().trim().optional(),
  status: z.enum(['planning', 'booked', 'completed', 'failed']).optional(),
  notes: z.string().max(5000).optional(),
});
