import type { GoogleGenAI } from '@google/genai';
import type { GeminiConfig } from '../../config/env.js';
import type {
  AiGenerationRequest,
  AiGenerationResult,
  AiJsonGenerationRequest,
  AiJsonGenerationResult,
  AiMediaGenerationRequest,
  AiUsageMetrics,
} from '../../types/ai.js';
import {
  AiNotConfiguredError,
  AiRateLimitedError,
  AiTimeoutError,
  AiUpstreamError,
} from '../../utils/errors.js';
import { createGeminiAudioClient, createGeminiClient } from './geminiClient.js';
import type { LlmProvider } from './llmProvider.js';

interface InteractionUsageLike {
  total_input_tokens?: number;
  total_output_tokens?: number;
  total_tokens?: number;
}

interface InteractionLike {
  output_text?: string;
  usage?: InteractionUsageLike;
}

function getHttpStatus(error: unknown): number | undefined {
  if (!error || typeof error !== 'object') {
    return undefined;
  }
  const candidate = error as { status?: unknown; statusCode?: unknown };
  if (typeof candidate.status === 'number') {
    return candidate.status;
  }
  if (typeof candidate.statusCode === 'number') {
    return candidate.statusCode;
  }
  return undefined;
}

function isRetryableError(error: unknown): boolean {
  if (error instanceof AiTimeoutError) {
    return true;
  }
  const status = getHttpStatus(error);
  if (status !== undefined) {
    return (
      status === 429 ||
      status === 500 ||
      status === 502 ||
      status === 503 ||
      status === 504
    );
  }
  if (error instanceof Error) {
    return /ECONNRESET|ETIMEDOUT|EAI_AGAIN|fetch failed|network/i.test(
      error.message,
    );
  }
  return false;
}

function mapToAppError(error: unknown): Error {
  if (
    error instanceof AiNotConfiguredError ||
    error instanceof AiRateLimitedError ||
    error instanceof AiTimeoutError ||
    error instanceof AiUpstreamError
  ) {
    return error;
  }
  const status = getHttpStatus(error);
  if (status === 429) {
    return new AiRateLimitedError();
  }
  if (status === 401 || status === 403) {
    return new AiUpstreamError(
      'AI service authentication failed. Please verify GEMINI_API_KEY in server secrets.',
    );
  }
  if (status === 404) {
    return new AiUpstreamError(
      'Configured Gemini model was not found. Verify GEMINI_MODEL on the backend.',
    );
  }
  return new AiUpstreamError();
}

async function withTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new AiTimeoutError());
        }, timeoutMs);
        timer.unref?.();
      }),
    ]);
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer);
    }
  }
}

const DEFAULT_FAST_FALLBACK_MODEL = 'gemini-3.5-flash-lite';
const PRIMARY_ATTEMPT_TIMEOUT_CAP_MS = 10000;

export interface GeminiProviderOptions {
  config: GeminiConfig;
  fallbackModel?: string;
  clientFactory?: (apiKey: string) => Pick<GoogleGenAI, 'interactions'>;
  audioClientFactory?: (apiKey: string) => Pick<GoogleGenAI, 'interactions'>;
  sleepFn?: (ms: number) => Promise<void>;
}

/**
 * Gemini backend adapter using the @google/genai Interactions API
 * (`ai.interactions.create`) with `store: false`, timeout control,
 * bounded exponential backoff, fast failover to a responsive fallback
 * model on timeout/504, and non-leaky error mapping.
 *
 * Supports text, multimodal (image/audio), and structured JSON generation.
 * Never masks missing keys or upstream API errors with simulated outputs.
 */
export class GeminiProvider implements LlmProvider {
  public readonly providerName = 'gemini' as const;
  public readonly modelId: string;
  private readonly config: GeminiConfig;
  private readonly fallbackModel: string | undefined;
  private readonly client: Pick<GoogleGenAI, 'interactions'> | null;
  private readonly audioClient: Pick<GoogleGenAI, 'interactions'> | null;
  private readonly sleepFn: (ms: number) => Promise<void>;

  constructor(options: GeminiProviderOptions) {
    this.config = options.config;
    this.modelId = options.config.model;
    this.fallbackModel =
      options.fallbackModel === ''
        ? undefined
        : (options.fallbackModel ?? DEFAULT_FAST_FALLBACK_MODEL);
    this.sleepFn =
      options.sleepFn ??
      ((ms: number) =>
        new Promise((resolve) => {
          const t = setTimeout(resolve, ms);
          t.unref?.();
        }));

    if (options.config.apiKey) {
      const factory = options.clientFactory ?? createGeminiClient;
      const audioFactory =
        options.audioClientFactory ?? createGeminiAudioClient;
      this.client = factory(options.config.apiKey);
      this.audioClient = audioFactory(options.config.apiKey);
    } else {
      this.client = null;
      this.audioClient = null;
    }
  }

  public isConfigured(): boolean {
    return this.client !== null;
  }

