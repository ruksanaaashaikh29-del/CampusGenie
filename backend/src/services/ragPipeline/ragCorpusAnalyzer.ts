import fs from 'node:fs/promises';
import {
  DEFAULT_KB_SOURCE_DIR,
  KNOWLEDGE_BASE_SOURCE_REGISTRY,
  resolveSafeSourcePath,
} from '../knowledgeBase/sourceRegistry.js';
import { estimateTokenCount } from '../knowledgeBase/tokenWindowChunker.js';
import type {
  RagCorpusDocumentInput,
  RagCorpusStats,
  RagCorpusTarget,
  RagCostAndStorageEstimate,
  RagDesignRecommendation,
  RagEmbeddingModelComparison,
} from './ragPipelineTypes.js';

export interface EmbeddingPricingProfile {
  model: string;
  dimensions: number;
  pricingPerMillionTokensUsd: number;
  notes: string;
}

/**
 * Illustrative per-million-token pricing table for RAG cost estimation.
 * Marked explicitly as estimated planning figures (not live billing quotes).
 */
export const EMBEDDING_PRICING_PROFILES: ReadonlyArray<EmbeddingPricingProfile> =
  [
    {
      model: 'gemini-embedding-2',
      dimensions: 768,
      pricingPerMillionTokensUsd: 0.15,
      notes:
        'Active CampusGenie default (MRL 768d); strong multilingual EN/KN/HI recall.',
    },
    {
      model: 'gemini-embedding-2',
      dimensions: 1536,
      pricingPerMillionTokensUsd: 0.15,
      notes:
        'Higher resolution MRL output; doubles vector storage for marginal gain on small corpora.',
    },
    {
      model: 'text-embedding-3-small',
      dimensions: 1536,
      pricingPerMillionTokensUsd: 0.02,
      notes:
        'Lower-cost alternative; requires re-indexing and separate vendor API key.',
    },
  ];

const METADATA_BYTES_PER_CHUNK = 512;

export function formatStorageBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

/**
 * Loads the 8 authoritative Northstar Institute of Technology demo documents
 * from backend/knowledge-base/source/, strictly excluding evaluation-only files.
 */
export async function loadCampusCorpusDocuments(
  baseDir: string = DEFAULT_KB_SOURCE_DIR,
): Promise<{
  documents: RagCorpusDocumentInput[];
  excludedEvalDocCount: number;
}> {
  const documents: RagCorpusDocumentInput[] = [];
  let excludedEvalDocCount = 0;

  for (const entry of KNOWLEDGE_BASE_SOURCE_REGISTRY) {
    if (!entry.indexForRetrieval) {
      excludedEvalDocCount += 1;
      continue;
    }
    const safePath = resolveSafeSourcePath(baseDir, entry.filename);
    const rawText = await fs.readFile(safePath, 'utf8');
    documents.push({
      documentId: entry.documentId,
      name: entry.filename,
      title: entry.title,
      sourcePath: entry.filename,
      format: 'txt',
      text: rawText,
      department: entry.department,
      category: entry.category,
      hasPageNumbers: false,
      ingestedAt: entry.lastUpdated,
      chunkingHint: entry.chunkingStrategy,
    });
  }

  return { documents, excludedEvalDocCount };
}

