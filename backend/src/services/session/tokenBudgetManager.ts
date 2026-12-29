import type {
  ContextSummary,
  ConversationMessage,
  TokenBudgetConfig,
  TokenBudgetSnapshot,
} from '../../types/session.js';
import { ValidationError } from '../../utils/errors.js';

const MESSAGE_OVERHEAD_TOKENS = 6;

/**
 * Conservative heuristic token estimator (~4 chars per token).
 * Intended strictly for budget management prior to Gemini tokenizer integration (Stage 05).
 */
export function estimateTextTokens(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) {
    return 0;
  }
  return Math.ceil(trimmed.length / 4);
}

export function estimateMessageTokens(content: string): number {
  return estimateTextTokens(content) + MESSAGE_OVERHEAD_TOKENS;
}

export class TokenBudgetManager {
  public readonly config: TokenBudgetConfig;
  public readonly reservedTokens: number;
  public readonly availableContextTokens: number;
  public readonly rolloverTriggerTokens: number;

  constructor(config: TokenBudgetConfig) {
    const reserved =
      config.systemPromptReserveTokens + config.responseReserveTokens;
    if (reserved >= config.maxContextTokens) {
      throw new ValidationError(
        'Reserved system and response tokens must be less than maxContextTokens',
      );
    }
    if (config.rolloverTriggerRatio <= 0 || config.rolloverTriggerRatio > 1) {
      throw new ValidationError(
        'rolloverTriggerRatio must be greater than 0 and at most 1',
      );
    }
    if (config.recentMessageCount < 1) {
      throw new ValidationError('recentMessageCount must be at least 1');
    }

    this.config = config;
    this.reservedTokens = reserved;
    this.availableContextTokens = config.maxContextTokens - reserved;
    this.rolloverTriggerTokens = Math.floor(
      this.availableContextTokens * config.rolloverTriggerRatio,
    );
  }

  public getSnapshot(
    summary: ContextSummary | null,
    messages: ReadonlyArray<ConversationMessage>,
    currentQuery?: string,
  ): TokenBudgetSnapshot {
    const summaryTokens = summary ? summary.estimatedTokens : 0;
    const recentMessagesTokens = messages.reduce(
      (sum, msg) => sum + msg.estimatedTokens,
      0,
    );
    const currentQueryTokens = currentQuery
      ? estimateMessageTokens(currentQuery)
      : 0;
    const activeContextTokens =
      summaryTokens + recentMessagesTokens + currentQueryTokens;
    const totalHistoryTokens = summaryTokens + recentMessagesTokens;

    return {
      maxContextTokens: this.config.maxContextTokens,
      reservedTokens: this.reservedTokens,
      availableContextTokens: this.availableContextTokens,
      rolloverTriggerTokens: this.rolloverTriggerTokens,
      summaryTokens,
      recentMessagesTokens,
      totalHistoryTokens,
      activeContextTokens,
      remainingTokens: Math.max(
        0,
        this.availableContextTokens - activeContextTokens,
      ),
      needsRollover: activeContextTokens >= this.rolloverTriggerTokens,
    };
  }

  /**
   * Returns oldest messages eligible for summarisation while preserving
   * `recentMessageCount` turns and excluding any already-summarised IDs.
   */
  public selectMessagesForRollover(
    messages: ReadonlyArray<ConversationMessage>,
    summary: ContextSummary | null,
  ): ConversationMessage[] {
    if (messages.length <= this.config.recentMessageCount) {
      return [];
    }

    const covered = new Set(summary?.coveredMessageIds ?? []);
    const cutoff = messages.length - this.config.recentMessageCount;
    return messages
      .slice(0, cutoff)
      .filter((msg) => !covered.has(msg.messageId));
  }
}