  private async runInteraction(
    targetClient: Pick<GoogleGenAI, 'interactions'> | null,
    params: Parameters<GoogleGenAI['interactions']['create']>[0],
    modelUsed: string,
    timeoutMs: number,
    fallbackModel?: string,
  ): Promise<AiGenerationResult> {
    if (!targetClient) {
      throw new AiNotConfiguredError();
    }

    const maxAttempts = this.config.maxRetries + 1;
    const startTime = Date.now();
    let lastError: unknown;
    let activeModel = modelUsed;
    let activeParams = params;
    const canFallback = Boolean(
      fallbackModel && fallbackModel !== activeModel && maxAttempts > 1,
    );

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      const attemptTimeoutMs =
        canFallback && activeModel !== fallbackModel
          ? Math.min(timeoutMs, PRIMARY_ATTEMPT_TIMEOUT_CAP_MS)
          : timeoutMs;

      try {
        const interaction = (await withTimeout(
          targetClient.interactions.create(activeParams),
          attemptTimeoutMs,
        )) as InteractionLike;

        const text = interaction.output_text?.trim() ?? '';
        if (!text) {
          throw new AiUpstreamError(
            'The AI service returned an empty response. Please try again.',
          );
        }

        const usage: AiUsageMetrics | undefined = interaction.usage
          ? {
              inputTokens: interaction.usage.total_input_tokens,
              outputTokens: interaction.usage.total_output_tokens,
              totalTokens: interaction.usage.total_tokens,
            }
          : undefined;

        return {
          text,
          provider: 'gemini',
          modelId: activeModel,
          latencyMs: Date.now() - startTime,
          usage,
          isMockProvider: false,
        };
      } catch (error) {
        lastError = error;
        const isTimeoutLike =
          error instanceof AiTimeoutError || getHttpStatus(error) === 504;

        if (attempt < maxAttempts && isRetryableError(error)) {
          if (
            isTimeoutLike &&
            canFallback &&
            fallbackModel &&
            activeModel !== fallbackModel
          ) {
            activeModel = fallbackModel;
            activeParams =
              'generation_config' in activeParams &&
              activeParams.generation_config
                ? {
                    ...activeParams,
                    model: activeModel,
                    generation_config: {
                      ...activeParams.generation_config,
                      thinking_level: 'low',
                    },
                  }
                : {
                    ...activeParams,
                    model: activeModel,
                  };
            continue;
          }

          const backoffMs = Math.min(2000, 250 * 2 ** (attempt - 1));
          await this.sleepFn(backoffMs);
          continue;
        }
        throw mapToAppError(error);
      }
    }

    throw mapToAppError(lastError);
  }

  public async generateText(
    request: AiGenerationRequest,
  ): Promise<AiGenerationResult> {
    const timeoutMs = request.timeoutMs ?? this.config.requestTimeoutMs;
    const thinkingLevel = request.thinkingLevel ?? this.config.thinkingLevel;

    return this.runInteraction(
      this.client,
      {
        model: this.modelId,
        input: request.input,
        system_instruction: request.systemInstruction,
        generation_config: {
          thinking_level: thinkingLevel,
        },
        store: false,
      },
      this.modelId,
      timeoutMs,
      this.fallbackModel,
    );
  }

  public async generateWithMedia(
    request: AiMediaGenerationRequest,
  ): Promise<AiGenerationResult> {
    const timeoutMs = request.timeoutMs ?? this.config.requestTimeoutMs;
    const isAudio = request.modality === 'audio';
    const targetClient = isAudio ? this.audioClient : this.client;
    const modelUsed =
      request.modelOverride ??
      (isAudio ? 'gemini-3.5-transcribe' : this.modelId);

    const mediaBlock = isAudio
      ? {
          type: 'audio' as const,
          mime_type: request.mimeType,
          data: request.dataBase64,
        }
      : {
          type: 'image' as const,
          mime_type: request.mimeType,
          data: request.dataBase64,
        };

    const params: Parameters<GoogleGenAI['interactions']['create']>[0] = {
      model: modelUsed,
      input: [
        mediaBlock,
        {
          type: 'text',
          text: request.prompt,
        },
      ],
      ...(request.systemInstruction
        ? { system_instruction: request.systemInstruction }
        : {}),
      ...(!isAudio
        ? {
            generation_config: {
              thinking_level: request.thinkingLevel ?? 'low',
            },
          }
        : {}),
      store: false,
    };

    return this.runInteraction(
      targetClient,
      params,
      modelUsed,
      timeoutMs,
      isAudio ? undefined : this.fallbackModel,
    );
  }

  public async generateJson(
    request: AiJsonGenerationRequest,
  ): Promise<AiJsonGenerationResult> {
    const timeoutMs = request.timeoutMs ?? this.config.requestTimeoutMs;
    const thinkingLevel = request.thinkingLevel ?? 'low';

    const result = await this.runInteraction(
      this.client,
      {
        model: this.modelId,
        input: request.input,
        system_instruction: request.systemInstruction,
        generation_config: {
          thinking_level: thinkingLevel,
        },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: request.schema,
        },
        store: false,
      },
      this.modelId,
      timeoutMs,
      this.fallbackModel,
    );

    let parsed: unknown;
    try {
      parsed = JSON.parse(result.text);
    } catch {
      throw new AiUpstreamError(
        'The AI service returned malformed structured output. Please try again.',
      );
    }

    return {
      ...result,
      parsed,
    };
  }
}
