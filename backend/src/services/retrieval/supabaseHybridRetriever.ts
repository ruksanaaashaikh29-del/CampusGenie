import type { SupabaseRestClient } from '../../repositories/supabase/supabaseRestClient.js';
import type { ConfidentialityLevel } from '../../types/repositories.js';
import type {
  RetrievalFilter,
  RetrievalQuery,
  RetrievalResponse,
  RetrievalResultItem,
} from '../../types/retrieval.js';
import type { EmbeddingProvider } from '../ai/geminiEmbeddingProvider.js';
import { DEFAULT_ALLOWED_ACCESS_LEVELS } from './hybridRetrievalService.js';
import type { HybridRetriever } from './interfaces.js';
import { normalizeQueryText } from './tokenizer.js';

interface HybridRpcRow {
  chunk_id: string;
  document_id: string;
  document_title: string;
  document_version: string;
  section_title: string;
  content: string;
  page_number: number | null;
  department: string;
  category: string;
  access_level: ConfidentialityLevel;
  citation_label: string;
  has_pending_confirmation: boolean;
  pending_items: string[] | null;
  is_mock_demo_data: boolean;
  keyword_score: number | null;
  semantic_score: number | null;
  rrf_score: number;
}

export interface SupabaseHybridRetrieverOptions {
  client: SupabaseRestClient;
  embeddingProvider: EmbeddingProvider;
  defaultTopK?: number;
  maxTopK?: number;
  fullTextWeight?: number;
  semanticWeight?: number;
  rrfK?: number;
}

function serializeVector(values: number[]): string {
  return `[${values.map((v) => Number(v)).join(',')}]`;
}

/**
 * Production Supabase PostgreSQL + pgvector hybrid retriever.
 * Embeds the normalized query via Gemini (`gemini-embedding-2`) and invokes the
 * parameterized `match_document_chunks_hybrid` SQL RPC (pgvector cosine + FTS + RRF).
 */
export class SupabaseHybridRetriever implements HybridRetriever {
  private readonly client: SupabaseRestClient;
  private readonly embeddingProvider: EmbeddingProvider;
  private readonly defaultTopK: number;
  private readonly maxTopK: number;
  private readonly fullTextWeight: number;
  private readonly semanticWeight: number;
  private readonly rrfK: number;

  constructor(options: SupabaseHybridRetrieverOptions) {
    this.client = options.client;
    this.embeddingProvider = options.embeddingProvider;
    this.defaultTopK = options.defaultTopK ?? 5;
    this.maxTopK = options.maxTopK ?? 20;
    this.fullTextWeight = options.fullTextWeight ?? 1.0;
    this.semanticWeight = options.semanticWeight ?? 1.0;
    this.rrfK = options.rrfK ?? 60;
  }

  public async retrieve(request: RetrievalQuery): Promise<RetrievalResponse> {
    const normalizedQuery = normalizeQueryText(request.query);
    const topK = Math.min(
      Math.max(1, Math.trunc(request.topK ?? this.defaultTopK)),
      this.maxTopK,
    );
    const appliedFilter: RetrievalFilter = {
      ...request.filter,
      allowedAccessLevels:
        request.filter?.allowedAccessLevels ??
        Array.from(DEFAULT_ALLOWED_ACCESS_LEVELS),
      includeMockData: request.filter?.includeMockData ?? true,
    };

    if (!normalizedQuery) {
      return {
        query: request.query,
        normalizedQuery,
        retrievalMode: 'supabase_hybrid',
        isMockRetrieval: false,
        totalCandidatesEvaluated: 0,
        excludedByAccessOrStatus: 0,
        results: [],
        appliedFilter,
      };
    }

    const queryVector =
      await this.embeddingProvider.embedQuery(normalizedQuery);
    const rows = await this.client.rpc<HybridRpcRow[]>(
      'match_document_chunks_hybrid',
      {
        query_text: normalizedQuery,
        query_embedding: serializeVector(queryVector),
        match_count: topK,
        allowed_access_levels: appliedFilter.allowedAccessLevels,
        filter_department: appliedFilter.department ?? null,
        filter_category: appliedFilter.category ?? null,
        filter_document_id: appliedFilter.documentId ?? null,
        include_mock_data: appliedFilter.includeMockData,
        exclude_pending_confirmation:
          appliedFilter.excludePendingConfirmation ?? false,
        full_text_weight: this.fullTextWeight,
        semantic_weight: this.semanticWeight,
        rrf_k: this.rrfK,
      },
    );

    const safeRows = Array.isArray(rows) ? rows : [];
    const maxScore = safeRows.reduce(
      (max, row) => Math.max(max, Number(row.rrf_score) || 0),
      0,
    );

    const results: RetrievalResultItem[] = safeRows.map((row, index) => {
      const score = Number(row.rrf_score) || 0;
      return {
        chunkId: row.chunk_id,
        documentId: row.document_id,
        documentTitle: row.document_title,
        documentVersion: row.document_version,
        sectionTitle: row.section_title,
        content: row.content,
        department: row.department,
        category: row.category,
        accessLevel: row.access_level,
        score,
        normalizedScore: maxScore > 0 ? score / maxScore : 0,
        rank: index + 1,
        strategyScores: {
          ...(row.keyword_score !== null
            ? { keyword: Number(row.keyword_score) }
            : {}),
          ...(row.semantic_score !== null
            ? { semantic: Number(row.semantic_score) }
            : {}),
        },
        matchedTerms: [],
        sourceReference: {
          documentId: row.document_id,
          documentTitle: row.document_title,
          documentVersion: row.document_version,
          chunkId: row.chunk_id,
          sectionTitle: row.section_title,
          ...(row.page_number !== null ? { pageNumber: row.page_number } : {}),
        },
        citationLabel: row.citation_label,
        hasPendingConfirmation: Boolean(row.has_pending_confirmation),
        pendingItems: Array.isArray(row.pending_items) ? row.pending_items : [],
        isMockDemoData: Boolean(row.is_mock_demo_data),
      };
    });

    return {
      query: request.query,
      normalizedQuery,
      retrievalMode: 'supabase_hybrid',
      isMockRetrieval: false,
      totalCandidatesEvaluated: results.length,
      excludedByAccessOrStatus: 0,
      results,
      appliedFilter,
    };
  }
}
