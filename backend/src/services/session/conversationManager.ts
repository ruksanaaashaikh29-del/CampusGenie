import crypto from 'node:crypto';
import type { SourceReference } from '../../types/repositories.js';
import type {
  ConversationMessage,
  ConversationRecord,
  MessageContextMetadata,
  MessageRole,
} from '../../types/session.js';
import {
  CapacityExceededError,
  NotFoundError,
  ValidationError,
} from '../../utils/errors.js';
import { estimateMessageTokens } from './tokenBudgetManager.js';

export interface ConversationLimits {
  maxConversationsPerSession: number;
  maxMessagesPerConversation: number;
  maxMessageChars: number;
}

export interface AddMessageInput {
  sessionRef: string;
  conversationId: string;
  role: MessageRole;
  content: string;
  sourceReferences?: SourceReference[];
  metadata?: MessageContextMetadata;
}

export class ConversationManager {
  private readonly conversations = new Map<string, ConversationRecord>();
  private readonly limits: ConversationLimits;
  private readonly clock: () => number;

  constructor(
    limits: ConversationLimits,
    clock: () => number = () => Date.now(),
  ) {
    this.limits = limits;
    this.clock = clock;
  }

  public createConversation(sessionRef: string): ConversationRecord {
    const owner = sessionRef.trim();
    if (!owner) {
      throw new ValidationError('sessionRef is required');
    }

    const existingCount = this.countBySession(owner);
    if (existingCount >= this.limits.maxConversationsPerSession) {
      throw new CapacityExceededError(
        'Maximum temporary conversations reached for this session',
      );
    }

    const now = new Date(this.clock()).toISOString();
    const record: ConversationRecord = {
      conversationId: crypto.randomUUID(),
      sessionRef: owner,
      messages: [],
      summary: null,
      archivedMessageCount: 0,
      createdAt: now,
      updatedAt: now,
    };
    this.conversations.set(record.conversationId, record);
    return structuredClone(record);
  }

  /**
   * Returns a cloned conversation snapshot strictly if owned by `sessionRef`.
   */
  public getConversation(
    sessionRef: string,
    conversationId: string,
  ): ConversationRecord | null {
    const record = this.conversations.get(conversationId.trim());
    if (!record || record.sessionRef !== sessionRef.trim()) {
      return null;
    }
    return structuredClone(record);
  }

  /**
   * Returns the mutable conversation reference strictly for internal services
   * such as ContextManager rollover. Enforces ownership identically to reads.
   */
  public requireOwnedConversation(
    sessionRef: string,
    conversationId: string,
  ): ConversationRecord {
    const record = this.conversations.get(conversationId.trim());
    if (!record || record.sessionRef !== sessionRef.trim()) {
      throw new NotFoundError('Conversation was not found for this session');
    }
    return record;
  }

  public listConversations(sessionRef: string): ConversationRecord[] {
    const owner = sessionRef.trim();
    const results: ConversationRecord[] = [];
    for (const record of this.conversations.values()) {
      if (record.sessionRef === owner) {
        results.push(structuredClone(record));
      }
    }
    return results.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  public addMessage(input: AddMessageInput): ConversationMessage {
    const conversation = this.requireOwnedConversation(
      input.sessionRef,
      input.conversationId,
    );

    const content = input.content.trim();
    if (!content) {
      throw new ValidationError('Message content cannot be empty');
    }
    if (content.length > this.limits.maxMessageChars) {
      throw new ValidationError(
        `Message content exceeds the maximum length of ${this.limits.maxMessageChars} characters`,
      );
    }
    if (
      conversation.messages.length >= this.limits.maxMessagesPerConversation
    ) {
      throw new CapacityExceededError(
        'Maximum active messages reached for this conversation',
      );
    }

    const now = new Date(this.clock()).toISOString();
    const message: ConversationMessage = {
      messageId: crypto.randomUUID(),
      conversationId: conversation.conversationId,
      sessionRef: conversation.sessionRef,
      role: input.role,
      content,
      timestamp: now,
      estimatedTokens: estimateMessageTokens(content),
      ...(input.sourceReferences
        ? { sourceReferences: structuredClone(input.sourceReferences) }
        : {}),
      ...(input.metadata ? { metadata: structuredClone(input.metadata) } : {}),
    };

    conversation.messages.push(message);
    conversation.updatedAt = now;
    return structuredClone(message);
  }

  public countBySession(sessionRef: string): number {
    const owner = sessionRef.trim();
    let count = 0;
    for (const record of this.conversations.values()) {
      if (record.sessionRef === owner) {
        count += 1;
      }
    }
    return count;
  }

  public deleteConversation(
    sessionRef: string,
    conversationId: string,
  ): boolean {
    const owner = sessionRef.trim();
    const id = conversationId.trim();
    const record = this.conversations.get(id);
    if (!record || record.sessionRef !== owner) {
      return false;
    }
    return this.conversations.delete(id);
  }

  public deleteConversationsBySession(sessionRef: string): number {
    const owner = sessionRef.trim();
    let deleted = 0;
    for (const [id, record] of this.conversations.entries()) {
      if (record.sessionRef === owner) {
        this.conversations.delete(id);
        deleted += 1;
      }
    }
    return deleted;
  }

  public clearAll(): void {
    this.conversations.clear();
  }
}
