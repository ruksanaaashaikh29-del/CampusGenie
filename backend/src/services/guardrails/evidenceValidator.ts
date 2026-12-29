import type {
  ConfidenceAssessment,
  EvidenceEvaluationResult,
} from '../../types/guardrails.js';
import type {
  RetrievalResponse,
  RetrievalResultItem,
} from '../../types/retrieval.js';
import { sanitizeEvidenceText } from './promptInjectionDetector.js';
import { GUARDRAIL_MESSAGES } from './refusalMessages.js';

export interface EvidenceValidationConfig {
  /** Minimum RRF score required for at least the top candidate to be accepted. */
  minTopRrfScore?: number;
  /** Minimum keyword or structured relevance required when only one weak match occurs. */
  minRequiredMatches?: number;
}

const DEFAULT_MIN_TOP_RRF_SCORE = 0.01;
const DEFAULT_MIN_REQUIRED_MATCHES = 1;

function computeConfidence(
  acceptedResults: ReadonlyArray<RetrievalResultItem>,
  hasPendingOnly: boolean,
): ConfidenceAssessment {
  if (hasPendingOnly) {
    return {
      level: 'low',
      explanation:
        'Only pending-confirmation records matched. Please verify independently before relying on unconfirmed details.',
    };
  }

  const strongMatches = acceptedResults.filter(
    (item) => item.normalizedScore >= 0.65 && item.matchedTerms.length >= 2,
  );
  const topMatchedCount = acceptedResults[0]?.matchedTerms.length ?? 0;

  if (
    strongMatches.length >= 2 ||
    (acceptedResults.length >= 3 && topMatchedCount >= 3)
  ) {
    return {
      level: 'high',
      explanation:
        'Multiple relevant chunks directly address your question with strong keyword alignment.',
    };
  }

  if (acceptedResults.length >= 2 || topMatchedCount >= 2) {
    return {
      level: 'medium',
      explanation:
        'Relevant context was found, though synthesizing the full answer may rely on a smaller set of passages.',
    };
  }

  return {
    level: 'low',
    explanation:
      'Limited or tangentially relevant context was found. Please verify independently with the source document.',
  };
}

/**
 * Separates evidence validation from campus-domain classification (CG-DOC-012 §§6–7).
 * Ensures an in-scope campus query lacking reliable approved sources returns an
 * explicit missing-evidence fallback instead of inviting fabricated answers.
 */
export function validateRetrievedEvidence(
  retrieval: RetrievalResponse,
  config: EvidenceValidationConfig = {},
): EvidenceEvaluationResult {
  const minScore = config.minTopRrfScore ?? DEFAULT_MIN_TOP_RRF_SCORE;
  const minMatches = config.minRequiredMatches ?? DEFAULT_MIN_REQUIRED_MATCHES;

  if (retrieval.results.length === 0) {
    return {
      decision: 'insufficient_evidence',
      sufficient: false,
      reason: 'No matching approved chunks were retrieved',
      fallbackMessage: GUARDRAIL_MESSAGES.MISSING_EVIDENCE,
      hasPendingConfirmation: false,
      pendingItems: [],
      flaggedIndirectInjectionCount: 0,
      acceptedChunkIds: [],
    };
  }

  let flaggedIndirectInjectionCount = 0;
  const acceptedChunkIds: string[] = [];
  const pendingItems: string[] = [];
  let hasMissingCitation = false;

  for (const item of retrieval.results) {
    if (
      !item.citationLabel?.trim() ||
      !item.sourceReference?.documentId?.trim()
    ) {
      hasMissingCitation = true;
      continue;
    }

    // Filter out clearly low-relevance trailing chunks (Skill_KB query step 3).
    if (item.score < minScore || item.matchedTerms.length < minMatches) {
      continue;
    }

    const { sanitized, strippedLineCount } = sanitizeEvidenceText(item.content);
    flaggedIndirectInjectionCount += strippedLineCount;
    if (!sanitized) {
      continue;
    }

    acceptedChunkIds.push(item.chunkId);
    if (item.hasPendingConfirmation) {
      pendingItems.push(...item.pendingItems);
    }
  }

  if (acceptedChunkIds.length === 0) {
    return {
      decision: hasMissingCitation
        ? 'missing_citations'
        : 'insufficient_evidence',
      sufficient: false,
      reason: hasMissingCitation
        ? 'Retrieved candidates lacked verifiable citation metadata'
        : 'Retrieved candidates did not meet minimum relevance threshold',
      fallbackMessage: GUARDRAIL_MESSAGES.MISSING_EVIDENCE,
      hasPendingConfirmation: false,
      pendingItems: [],
      flaggedIndirectInjectionCount,
      acceptedChunkIds: [],
    };
  }

  const uniquePendingItems = Array.from(new Set(pendingItems));
  const acceptedResults = retrieval.results.filter((r) =>
    acceptedChunkIds.includes(r.chunkId),
  );
  const allPendingOnly = acceptedResults.every((r) => r.hasPendingConfirmation);

  if (allPendingOnly) {
    return {
      decision: 'pending_confirmation_only',
      sufficient: true,
      reason:
        'Only PENDING CONFIRMATION demo entries matched; caller must disclose unconfirmed status',
      hasPendingConfirmation: true,
      pendingItems: uniquePendingItems,
      flaggedIndirectInjectionCount,
      acceptedChunkIds,
      confidence: computeConfidence(acceptedResults, true),
    };
  }

  return {
    decision: 'sufficient',
    sufficient: true,
    reason: 'Retrieved approved evidence meets grounding and citation checks',
    hasPendingConfirmation: uniquePendingItems.length > 0,
    pendingItems: uniquePendingItems,
    flaggedIndirectInjectionCount,
    acceptedChunkIds,
    confidence: computeConfidence(acceptedResults, false),
  };
}
