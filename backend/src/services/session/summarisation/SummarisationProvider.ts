import type {
  ContextSummary,
  ConversationMessage,
} from '../../../types/session.js';

export interface SummarisationRequest {
  previousSummary: ContextSummary | null;
  messagesToSummarize: ReadonlyArray<ConversationMessage>;
  maxSummaryTokens: number;
  requestId?: string;
}

export interface SummarisationResult {
  content: string;
  provider: 'mock' | 'gemini';
  estimatedTokens: number;
  /** True when produced by a deterministic test double rather than a live AI model. */
  isMockSummary: boolean;
}

/**
 * Provider-independent contract for rolling conversation context summarisation.
 * Stage 05 will supply a Gemini-backed implementation without altering ContextManager.
 */
export interface SummarisationProvider {
  readonly providerName: 'mock' | 'gemini';
  summarize(request: SummarisationRequest): Promise<SummarisationResult>;
}
