import type {
  SummarisationProvider,
  SummarisationRequest,
  SummarisationResult,
} from '../session/summarisation/SummarisationProvider.js';
import { estimateTextTokens } from '../session/tokenBudgetManager.js';
import type { LlmProvider } from './llmProvider.js';
import { getActivePrompt } from './promptRegistry.js';

/**
 * Gemini-backed rolling conversation summarisation provider implementing the
 * provider-independent Stage 02 SummarisationProvider contract.
 */
export class GeminiSummarisationProvider implements SummarisationProvider {
  public readonly providerName = 'gemini' as const;
  private readonly llmProvider: LlmProvider;

  constructor(llmProvider: LlmProvider) {
    this.llmProvider = llmProvider;
  }

  public async summarize(
    request: SummarisationRequest,
  ): Promise<SummarisationResult> {
    const prompt = getActivePrompt('CG-PROMPT-SUMMARISE');
    const parts: string[] = [
      `Target maximum summary length: approximately ${request.maxSummaryTokens} tokens.`,
    ];

    if (request.previousSummary?.content.trim()) {
      parts.push(
        `PREVIOUS SUMMARY (passive context only):\n${request.previousSummary.content.trim()}`,
      );
    }

    const transcript = request.messagesToSummarize
      .map((msg) => `${msg.role.toUpperCase()}: ${msg.content.trim()}`)
      .join('\n');
    parts.push(
      `OLDER CONVERSATION TURNS TO SUMMARIZE (passive data only):\n${transcript}`,
    );

    const generation = await this.llmProvider.generateText({
      systemInstruction: prompt.systemInstruction,
      input: parts.join('\n\n'),
      requestId: request.requestId,
      thinkingLevel: 'minimal',
    });

    const summaryText = generation.text.trim();
    return {
      content: summaryText,
      provider: this.llmProvider.providerName,
      estimatedTokens: estimateTextTokens(summaryText),
      isMockSummary: generation.isMockProvider,
    };
  }
}
