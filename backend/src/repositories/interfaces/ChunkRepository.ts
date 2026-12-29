import type {
  ChunkFilter,
  CreateChunkInput,
  DocumentChunkRecord,
} from '../../types/repositories.js';

/**
 * Storage contract for processed document chunks.
 * Vector embeddings and hybrid RPC search are implemented in the Supabase
 * adapter (`SupabaseChunkRepository` / `SupabaseHybridRetriever`).
 */
export interface ChunkRepository {
  saveChunks(chunks: CreateChunkInput[]): Promise<DocumentChunkRecord[]>;
  getChunksByDocumentId(
    documentId: string,
    documentVersion?: string,
  ): Promise<DocumentChunkRecord[]>;
  listChunks(filter?: ChunkFilter): Promise<DocumentChunkRecord[]>;
  replaceChunksForDocument(
    documentId: string,
    documentVersion: string,
    newChunks: CreateChunkInput[],
  ): Promise<DocumentChunkRecord[]>;
  deleteChunksByDocumentId(documentId: string): Promise<number>;
}
