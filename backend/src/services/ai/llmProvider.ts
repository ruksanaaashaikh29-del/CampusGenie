import type {
  AiGenerationRequest,
  AiGenerationResult,
  AiJsonGenerationRequest,
  AiJsonGenerationResult,
  AiMediaGenerationRequest,
} from '../../types/ai.js';

/**
 * Provider-independent AI generation boundary so orchestration, prompts, and
 * tests do not couple application logic directly to the @google/genai SDK.
 */
export interface LlmProvider {
  readonly providerName: 'gemini' | 'mock';
  readonly modelId: string;
  isConfigured(): boolean;
  generateText(request: AiGenerationRequest): Promise<AiGenerationResult>;
  generateWithMedia?(
    request: AiMediaGenerationRequest,
  ): Promise<AiGenerationResult>;
  generateJson?(
    request: AiJsonGenerationRequest,
  ): Promise<AiJsonGenerationResult>;
}
