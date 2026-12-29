import { z } from 'zod';

export const chatRequestBodySchema = z
  .object({
    message: z
      .string()
      .trim()
      .min(1, 'Message cannot be empty')
      .max(4000, 'Message cannot exceed 4000 characters'),
    conversationId: z
      .string()
      .trim()
      .uuid('conversationId must be a valid UUID')
      .optional(),
    departmentFilter: z.enum(['BCA', 'BBA', 'CS', 'General']).optional(),
    categoryFilter: z.string().trim().min(1).max(60).optional(),
    topK: z.number().int().min(1).max(10).optional(),
    language: z.enum(['en', 'kn', 'hi']).optional(),
  })
  .strict();

export const conversationIdParamSchema = z
  .object({
    conversationId: z
      .string()
      .trim()
      .uuid('conversationId must be a valid UUID'),
  })
  .strict();

export type ChatRequestBody = z.infer<typeof chatRequestBodySchema>;
export type ConversationIdParams = z.infer<typeof conversationIdParamSchema>;
