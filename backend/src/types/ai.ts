import type { GuardrailDecisionKind } from './guardrails.js';
import type { SourceReference } from './repositories.js';
import type { TokenBudgetSnapshot } from './session.js';

export type GeminiThinkingLevel = 'minimal' | 'low' | 'medium' | 'high';

export interface PromptDefinition {
  promptId: string;
  name: string;
  version: string;
  createdAt: string;
  purpose: string;
  compatibleModels: ReadonlyArray<string>;
  systemInstruction: string;
  status: 'active' | 'deprecated';
}

export interface AiGenerationRequest {
  systemInstruction: string;
  input: string;
  requestId?: string;
  thinkingLevel?: GeminiThinkingLevel;
  timeoutMs?: number;
}

export interface AiUsageMetrics {
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
}

export interface AiGenerationResult {
  text: string;
  provider: 'gemini' | 'mock';
  modelId: string;
  latencyMs: number;
  usage?: AiUsageMetrics;
  /** True only when produced by a controlled test double, never for failed live Gemini calls. */
  isMockProvider: boolean;
}

export interface CitationValidationResult {
  sanitizedAnswer: string;
  verifiedCitations: Array<{
    citationLabel: string;
    sourceReference: SourceReference;
  }>;
  removedFabricatedCitations: string[];
  hasValidCitation: boolean;
}

export type ChatResponseStatus =
  | 'answered'
  | 'refused_guardrail'
  | 'insufficient_evidence'
  | 'urgent_safety'
  | 'clarification_needed';

export type SupportedLanguage = 'en' | 'kn' | 'hi';

export interface AiMediaGenerationRequest {
  modality: 'image' | 'audio';
  mimeType: string;
  dataBase64: string;
  prompt: string;
  systemInstruction?: string;
  requestId?: string;
  modelOverride?: string;
  thinkingLevel?: GeminiThinkingLevel;
  timeoutMs?: number;
}

export interface AiJsonGenerationRequest {
  systemInstruction: string;
  input: string;
  schema: Record<string, unknown>;
  requestId?: string;
  thinkingLevel?: GeminiThinkingLevel;
  timeoutMs?: number;
}

export interface AiJsonGenerationResult extends AiGenerationResult {
  parsed: unknown;
}

export interface ChatRequestInput {
  message: string;
  conversationId?: string;
  departmentFilter?: string;
  categoryFilter?: string;
  topK?: number;
  language?: SupportedLanguage;
}

export interface ChatTurnResponse {
  conversationId: string;
  messageId: string;
  status: ChatResponseStatus;
  guardrailDecision: GuardrailDecisionKind;
  answer: string;
  citations: Array<{
    citationLabel: string;
    sourceReference: SourceReference;
  }>;
  removedFabricatedCitations: string[];
  hasPendingConfirmation: boolean;
  pendingItems: string[];
  confidence?: {
    level: 'high' | 'medium' | 'low';
    explanation: string;
  };
  hasConflictingSources?: boolean;
  rolledOver: boolean;
  summaryVersion: number | null;
  contextBudget: TokenBudgetSnapshot;
  isMockRetrieval: boolean;
  retrievalMode: 'hybrid_mock' | 'supabase_hybrid';
  demoNotice: string;
  modelMeta?: {
    provider: 'gemini' | 'mock';
    modelId: string;
    promptId: string;
    promptVersion: string;
    latencyMs: number;
    usage?: AiUsageMetrics;
  };
}
