import type {
  CreateFeedbackInput,
  FeedbackFilter,
  FeedbackRecord,
} from '../../types/repositories.js';

/**
 * Records temporary feedback references without persisting full conversation histories.
 */
export interface FeedbackRepository {
  recordFeedback(input: CreateFeedbackInput): Promise<FeedbackRecord>;
  getFeedbackById(feedbackId: string): Promise<FeedbackRecord | null>;
  listFeedback(filter?: FeedbackFilter): Promise<FeedbackRecord[]>;
}
