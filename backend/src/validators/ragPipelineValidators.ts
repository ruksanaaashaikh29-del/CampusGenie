import { z } from 'zod';

export const ragCorpusTargetSchema = z.enum(['campus', 'private']);

export const ragChunkStrategySchema = z.enum([
  'fixed',
  'recursive',
  'semantic',
  'document_aware',
]);

export const ragDesignBodySchema = z
  .object({
    corpus: ragCorpusTargetSchema.default('campus'),
    strategy: ragChunkStrategySchema.optional(),
    chunkSize: z.number().int().min(128).max(2048).optional(),
    overlapTokens: z.number().int().min(0).max(512).optional(),
    embeddingModel: z
      .enum(['gemini-embedding-2', 'text-embedding-3-small'])
      .optional(),
    embeddingDimensions: z.union([z.literal(768), z.literal(1536)]).optional(),
  })
  .strict();

export const ragChunkBodySchema = z
  .object({
    corpus: ragCorpusTargetSchema.default('campus'),
    strategy: ragChunkStrategySchema.default('document_aware'),
    chunkSize: z.number().int().min(128).max(2048).default(512),
    overlapTokens: z.number().int().min(0).max(512).optional(),
    embeddingModel: z
      .enum(['gemini-embedding-2', 'text-embedding-3-small'])
      .optional(),
    embeddingDimensions: z.union([z.literal(768), z.literal(1536)]).optional(),
  })
  .strict();

const customEvalQuerySchema = z
  .object({
    query: z.string().trim().min(3).max(400),
    expectedDocumentIds: z
      .array(z.string().trim().min(1).max(64))
      .min(1)
      .max(8),
    expectedKeywords: z
      .array(z.string().trim().min(1).max(80))
      .max(10)
      .optional(),
    forbiddenDocumentIds: z
      .array(z.string().trim().min(1).max(64))
      .max(8)
      .optional(),
  })
  .strict();

export const ragEvaluateBodySchema = z
  .object({
    corpus: ragCorpusTargetSchema.default('campus'),
    topK: z.number().int().min(1).max(10).default(5),
    compareWithBaseline: z.boolean().default(true),
    baselineTopK: z.number().int().min(1).max(10).default(3),
    strategy: ragChunkStrategySchema.optional(),
    chunkSize: z.number().int().min(128).max(2048).optional(),
    customQueries: z.array(customEvalQuerySchema).max(25).optional(),
  })
  .strict();

export type RagDesignBody = z.infer<typeof ragDesignBodySchema>;
export type RagChunkBody = z.infer<typeof ragChunkBodySchema>;
export type RagEvaluateBody = z.infer<typeof ragEvaluateBodySchema>;
