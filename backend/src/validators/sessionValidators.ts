import { z } from 'zod';

/**
 * Validates one-time controlled demo identity input.
 * Strict mode rejects unexpected fields (e.g., client-supplied userId or sessionToken).
 */
export const createDemoSessionBodySchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .min(2, 'Display name must be at least 2 characters')
      .max(60, 'Display name must be at most 60 characters')
      .regex(
        /^[a-zA-Z0-9 .'-]+$/,
        'Display name may only contain letters, numbers, spaces, periods, apostrophes, and hyphens',
      ),
    department: z.enum(['BCA', 'BBA', 'CS', 'General']),
    role: z.enum(['student', 'guest']).default('student'),
  })
  .strict();

export type CreateDemoSessionBody = z.infer<typeof createDemoSessionBodySchema>;
