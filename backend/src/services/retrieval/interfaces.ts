import type {
  IndexedChunk,
  RetrievalQuery,
  RetrievalResponse,
  ScoredChunkCandidate,
} from '../../types/retrieval.js';

export interface KeywordSearchProvider {
  readonly name: string;
  search(
    query: string,
    candidates: ReadonlyArray<IndexedChunk>,
    topK: number,
  ): Promise<ScoredChunkCandidate[]>;
}

/**
 * Pluggable semantic search contract.
 * Stage 03 uses a local mock lexical/synonym scorer; Stage 05/08 will replace
 * this with Gemini embeddings + Supabase pgvector similarity search.
 */
export interface SemanticSearchProvider {
  readonly name: string;
  readonly isMockSemanticSearch: boolean;
  search(
    query: string,
    candidates: ReadonlyArray<IndexedChunk>,
    topK: number,
  ): Promise<ScoredChunkCandidate[]>;
}

/**
 * Exact identifier / metadata-driven lookup for Rule IDs, Subject Codes,
 * weekdays, and event names.
 */
export interface StructuredSearchProvider {
  readonly name: string;
  search(
    query: string,
    candidates: ReadonlyArray<IndexedChunk>,
    topK: number,
  ): Promise<ScoredChunkCandidate[]>;
}

export interface HybridRetriever {
  retrieve(request: RetrievalQuery): Promise<RetrievalResponse>;
}
