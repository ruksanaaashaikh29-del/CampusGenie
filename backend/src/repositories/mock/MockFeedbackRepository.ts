import type {
  CreateFeedbackInput,
  FeedbackFilter,
  FeedbackRecord,
} from '../../types/repositories.js';
import { ValidationError } from '../../utils/errors.js';
import type { FeedbackRepository } from '../interfaces/FeedbackRepository.js';

export class MockFeedbackRepository implements FeedbackRepository {
  private readonly store = new Map<string, FeedbackRecord>();
  private sequence = 0;

  public reset(): void {
    this.store.clear();
    this.sequence = 0;
  }

  public async recordFeedback(
    input: CreateFeedbackInput,
  ): Promise<FeedbackRecord> {
    if (
      !input.sessionRef.trim() ||
      !input.conversationId.trim() ||
      !input.messageId.trim()
    ) {
      throw new ValidationError(
        'sessionRef, conversationId, and messageId are required',
      );
    }
    if (input.comment !== undefined && input.comment.length > 500) {
      throw new ValidationError('Feedback comment exceeds 500 characters');
    }

    this.sequence += 1;
    const feedbackId = `fb-mock-${String(this.sequence).padStart(4, '0')}`;
    const record: FeedbackRecord = {
      feedbackId,
      sessionRef: input.sessionRef.trim(),
      conversationId: input.conversationId.trim(),
      messageId: input.messageId.trim(),
      rating: input.rating,
      ...(input.comment !== undefined ? { comment: input.comment.trim() } : {}),
      createdAt: new Date().toISOString(),
    };
    this.store.set(feedbackId, record);
    return structuredClone(record);
  }

  public async getFeedbackById(
    feedbackId: string,
  ): Promise<FeedbackRecord | null> {
    const record = this.store.get(feedbackId.trim());
    return record ? structuredClone(record) : null;
  }

  public async listFeedback(
    filter: FeedbackFilter = {},
  ): Promise<FeedbackRecord[]> {
    const results: FeedbackRecord[] = [];
    for (const record of this.store.values()) {
      if (filter.sessionRef && record.sessionRef !== filter.sessionRef) {
        continue;
      }
      if (
        filter.conversationId &&
        record.conversationId !== filter.conversationId
      ) {
        continue;
      }
      if (filter.rating && record.rating !== filter.rating) {
        continue;
      }
      results.push(structuredClone(record));
    }
    return results;
  }
}
