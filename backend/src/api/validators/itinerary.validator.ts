import { z } from 'zod';

export const activitySchema = z.object({
  time: z.string().trim().min(1, 'Time is required').max(50),
  title: z.string().trim().min(1, 'Title is required').max(200),
  description: z.string().trim().max(1000).optional().default(''),
  location: z.string().trim().max(300).optional().default(''),
  category: z
    .enum(['flight', 'hotel', 'food', 'attraction', 'transport', 'leisure', 'shopping', 'other'])
    .optional()
    .default('other'),
  estimatedCost: z.coerce.number().min(0).max(100000000).optional().default(0),
  completed: z.boolean().optional().default(false),
  notes: z.string().max(1000).optional().default(''),
});

export const patchActivitySchema = activitySchema.partial();
