import type { SourceReference } from './repositories.js';

export type DemoRole = 'student' | 'guest';

export type DemoDepartment = 'BCA' | 'BBA' | 'CS' | 'General';

export interface DemoIdentity {
  displayName: string;
  department: DemoDepartment;
  role: DemoRole;
}

export interface SessionPublicInfo {
  sessionRef: string;
  identity: DemoIdentity;
  createdAt: string;
  lastActiveAt: string;
  idleExpiresAt: string;
  expiresAt: string;
  conversationCount: number;
  demoNotice: string;
}

export interface CreatedSessionResult {
  session: SessionPublicInfo;
  /** Opaque 256-bit random Bearer token returned only once at session creation. */
  sessionToken: string;
  tokenType: 'Bearer';
}

export type MessageRole = 'user' | 'assistant';

export interface MessageContextMetadata {
  summarisedInVersion?: number;
  source?: 'demo_input' | 'mock_test' | 'assistant';
}

export interface ConversationMessage {
  messageId: string;
  conversationId: string;
  sessionRef: string;
  role: MessageRole;
  content: string;
  timestamp: string;
  estimatedTokens: number;
  sourceReferences?: SourceReference[];
  metadata?: MessageContextMetadata;
}

export interface ContextSummary {
  version: number;
  content: string;
  coveredMessageIds: string[];
  coveredMessageCount: number;
  estimatedTokens: number;
  updatedAt: string;
  provider: 'mock' | 'gemini';
  isMockSummary: boolean;
}

export interface ConversationRecord {
  conversationId: string;
  sessionRef: string;
  messages: ConversationMessage[];
  summary: ContextSummary | null;
  archivedMessageCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface TokenBudgetConfig {
  maxContextTokens: number;
  systemPromptReserveTokens: number;
  responseReserveTokens: number;
  rolloverTriggerRatio: number;
  recentMessageCount: number;
}

export interface TokenBudgetSnapshot {
  maxContextTokens: number;
  reservedTokens: number;
  availableContextTokens: number;
  rolloverTriggerTokens: number;
  summaryTokens: number;
  recentMessagesTokens: number;
  totalHistoryTokens: number;
  activeContextTokens: number;
  remainingTokens: number;
  needsRollover: boolean;
}

export interface ActiveModelContext {
  conversationId: string;
  previousSummary: ContextSummary | null;
  recentMessages: ConversationMessage[];
  currentQuery?: string;
  budget: TokenBudgetSnapshot;
}