export function analyzeCorpusStats(
  corpus: RagCorpusTarget,
  documents: ReadonlyArray<RagCorpusDocumentInput>,
  excludedEvalDocCount = 0,
): RagCorpusStats {
  const formatBreakdown: Record<string, number> = {};
  let totalCharacters = 0;
  let totalTokens = 0;
  let minTokens = documents.length > 0 ? Number.POSITIVE_INFINITY : 0;
  let maxTokens = 0;

  let documentsWithHeadings = 0;
  let documentsWithLists = 0;
  let documentsWithTables = 0;
  let documentsWithRuleIds = 0;
  let documentsWithPageMarkers = 0;

  for (const doc of documents) {
    formatBreakdown[doc.format] = (formatBreakdown[doc.format] ?? 0) + 1;
    const charLen = doc.text.length;
    const tok = estimateTokenCount(doc.text);
    totalCharacters += charLen;
    totalTokens += tok;
    if (tok < minTokens) minTokens = tok;
    if (tok > maxTokens) maxTokens = tok;

    if (/^(?:#{1,6}\s+|SECTION\s+\d+|RULE\s+\d+|UNIT\s+\d+)/im.test(doc.text)) {
      documentsWithHeadings += 1;
    }
    if (/^\s*(?:[-*]|\d+\.)\s+/m.test(doc.text)) {
      documentsWithLists += 1;
    }
    if (/\|.+\|/.test(doc.text) || doc.format === 'csv') {
      documentsWithTables += 1;
    }
    if (/\b[A-Z]{2,6}-[A-Z]{2,6}-\d{3}\b/.test(doc.text)) {
      documentsWithRuleIds += 1;
    }
    if (
      doc.hasPageNumbers ||
      /\bpage\s+\d+\b|\f|\[page\s+\d+\]/i.test(doc.text)
    ) {
      documentsWithPageMarkers += 1;
    }
  }

  return {
    corpus,
    corpusLabel:
      corpus === 'campus'
        ? 'Northstar Campus Demo KB (8 authoritative docs)'
        : 'Private Session Knowledge Base',
    documentCount: documents.length,
    excludedEvalDocCount,
    totalCharacters,
    totalTokens,
    avgTokensPerDocument:
      documents.length > 0 ? Math.round(totalTokens / documents.length) : 0,
    minTokensPerDocument:
      documents.length > 0 && Number.isFinite(minTokens) ? minTokens : 0,
    maxTokensPerDocument: maxTokens,
    formatBreakdown,
    structureSignals: {
      documentsWithHeadings,
      documentsWithLists,
      documentsWithTables,
      documentsWithRuleIds,
      documentsWithPageMarkers,
    },
  };
}

export function estimateCostAndStorage(params: {
  totalTokens: number;
  chunkCount: number;
  embeddingModel?: string;
  dimensions?: number;
}): RagCostAndStorageEstimate {
  const model = params.embeddingModel ?? 'gemini-embedding-2';
  const matchedProfile =
    EMBEDDING_PRICING_PROFILES.find(
      (p) =>
        p.model === model &&
        (params.dimensions === undefined || p.dimensions === params.dimensions),
    ) ??
    EMBEDDING_PRICING_PROFILES.find((p) => p.model === model) ??
    EMBEDDING_PRICING_PROFILES[0];

  const dimensions = params.dimensions ?? matchedProfile.dimensions;
  const pricingPerMillionTokensUsd = matchedProfile.pricingPerMillionTokensUsd;
  const estimatedEmbeddingCostUsd = Number(
    ((params.totalTokens / 1_000_000) * pricingPerMillionTokensUsd).toFixed(6),
  );
  // float32 = 4 bytes per dimension
  const vectorStorageBytes = params.chunkCount * dimensions * 4;
  const metadataOverheadBytes = params.chunkCount * METADATA_BYTES_PER_CHUNK;
  const totalStorageBytes = vectorStorageBytes + metadataOverheadBytes;

  return {
    embeddingModel: model,
    dimensions,
    pricingPerMillionTokensUsd,
    pricingNote:
      'Estimated planning figures (float32 vectors + 512 B metadata/chunk; illustrative per-1M token rate).',
    estimatedEmbeddingCostUsd,
    vectorStorageBytes,
    metadataOverheadBytes,
    totalStorageBytes,
    formattedTotalStorage: formatStorageBytes(totalStorageBytes),
    chunkCountUsed: params.chunkCount,
  };
}

export function buildDesignRecommendation(
  stats: RagCorpusStats,
  options: {
    estimatedChunkCount?: number;
    embeddingModel?: string;
    embeddingDimensions?: number;
  } = {},
): RagDesignRecommendation {
  const headingRatio =
    stats.documentCount > 0
      ? stats.structureSignals.documentsWithHeadings / stats.documentCount
      : 0;
  const hasRichStructure =
    headingRatio >= 0.5 ||
    stats.structureSignals.documentsWithRuleIds > 0 ||
    stats.structureSignals.documentsWithTables > 0;

  let recommendedStrategy: RagDesignRecommendation['recommendedStrategy'] =
    'recursive';
  let recommendedChunkSize = 512;
  let recommendedOverlap = 75;
  let chunkingRationale =
    'balanced recursive paragraph/sentence splitting preserves context across varied prose.';

  if (hasRichStructure) {
    recommendedStrategy = 'document_aware';
    recommendedChunkSize = stats.corpus === 'campus' ? 512 : 700;
    recommendedOverlap = stats.corpus === 'campus' ? 64 : 100;
    chunkingRationale =
      'structured headings, rule IDs, syllabi, and tabular blocks benefit from boundary-preserving document-aware splitting rather than arbitrary token cuts.';
  } else if (stats.avgTokensPerDocument > 1800) {
    recommendedStrategy = 'semantic';
    recommendedChunkSize = 640;
    recommendedOverlap = 96;
    chunkingRationale =
      'longer unstructured documents benefit from lexical/semantic topic-shift boundaries to keep retrieved passages focused.';
  }

  const estimatedChunkCount =
    options.estimatedChunkCount ??
    Math.max(
      stats.documentCount,
      Math.ceil(
        stats.totalTokens /
          Math.max(128, recommendedChunkSize - recommendedOverlap),
      ),
    );

  const selectedModel = options.embeddingModel ?? 'gemini-embedding-2';
  const selectedDimensions = options.embeddingDimensions ?? 768;

  const costAndStorage = estimateCostAndStorage({
    totalTokens: stats.totalTokens,
    chunkCount: estimatedChunkCount,
    embeddingModel: selectedModel,
    dimensions: selectedDimensions,
  });

  const modelComparison: RagEmbeddingModelComparison[] =
    EMBEDDING_PRICING_PROFILES.map((profile) => {
      const est = estimateCostAndStorage({
        totalTokens: stats.totalTokens,
        chunkCount: estimatedChunkCount,
        embeddingModel: profile.model,
        dimensions: profile.dimensions,
      });
      return {
        model: profile.model,
        dimensions: profile.dimensions,
        pricingPerMillionTokensUsd: profile.pricingPerMillionTokensUsd,
        estimatedCostUsd: est.estimatedEmbeddingCostUsd,
        estimatedStorageBytes: est.totalStorageBytes,
        recommended:
          profile.model === selectedModel &&
          profile.dimensions === selectedDimensions,
        notes: profile.notes,
      };
    });

  const recommendedTopK = stats.documentCount <= 12 ? 5 : 6;

  return {
    recommendedStrategy,
    chunkingRationale,
    recommendedChunkSize,
    recommendedOverlap,
    embeddingModel: costAndStorage.embeddingModel,
    embeddingDimensions: costAndStorage.dimensions,
    embeddingPricingPerMillionUsd: costAndStorage.pricingPerMillionTokensUsd,
    recommendedTopK,
    rerankerRecommendation:
      'Hybrid RRF fusion (vector + BM25/FTS, k=60); add cross-encoder reranking if corpus exceeds 500 chunks.',
    retrievalRationale:
      'CampusGenie combines exact rule/code/date matching (keyword/BM25) with multilingual semantic retrieval via Reciprocal Rank Fusion.',
    modelComparison,
    costAndStorage,
  };
}
