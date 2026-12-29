import type {
  IndexedChunk,
  ScoredChunkCandidate,
} from '../../types/retrieval.js';

export interface RrfFusionConfig {
  /** Reciprocal rank smoothing constant (standard default: 60). */
  k: number;
  weights: {
    keyword: number;
    mock_semantic: number;
    semantic?: number;
    structured: number;
  };
}

export const DEFAULT_RRF_CONFIG: RrfFusionConfig = {
  k: 60,
  weights: {
    keyword: 1.0,
    mock_semantic: 0.75,
    semantic: 1.0,
    structured: 1.35,
  },
};

export interface FusedChunkCandidate {
  chunk: IndexedChunk;
  score: number;
  normalizedScore: number;
  rank: number;
  strategyScores: {
    keyword?: number;
    mockSemantic?: number;
    semantic?: number;
    structured?: number;
  };
  matchedTerms: string[];
}

/**
 * Combines ranked candidate lists from keyword, mock semantic, and structured
 * search using Reciprocal Rank Fusion (RRF).
 */
export function fuseWithRrf(
  candidateLists: ReadonlyArray<ReadonlyArray<ScoredChunkCandidate>>,
  config: RrfFusionConfig = DEFAULT_RRF_CONFIG,
): FusedChunkCandidate[] {
  const fused = new Map<
    string,
    {
      chunk: IndexedChunk;
      score: number;
      strategyScores: FusedChunkCandidate['strategyScores'];
      matchedTerms: Set<string>;
    }
  >();

  for (const list of candidateLists) {
    for (const candidate of list) {
      const weight = config.weights[candidate.strategy] ?? 1.0;
      const contribution = weight / (config.k + candidate.rank);
      const id = candidate.chunk.chunkId;

      let entry = fused.get(id);
      if (!entry) {
        entry = {
          chunk: candidate.chunk,
          score: 0,
          strategyScores: {},
          matchedTerms: new Set<string>(),
        };
        fused.set(id, entry);
      }

      entry.score += contribution;
      if (candidate.strategy === 'keyword') {
        entry.strategyScores.keyword = candidate.score;
      } else if (candidate.strategy === 'mock_semantic') {
        entry.strategyScores.mockSemantic = candidate.score;
      } else if (candidate.strategy === 'semantic') {
        entry.strategyScores.semantic = candidate.score;
      } else {
        entry.strategyScores.structured = candidate.score;
      }

      for (const term of candidate.matchedTerms) {
        entry.matchedTerms.add(term);
      }
    }
  }

  const ranked = Array.from(fused.values()).sort((a, b) => {
    if (b.score !== a.score) {
      return b.score - a.score;
    }
    return a.chunk.chunkId.localeCompare(b.chunk.chunkId);
  });

  const maxScore = ranked[0]?.score ?? 0;

  return ranked.map((entry, idx) => ({
    chunk: entry.chunk,
    score: entry.score,
    normalizedScore: maxScore > 0 ? entry.score / maxScore : 0,
    rank: idx + 1,
    strategyScores: entry.strategyScores,
    matchedTerms: Array.from(entry.matchedTerms),
  }));
}
