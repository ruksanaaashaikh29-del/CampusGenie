import { z } from 'zod';

const MAX_CONTENT_STRING_CHARS = 3 * 1024 * 1024; // Accommodates 2 MB base64 payloads

export const kbDocumentIdParamSchema = z
  .object({
    documentId: z
      .string()
      .trim()
      .regex(/^KB-[A-Z0-9]{4,16}$/i, 'Invalid knowledge base document ID'),
  })
  .strict();

export const ingestKbDocumentBodySchema = z
  .object({
    filename: z
      .string()
      .trim()
      .min(1, 'Filename is required')
      .max(160, 'Filename is too long'),
    title: z.string().trim().min(1).max(160).optional(),
    sourcePath: z.string().trim().min(1).max(200).optional(),
    content: z.string().max(MAX_CONTENT_STRING_CHARS).optional(),
    contentBase64: z.string().max(MAX_CONTENT_STRING_CHARS).optional(),
  })
  .strict()
  .refine(
    (data) =>
      (typeof data.content === 'string' && data.content.length > 0) ||
      (typeof data.contentBase64 === 'string' && data.contentBase64.length > 0),
    {
      message: 'Provide either text content or base64-encoded file content.',
      path: ['content'],
    },
  );

export type KbDocumentIdParams = z.infer<typeof kbDocumentIdParamSchema>;
export type IngestKbDocumentBody = z.infer<typeof ingestKbDocumentBodySchema>;
