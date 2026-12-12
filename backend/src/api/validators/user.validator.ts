import { z } from 'zod';

export const updateProfileSchema = z.object({
  body: z
    .object({
      name: z.string().trim().min(1, 'Name cannot be empty').max(100, 'Name must be under 100 characters').optional(),
      phone: z.string().trim().max(30, 'Phone must be under 30 characters').optional(),
      location: z.string().trim().max(120, 'Location must be under 120 characters').optional(),
      bio: z.string().trim().max(1000, 'Bio must be under 1000 characters').optional(),
      travelStyle: z.string().trim().max(100, 'Travel style must be under 100 characters').optional(),
      languages: z
        .array(z.string().trim().min(1).max(50))
        .max(20, 'At most 20 languages allowed')
        .optional(),
      avatar: z
        .string()
        .trim()
        .max(2_000_000, 'Avatar payload too large')
        .refine(
          (val) =>
            val === '' ||
            val.startsWith('http://') ||
            val.startsWith('https://') ||
            val.startsWith('data:image/'),
          'Avatar must be a valid image URL or base64 data URI'
        )
        .optional(),
    })
    .refine((data) => Object.keys(data).length > 0, {
      message: 'At least one profile field must be provided',
    }),
});
