import type { GoogleGenAI } from '@google/genai';
import type { GeminiConfig } from '../../config/env.js';
import { AppError } from '../../utils/errors.js';
import { createGeminiClient } from './geminiClient.js';

export interface EmbeddingProvider {
  readonly modelId: string;
  readonly dimensions: number;
  embedTexts(texts: string[]): Promise<number[][]>;
  embedQuery(text: string): Promise<number[]>;
}

export interface GeminiEmbeddingProviderOptions {
  config: Pick<
    GeminiConfig,
    'apiKey' | 'embeddingModel' | 'embeddingDimensions'
  >;
  client?: GoogleGenAI;
}

/**
 * Backend-only Gemini embedding adapter using `ai.models.embedContent` with
 * `gemini-embedding-2`. Fails explicitly when GEMINI_API_KEY is missing or
 * when upstream embedding generation fails (never returns synthetic vectors).
 */
export class GeminiEmbeddingProvider implements EmbeddingProvider {
  public readonly modelId: string;
  public readonly dimensions: number;
  private readonly apiKey?: string;
  private client: GoogleGenAI | null;

  constructor(options: GeminiEmbeddingProviderOptions) {
    this.apiKey = options.config.apiKey;
    this.modelId = options.config.embeddingModel;
    this.dimensions = options.config.embeddingDimensions;
    this.client = options.client ?? null;
  }

  private getClient(): GoogleGenAI {
    if (this.client) {
      return this.client;
    }
    if (!this.apiKey) {
      throw new AppError(
        503,
        'AI_NOT_CONFIGURED',
        'GEMINI_API_KEY is not configured for vector embeddings',
      );
    }
    this.client = createGeminiClient(this.apiKey);
    return this.client;
  }

  public async embedTexts(texts: string[]): Promise<number[][]> {
    if (texts.length === 0) {
      return [];
    }

    const client = this.getClient();
    const cleaned = texts.map((item) => item.trim());
    if (cleaned.some((item) => item.length === 0)) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        'Cannot generate embeddings for empty text inputs',
      );
    }

    try {
      const result = await client.models.embedContent({
        model: this.modelId,
        contents: cleaned,
        config: {
          outputDimensionality: this.dimensions,
        },
      });

      const embeddings = result.embeddings ?? [];
      if (embeddings.length !== cleaned.length) {
        throw new AppError(
          502,
          'EMBEDDING_PROVIDER_ERROR',
          `Expected ${cleaned.length} embeddings from provider, received ${embeddings.length}`,
        );
      }

      return embeddings.map((entry, idx) => {
        const values = entry.values;
        if (!Array.isArray(values) || values.length === 0) {
          throw new AppError(
            502,
            'EMBEDDING_PROVIDER_ERROR',
            `Missing vector values for embedding item ${idx}`,
          );
        }
        return values;
      });
    } catch (error) {
      if (error instanceof AppError) {
        throw error;
      }
      throw new AppError(
        502,
        'EMBEDDING_PROVIDER_ERROR',
        'Failed to generate vector embeddings from Gemini',
      );
    }
  }

  public async embedQuery(text: string): Promise<number[]> {
    const vectors = await this.embedTexts([text]);
    return vectors[0];
  }
}
