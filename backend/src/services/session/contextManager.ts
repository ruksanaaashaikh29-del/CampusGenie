import type {
  ActiveModelContext,
  ContextSummary,
  ConversationMessage,
  ConversationRecord,
} from '../../types/session.js';
import type { SummarisationProvider } from './summarisation/SummarisationProvider.js';
import type { TokenBudgetManager } from './tokenBudgetManager.js';

export interface RolloverResult {
  rolledOver: boolean;
  summary: ContextSummary | null;
  summarisedCount: number;
  remainingMessageCount: number;
}

export class ContextManager {
  private readonly budgetManager: TokenBudgetManager;
  private readonly clock: () => number;

  constructor(
    budgetManager: TokenBudgetManager,
    clock: () => number = () => Date.now(),
  ) {
    this.budgetManager = budgetManager;
    this.clock = clock;
  }

  public buildActiveContext(
    conversation: ConversationRecord,
    currentQuery?: string,
  ): ActiveModelContext {
    const covered = new Set(conversation.summary?.coveredMessageIds ?? []);
    const recentMessages = conversation.messages
      .filter((msg) => !covered.has(msg.messageId))
      .map((msg) => structuredClone(msg));

    const previousSummary = conversation.summary
      ? structuredClone(conversation.summary)
      : null;
    const budget = this.budgetManager.getSnapshot(
      previousSummary,
      recentMessages,
      currentQuery,
    );

    return {
      conversationId: conversation.conversationId,
      previousSummary,
      recentMessages,
      ...(currentQuery !== undefined ? { currentQuery } : {}),
      budget,
    };
  }

  public async rolloverIfNeeded(
    conversation: ConversationRecord,
    summarisationProvider: SummarisationProvider,
    currentQuery?: string,
    requestId?: string,
  ): Promise<RolloverResult> {
    const snapshot = this.budgetManager.getSnapshot(
      conversation.summary,
      conversation.messages,
      currentQuery,
    );

    if (!snapshot.needsRollover) {
      return {
        rolledOver: false,
        summary: conversation.summary
          ? structuredClone(conversation.summary)
          : null,
        summarisedCount: 0,
        remainingMessageCount: conversation.messages.length,
      };
    }

    const eligible = this.budgetManager.selectMessagesForRollover(
      conversation.messages,
      conversation.summary,
    );

    if (eligible.length === 0) {
      return {
        rolledOver: false,
        summary: conversation.summary
          ? structuredClone(conversation.summary)
          : null,
        summarisedCount: 0,
        remainingMessageCount: conversation.messages.length,
      };
    }

    const maxSummaryTokens = Math.max(
      64,
      Math.floor(this.budgetManager.availableContextTokens * 0.25),
    );
    const result = await summarisationProvider.summarize({
      previousSummary: conversation.summary,
      messagesToSummarize: eligible.map((msg) => structuredClone(msg)),
      maxSummaryTokens,
      requestId,
    });

    const nextVersion = (conversation.summary?.version ?? 0) + 1;
    const newlyCoveredIds = eligible.map((msg) => msg.messageId);
    const mergedIds = Array.from(
      new Set([
        ...(conversation.summary?.coveredMessageIds ?? []),
        ...newlyCoveredIds,
      ]),
    );

    const updatedSummary: ContextSummary = {
      version: nextVersion,
      content: result.content,
      coveredMessageIds: mergedIds,
      coveredMessageCount: mergedIds.length,
      estimatedTokens: result.estimatedTokens,
      updatedAt: new Date(this.clock()).toISOString(),
      provider: result.provider,
      isMockSummary: result.isMockSummary,
    };

    const removeSet = new Set(newlyCoveredIds);
    const retainedMessages: ConversationMessage[] =
      conversation.messages.filter((msg) => !removeSet.has(msg.messageId));

    conversation.summary = updatedSummary;
    conversation.messages = retainedMessages;
    conversation.archivedMessageCount += eligible.length;
    conversation.updatedAt = updatedSummary.updatedAt;

    return {
      rolledOver: true,
      summary: structuredClone(updatedSummary),
      summarisedCount: eligible.length,
      remainingMessageCount: retainedMessages.length,
    };
  }
}
