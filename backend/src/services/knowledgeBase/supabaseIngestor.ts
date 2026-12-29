import { MockChunkRepository } from '../../repositories/mock/MockChunkRepository.js';
import { MockDocumentRepository } from '../../repositories/mock/MockDocumentRepository.js';
import type {
  EnrichedChunkWriteInput,
  SupabaseChunkRepository,
} from '../../repositories/supabase/SupabaseChunkRepository.js';
import type { SupabaseDocumentRepository } from '../../repositories/supabase/SupabaseDocumentRepository.js';
import type {
  ChunkMetadata,
  IngestionReport,
} from '../../types/knowledgeBase.js';
import type { EmbeddingProvider } from '../ai/geminiEmbeddingProvider.js';
import { ingestKnowledgeBase } from './ingestionPipeline.js';

export interface SupabaseIngestionOptions {
  documentRepository: SupabaseDocumentRepository;
  chunkRepository: SupabaseChunkRepository;
  embeddingProvider: EmbeddingProvider;
  sourceDirectory?: string;
  batchSize?: number;
}

export interface SupabaseIngestionSummary {
  report: IngestionReport;
  embeddingsGenerated: number;
  chunksUpserted: number;
}

/**
 * Reuses the Stage 03 cleaner and structure-aware chunker locally, generates
 * Gemini embeddings in bounded batches, and upserts active knowledge-base
 * documents + chunks into Supabase PostgreSQL + pgvector.
 *
 * Evaluation-only files (`Multilingual-Test-Queries.txt`) remain strictly
 * excluded from chunk indexing and vector generation.
 */
export async function ingestKnowledgeBaseToSupabase(
  options: SupabaseIngestionOptions,
): Promise<SupabaseIngestionSummary> {
  const batchSize = Math.max(1, Math.min(options.batchSize ?? 16, 64));
  const stagingDocs = new MockDocumentRepository([]);
  const stagingChunks = new MockChunkRepository([]);
  const metadataMap = new Map<string, ChunkMetadata>();

  const staged = await ingestKnowledgeBase({
    sourceDirectory: options.sourceDirectory,
    documentRepository: stagingDocs,
    chunkRepository: stagingChunks,
    chunkMetadataStore: metadataMap,
  });

  const docs = await stagingDocs.listDocuments();
  for (const doc of docs) {
    await options.documentRepository.registerDocument({
      documentId: doc.documentId,
      title: doc.title,
      category: doc.category,
      department: doc.department,
      description: doc.description,
      sourceOwner: doc.sourceOwner,
      authorityLevel: doc.authorityLevel,
      confidentialityLevel: doc.confidentialityLevel,
      version: doc.version,
      status: doc.status,
      contentHash: doc.contentHash,
      effectiveFrom: doc.effectiveFrom,
      effectiveUntil: doc.effectiveUntil,
      isMockDemoData: doc.isMockDemoData,
    });
  }

  const allChunks = await stagingChunks.listChunks();
  const enrichedChunks: EnrichedChunkWriteInput[] = [];

  for (let start = 0; start < allChunks.length; start += batchSize) {
    const batch = allChunks.slice(start, start + batchSize);
    const texts = batch.map(
      (chunk) => `${chunk.sectionTitle}\n\n${chunk.content}`,
    );
    const vectors = await options.embeddingProvider.embedTexts(texts);

    for (let idx = 0; idx < batch.length; idx += 1) {
      const chunk = batch[idx];
      const meta = metadataMap.get(chunk.chunkId);
      enrichedChunks.push({
        chunkId: chunk.chunkId,
        documentId: chunk.documentId,
        documentVersion: chunk.documentVersion,
        chunkIndex: chunk.chunkIndex,
        content: chunk.content,
        sectionTitle: chunk.sectionTitle,
        pageNumber: chunk.pageNumber,
        department: chunk.department,
        category: chunk.category,
        accessLevel: chunk.accessLevel,
        contentHash: chunk.contentHash,
        isMockDemoData: chunk.isMockDemoData,
        embedding: vectors[idx],
        embeddingModel: options.embeddingProvider.modelId,
        hasPendingConfirmation: meta?.hasPendingConfirmation ?? false,
        pendingItems: meta?.pendingItems ?? [],
        citationLabel:
          meta?.citationLabel ?? `[${chunk.documentId}, ${chunk.sectionTitle}]`,
      });
    }
  }

  if (enrichedChunks.length > 0) {
    await options.chunkRepository.saveEnrichedChunks(enrichedChunks);
  }

  return {
    report: staged.report,
    embeddingsGenerated: enrichedChunks.length,
    chunksUpserted: enrichedChunks.length,
  };
}
