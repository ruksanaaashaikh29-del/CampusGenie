import { estimateTextTokens } from '../tokenBudgetManager.js';
import type {
  SummarisationProvider,
  SummarisationRequest,
  SummarisationResult,
} from './SummarisationProvider.js';

/**
 * Deterministic mock summarisation provider strictly for Stage 02 workflow testing.
 * It does NOT perform AI summarisation and always marks results with isMockSummary: true.
 */
export class MockSummarisationProvider implements SummarisationProvider {
  public readonly providerName = 'mock' as const;

  public async summarize(
    request: SummarisationRequest,
  ): Promise<SummarisationResult> {
    const count = request.messagesToSummarize.length;
    const roles = request.messagesToSummarize
      .map((msg) => `${msg.role}:${msg.messageId}`)
      .join(', ');
    const priorVersion = request.previousSummary
      ? `prior-v${request.previousSummary.version}`
      : 'none';

    const rawSummary = `[MOCK TEST SUMMARY | ${priorVersion} | compressed ${count} turns: ${roles}]`;
    const maxChars = Math.max(32, request.maxSummaryTokens * 4);
    const content =
      rawSummary.length > maxChars
        ? `${rawSummary.slice(0, maxChars - 3)}...`
        : rawSummary;

    return {
      content,
      provider: 'mock',
      estimatedTokens: estimateTextTokens(content),
      isMockSummary: true,
    };
  }
}
