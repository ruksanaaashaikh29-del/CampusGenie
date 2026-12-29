import type { ChunkRepository } from '../../repositories/interfaces/ChunkRepository.js';
import type { DocumentRepository } from '../../repositories/interfaces/DocumentRepository.js';
import type { ChunkMetadata } from '../../types/knowledgeBase.js';
import type { ConfidentialityLevel } from '../../types/repositories.js';
import type {
  IndexedChunk,
  RetrievalFilter,
  RetrievalQuery,
  RetrievalResponse,
  RetrievalResultItem,
} from '../../types/retrieval.js';
import { EVALUATION_ONLY_DOCUMENT_IDS } from '../knowledgeBase/sourceRegistry.js';
import type {
  HybridRetriever,
  KeywordSearchProvider,
  SemanticSearchProvider,
  StructuredSearchProvider,
} from './interfaces.js';
import { MockKeywordSearchProvider } from './keywordSearch.js';
import { MockSemanticSearchProvider } from './mockSemanticSearch.js';
import {
  DEFAULT_RRF_CONFIG,
  fuseWithRrf,
  type RrfFusionConfig,
} from './rrfFusion.js';
import { MockStructuredSearchProvider } from './structuredSearch.js';
import { normalizeQueryText } from './tokenizer.js';

export const DEFAULT_ALLOWED_ACCESS_LEVELS: ReadonlyArray<ConfidentialityLevel> =
  ['public', 'internal'];

export interface HybridRetrievalServiceOptions {
  documentRepository: DocumentRepository;
  chunkRepository: ChunkRepository;
  chunkMetadata: Map<string, ChunkMetadata>;
  keywordProvider?: KeywordSearchProvider;
  semanticProvider?: SemanticSearchProvider;
  structuredProvider?: StructuredSearchProvider;
  rrfConfig?: RrfFusionConfig;
  defaultTopK?: number;
  maxTopK?: number;
}

/**
 * Mock-backed Hybrid RAG retrieval service for Stage 03.
 *
 * Security and correctness guarantees:
 * - Only active, non-evaluation documents are eligible for retrieval.
 * - Defaults allowedAccessLevels to ['public', 'internal'] so confidential
 *   and restricted_personal_data chunks are excluded unless explicitly permitted.
 * - Enforces department, category, and documentId metadata filters prior to scoring.
 * - Clearly tags responses with isMockRetrieval: true so mock scores are never
 *   confused with production Supabase pgvector / Full-Text Search results.
 */
export class HybridRetrievalService implements HybridRetriever {
  private readonly documentRepository: DocumentRepository;
  private readonly chunkRepository: ChunkRepository;
  private readonly chunkMetadata: Map<string, ChunkMetadata>;
  private readonly keywordProvider: KeywordSearchProvider;
  private readonly semanticProvider: SemanticSearchProvider;
  private readonly structuredProvider: StructuredSearchProvider;
  private readonly rrfConfig: RrfFusionConfig;
  private readonly defaultTopK: number;
  private readonly maxTopK: number;

  constructor(options: HybridRetrievalServiceOptions) {
    this.documentRepository = options.documentRepository;
    this.chunkRepository = options.chunkRepository;
    this.chunkMetadata = options.chunkMetadata;
    this.keywordProvider =
      options.keywordProvider ?? new MockKeywordSearchProvider();
    this.semanticProvider =
      options.semanticProvider ?? new MockSemanticSearchProvider();
    this.structuredProvider =
      options.structuredProvider ?? new MockStructuredSearchProvider();
    this.rrfConfig = options.rrfConfig ?? DEFAULT_RRF_CONFIG;
    this.defaultTopK = options.defaultTopK ?? 5;
    this.maxTopK = options.maxTopK ?? 20;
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
        retrievalMode: 'hybrid_mock',
        isMockRetrieval: true,
        totalCandidatesEvaluated: 0,
        excludedByAccessOrStatus: 0,
        results: [],
        appliedFilter,
      };
    }

    const allowedAccess = new Set<ConfidentialityLevel>(
      appliedFilter.allowedAccessLevels,
    );

    const [allDocs, allChunks] = await Promise.all([
      this.documentRepository.listDocuments(),
      this.chunkRepository.listChunks(),
    ]);

    const activeDocs = new Map<string, (typeof allDocs)[number]>();
    for (const doc of allDocs) {
      if (doc.status !== 'active') {
        continue;
      }
      if (
        doc.authorityLevel === 'evaluation_reference' ||
        EVALUATION_ONLY_DOCUMENT_IDS.has(doc.documentId)
      ) {
        continue;
      }
      if (appliedFilter.includeMockData === false && doc.isMockDemoData) {
        continue;
      }
      if (!allowedAccess.has(doc.confidentialityLevel)) {
        continue;
      }
      activeDocs.set(doc.documentId, doc);
    }

    const eligible: IndexedChunk[] = [];
    let excludedByAccessOrStatus = 0;

    for (const chunk of allChunks) {
      const parentDoc = activeDocs.get(chunk.documentId);
      if (
        !parentDoc ||
        parentDoc.version !== chunk.documentVersion ||
        !allowedAccess.has(chunk.accessLevel)
      ) {
        excludedByAccessOrStatus += 1;
        continue;
      }
      if (
        appliedFilter.documentId &&
        chunk.documentId !== appliedFilter.documentId
      ) {
        continue;
      }
      if (
        appliedFilter.department &&
        chunk.department.toLowerCase() !==
          appliedFilter.department.toLowerCase()
      ) {
        continue;
      }
      if (
        appliedFilter.category &&
        chunk.category.toLowerCase() !== appliedFilter.category.toLowerCase()
      ) {
        continue;
      }

      const fallbackMeta: ChunkMetadata = {
        chunkId: chunk.chunkId,
        documentId: chunk.documentId,
        documentTitle: parentDoc.title,
        documentVersion: chunk.documentVersion,
        sectionTitle: chunk.sectionTitle,
        citationLabel: `[${chunk.documentId}, ${chunk.sectionTitle}]`,
        strategy: 'handbook',
        subjectCodes: [],
        dates: [],
        hasPendingConfirmation: false,
        pendingItems: [],
        keywords: [],
        department: chunk.department,
        category: chunk.category,
        accessLevel: chunk.accessLevel,
        authorityLevel: parentDoc.authorityLevel,
        isMockDemoData: chunk.isMockDemoData,
      };
      const metadata = this.chunkMetadata.get(chunk.chunkId) ?? fallbackMeta;

      if (
        appliedFilter.excludePendingConfirmation &&
        metadata.hasPendingConfirmation
      ) {
        continue;
      }

      eligible.push({
        chunkId: chunk.chunkId,
        documentId: chunk.documentId,
        documentVersion: chunk.documentVersion,
        chunkIndex: chunk.chunkIndex,
        content: chunk.content,
        sectionTitle: chunk.sectionTitle,
        department: chunk.department,
        category: chunk.category,
        accessLevel: chunk.accessLevel,
        contentHash: chunk.contentHash,
        isMockDemoData: chunk.isMockDemoData,
        metadata,
      });
    }

    const perStrategyTopK = Math.max(topK * 3, 10);
    const [keywordHits, semanticHits, structuredHits] = await Promise.all([
      this.keywordProvider.search(normalizedQuery, eligible, perStrategyTopK),
      this.semanticProvider.search(normalizedQuery, eligible, perStrategyTopK),
      this.structuredProvider.search(
        normalizedQuery,
        eligible,
        perStrategyTopK,
      ),
    ]);

    const fused = fuseWithRrf(
      [keywordHits, semanticHits, structuredHits],
      this.rrfConfig,
    );

    const results: RetrievalResultItem[] = fused.slice(0, topK).map((entry) => {
      const meta = entry.chunk.metadata;
      return {
        chunkId: entry.chunk.chunkId,
        documentId: entry.chunk.documentId,
        documentTitle: meta.documentTitle,
        documentVersion: entry.chunk.documentVersion,
        sectionTitle: entry.chunk.sectionTitle,
        content: entry.chunk.content,
        department: entry.chunk.department,
        category: entry.chunk.category,
        accessLevel: entry.chunk.accessLevel,
        score: entry.score,
        normalizedScore: entry.normalizedScore,
        rank: entry.rank,
        strategyScores: entry.strategyScores,
        matchedTerms: entry.matchedTerms,
        sourceReference: {
          documentId: entry.chunk.documentId,
          documentTitle: meta.documentTitle,
          documentVersion: entry.chunk.documentVersion,
          chunkId: entry.chunk.chunkId,
          sectionTitle: entry.chunk.sectionTitle,
        },
        citationLabel: meta.citationLabel,
        hasPendingConfirmation: meta.hasPendingConfirmation,
        pendingItems: meta.pendingItems,
        isMockDemoData: entry.chunk.isMockDemoData,
      };
    });

    return {
      query: request.query,
      normalizedQuery,
      retrievalMode: 'hybrid_mock',
      isMockRetrieval: true,
      totalCandidatesEvaluated: eligible.length,
      excludedByAccessOrStatus,
      results,
      appliedFilter,
    };
  }
}
