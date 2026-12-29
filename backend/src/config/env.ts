import { z } from 'zod';
import type { SessionManagerConfig } from '../services/session/sessionManager.js';
import type { ConversationLimits } from '../services/session/conversationManager.js';
import type { TokenBudgetConfig } from '../types/session.js';

import type { GeminiThinkingLevel } from '../types/ai.js';

const logLevels = ['debug', 'info', 'warn', 'error', 'silent'] as const;
const nodeEnvs = ['development', 'test', 'production'] as const;
const thinkingLevels = ['minimal', 'low', 'medium', 'high'] as const;
const DEPRECATED_GEMINI_MODELS = new Set([
  'gemini-1.5-flash',
  'gemini-1.5-pro',
  'gemini-pro',
  'gemini-2.0-flash',
  'gemini-2.0-pro',
  'gemini-2.0-flash-thinking',
]);

const byteSizePattern = /^\d+(b|kb|mb)$/i;

const envSchema = z.object({
  NODE_ENV: z.enum(nodeEnvs).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  CORS_ALLOWED_ORIGINS: z.string().default(''),
  REQUEST_BODY_LIMIT: z
    .string()
    .trim()
    .regex(byteSizePattern, 'Must be a valid size string such as 100kb or 1mb')
    .default('100kb'),
  LOG_LEVEL: z.enum(logLevels).default('info'),
  APP_URL: z.string().optional(),
  API_VERSION: z.string().trim().min(1).default('0.1.0'),
  SESSION_IDLE_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .default(30 * 60 * 1000),
  SESSION_ABSOLUTE_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .default(4 * 60 * 60 * 1000),
  SESSION_MAX_ACTIVE: z.coerce.number().int().min(1).max(10000).default(200),
  SESSION_CLEANUP_INTERVAL_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .default(5 * 60 * 1000),
  SESSION_MAX_CONVERSATIONS: z.coerce.number().int().min(1).max(50).default(5),
  CONVERSATION_MAX_MESSAGES: z.coerce
    .number()
    .int()
    .min(2)
    .max(500)
    .default(50),
  MESSAGE_MAX_CHARS: z.coerce.number().int().min(100).max(20000).default(4000),
  CONTEXT_MAX_TOKENS: z.coerce.number().int().min(256).default(4096),
  CONTEXT_SYSTEM_RESERVE_TOKENS: z.coerce.number().int().min(0).default(512),
  CONTEXT_RESPONSE_RESERVE_TOKENS: z.coerce.number().int().min(0).default(768),
  CONTEXT_ROLLOVER_TRIGGER_RATIO: z.coerce.number().gt(0).lte(1).default(0.75),
  CONTEXT_RECENT_MESSAGE_COUNT: z.coerce
    .number()
    .int()
    .min(1)
    .max(50)
    .default(6),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().min(1000).default(60000),
  RATE_LIMIT_MAX_REQUESTS: z.coerce
    .number()
    .int()
    .min(1)
    .max(10000)
    .default(60),
  RATE_LIMIT_AUTH_MAX_REQUESTS: z.coerce
    .number()
    .int()
    .min(1)
    .max(1000)
    .default(15),
  RATE_LIMIT_CHAT_MAX_REQUESTS: z.coerce
    .number()
    .int()
    .min(1)
    .max(1000)
    .default(20),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_MODEL: z
    .string()
    .trim()
    .min(1)
    .default('gemini-helium')
    .refine(
      (model) => !DEPRECATED_GEMINI_MODELS.has(model),
      'Deprecated Gemini model identifiers are not permitted',
    ),
  GEMINI_THINKING_LEVEL: z.enum(thinkingLevels).default('low'),
  GEMINI_REQUEST_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .max(120000)
    .default(25000),
  GEMINI_MAX_RETRIES: z.coerce.number().int().min(0).max(4).default(2),
  GEMINI_EMBEDDING_MODEL: z
    .string()
    .trim()
    .min(1)
    .default('gemini-embedding-2'),
  GEMINI_EMBEDDING_DIMENSIONS: z.coerce
    .number()
    .int()
    .min(128)
    .max(3072)
    .default(768),
  SUPABASE_URL: z.string().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  SUPABASE_REQUEST_TIMEOUT_MS: z.coerce
    .number()
    .int()
    .min(1000)
    .max(60000)
    .default(10000),
});

export interface GeminiConfig {
  apiKey?: string;
  model: string;
  thinkingLevel: GeminiThinkingLevel;
  requestTimeoutMs: number;
  maxRetries: number;
  embeddingModel: string;
  embeddingDimensions: number;
}

export interface SupabaseConfig {
  url?: string;
  serviceRoleKey?: string;
  requestTimeoutMs: number;
}

export interface AppConfig {
  nodeEnv: (typeof nodeEnvs)[number];
  port: number;
  corsAllowedOrigins: string[];
  requestBodyLimit: string;
  logLevel: (typeof logLevels)[number];
  appUrl?: string;
  apiVersion: string;
  session: SessionManagerConfig;
  conversation: ConversationLimits;
  tokenBudget: TokenBudgetConfig;
  rateLimit: {
    windowMs: number;
    maxRequests: number;
    authMaxRequests: number;
    chatMaxRequests: number;
  };
  gemini: GeminiConfig;
  supabase: SupabaseConfig;
}

export class ConfigValidationError extends Error {
  public readonly issues: Array<{ path: string; message: string }>;

  constructor(issues: Array<{ path: string; message: string }>) {
    const summary = issues.map((i) => `${i.path}: ${i.message}`).join('; ');
    super(`Invalid environment configuration: ${summary}`);
    this.name = 'ConfigValidationError';
    this.issues = issues;
  }
}

function parseOriginList(raw: string, appUrl?: string): string[] {
  const candidates = [
    ...raw.split(',').map((item) => item.trim()),
    ...(appUrl ? [appUrl.trim()] : []),
  ].filter(Boolean);

  const normalized = new Set<string>();
  const invalid: Array<{ path: string; message: string }> = [];

  for (const candidate of candidates) {
    if (candidate === '*') {
      invalid.push({
        path: 'CORS_ALLOWED_ORIGINS',
        message: 'Wildcard "*" is not permitted in CORS_ALLOWED_ORIGINS',
      });
      continue;
    }

    try {
      const parsed = new URL(candidate);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        invalid.push({
          path: 'CORS_ALLOWED_ORIGINS',
          message: `Unsupported origin protocol in "${candidate}"`,
        });
        continue;
      }
      normalized.add(parsed.origin);
    } catch {
      invalid.push({
        path: 'CORS_ALLOWED_ORIGINS',
        message: `Invalid origin URL "${candidate}"`,
      });
    }
  }

  if (invalid.length > 0) {
    throw new ConfigValidationError(invalid);
  }

  return Array.from(normalized);
}

/**
 * Validates and normalises server environment variables.
 * Private secrets (e.g., GEMINI_API_KEY, future Supabase service-role keys)
 * remain strictly backend-only and are never exposed to the browser.
 */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = envSchema.safeParse({
    NODE_ENV: env.NODE_ENV,
    PORT: env.PORT,
    CORS_ALLOWED_ORIGINS: env.CORS_ALLOWED_ORIGINS,
    REQUEST_BODY_LIMIT: env.REQUEST_BODY_LIMIT,
    LOG_LEVEL: env.LOG_LEVEL,
    APP_URL: env.APP_URL || undefined,
    API_VERSION: env.API_VERSION || undefined,
    SESSION_IDLE_TIMEOUT_MS: env.SESSION_IDLE_TIMEOUT_MS,
    SESSION_ABSOLUTE_TIMEOUT_MS: env.SESSION_ABSOLUTE_TIMEOUT_MS,
    SESSION_MAX_ACTIVE: env.SESSION_MAX_ACTIVE,
    SESSION_CLEANUP_INTERVAL_MS: env.SESSION_CLEANUP_INTERVAL_MS,
    SESSION_MAX_CONVERSATIONS: env.SESSION_MAX_CONVERSATIONS,
    CONVERSATION_MAX_MESSAGES: env.CONVERSATION_MAX_MESSAGES,
    MESSAGE_MAX_CHARS: env.MESSAGE_MAX_CHARS,
    CONTEXT_MAX_TOKENS: env.CONTEXT_MAX_TOKENS,
    CONTEXT_SYSTEM_RESERVE_TOKENS: env.CONTEXT_SYSTEM_RESERVE_TOKENS,
    CONTEXT_RESPONSE_RESERVE_TOKENS: env.CONTEXT_RESPONSE_RESERVE_TOKENS,
    CONTEXT_ROLLOVER_TRIGGER_RATIO: env.CONTEXT_ROLLOVER_TRIGGER_RATIO,
    CONTEXT_RECENT_MESSAGE_COUNT: env.CONTEXT_RECENT_MESSAGE_COUNT,
    RATE_LIMIT_WINDOW_MS: env.RATE_LIMIT_WINDOW_MS,
    RATE_LIMIT_MAX_REQUESTS: env.RATE_LIMIT_MAX_REQUESTS,
    RATE_LIMIT_AUTH_MAX_REQUESTS: env.RATE_LIMIT_AUTH_MAX_REQUESTS,
    RATE_LIMIT_CHAT_MAX_REQUESTS: env.RATE_LIMIT_CHAT_MAX_REQUESTS,
    GEMINI_API_KEY: env.GEMINI_API_KEY || undefined,
    GEMINI_MODEL: env.GEMINI_MODEL || undefined,
    GEMINI_THINKING_LEVEL: env.GEMINI_THINKING_LEVEL || undefined,
    GEMINI_REQUEST_TIMEOUT_MS: env.GEMINI_REQUEST_TIMEOUT_MS,
    GEMINI_MAX_RETRIES: env.GEMINI_MAX_RETRIES,
    GEMINI_EMBEDDING_MODEL: env.GEMINI_EMBEDDING_MODEL || undefined,
    GEMINI_EMBEDDING_DIMENSIONS: env.GEMINI_EMBEDDING_DIMENSIONS,
    SUPABASE_URL: env.SUPABASE_URL || undefined,
    SUPABASE_SERVICE_ROLE_KEY: env.SUPABASE_SERVICE_ROLE_KEY || undefined,
    SUPABASE_REQUEST_TIMEOUT_MS: env.SUPABASE_REQUEST_TIMEOUT_MS,
  });

  if (!parsed.success) {
    const issues = parsed.error.issues.map((issue) => ({
      path: issue.path.join('.') || 'env',
      message: issue.message,
    }));
    throw new ConfigValidationError(issues);
  }

  const invariantIssues: Array<{ path: string; message: string }> = [];
  if (
    parsed.data.SESSION_IDLE_TIMEOUT_MS >
    parsed.data.SESSION_ABSOLUTE_TIMEOUT_MS
  ) {
    invariantIssues.push({
      path: 'SESSION_IDLE_TIMEOUT_MS',
      message: 'Cannot exceed SESSION_ABSOLUTE_TIMEOUT_MS',
    });
  }
  if (
    parsed.data.CONTEXT_SYSTEM_RESERVE_TOKENS +
      parsed.data.CONTEXT_RESPONSE_RESERVE_TOKENS >=
    parsed.data.CONTEXT_MAX_TOKENS
  ) {
    invariantIssues.push({
      path: 'CONTEXT_MAX_TOKENS',
      message:
        'Must be greater than the sum of system and response token reserves',
    });
  }
  if (invariantIssues.length > 0) {
    throw new ConfigValidationError(invariantIssues);
  }

  // Only include APP_URL in CORS allowlist when it is a real http/https URL
  // (ignore placeholder strings such as "MY_APP_URL" from .env.example).
  let validAppUrl: string | undefined;
  if (parsed.data.APP_URL) {
    try {
      const candidate = new URL(parsed.data.APP_URL);
      if (candidate.protocol === 'http:' || candidate.protocol === 'https:') {
        validAppUrl = candidate.origin;
      }
    } catch {
      validAppUrl = undefined;
    }
  }

  const corsAllowedOrigins = parseOriginList(
    parsed.data.CORS_ALLOWED_ORIGINS,
    validAppUrl,
  );

  // Validate SUPABASE_URL if supplied and not a placeholder from .env.example.
  let validSupabaseUrl: string | undefined;
  const rawSupabaseUrl = parsed.data.SUPABASE_URL?.trim();
  if (rawSupabaseUrl && rawSupabaseUrl !== 'MY_SUPABASE_URL') {
    try {
      const candidate = new URL(rawSupabaseUrl);
      if (candidate.protocol !== 'http:' && candidate.protocol !== 'https:') {
        throw new Error('Unsupported protocol');
      }
      validSupabaseUrl = candidate.origin;
    } catch {
      throw new ConfigValidationError([
        {
          path: 'SUPABASE_URL',
          message: 'Must be a valid http:// or https:// project URL',
        },
      ]);
    }
  }

  const rawServiceRoleKey = parsed.data.SUPABASE_SERVICE_ROLE_KEY?.trim();
  const validServiceRoleKey =
    rawServiceRoleKey && rawServiceRoleKey !== 'MY_SUPABASE_SERVICE_ROLE_KEY'
      ? rawServiceRoleKey
      : undefined;

  return {
    nodeEnv: parsed.data.NODE_ENV,
    port: parsed.data.PORT,
    corsAllowedOrigins,
    requestBodyLimit: parsed.data.REQUEST_BODY_LIMIT,
    logLevel: parsed.data.LOG_LEVEL,
    appUrl: validAppUrl,
    apiVersion: parsed.data.API_VERSION,
    session: {
      idleTimeoutMs: parsed.data.SESSION_IDLE_TIMEOUT_MS,
      absoluteTimeoutMs: parsed.data.SESSION_ABSOLUTE_TIMEOUT_MS,
      maxActiveSessions: parsed.data.SESSION_MAX_ACTIVE,
      cleanupIntervalMs: parsed.data.SESSION_CLEANUP_INTERVAL_MS,
    },
    conversation: {
      maxConversationsPerSession: parsed.data.SESSION_MAX_CONVERSATIONS,
      maxMessagesPerConversation: parsed.data.CONVERSATION_MAX_MESSAGES,
      maxMessageChars: parsed.data.MESSAGE_MAX_CHARS,
    },
    tokenBudget: {
      maxContextTokens: parsed.data.CONTEXT_MAX_TOKENS,
      systemPromptReserveTokens: parsed.data.CONTEXT_SYSTEM_RESERVE_TOKENS,
      responseReserveTokens: parsed.data.CONTEXT_RESPONSE_RESERVE_TOKENS,
      rolloverTriggerRatio: parsed.data.CONTEXT_ROLLOVER_TRIGGER_RATIO,
      recentMessageCount: parsed.data.CONTEXT_RECENT_MESSAGE_COUNT,
    },
    rateLimit: {
      windowMs: parsed.data.RATE_LIMIT_WINDOW_MS,
      maxRequests: parsed.data.RATE_LIMIT_MAX_REQUESTS,
      authMaxRequests: parsed.data.RATE_LIMIT_AUTH_MAX_REQUESTS,
      chatMaxRequests: parsed.data.RATE_LIMIT_CHAT_MAX_REQUESTS,
    },
    gemini: {
      apiKey:
        parsed.data.GEMINI_API_KEY &&
        parsed.data.GEMINI_API_KEY.trim() !== 'MY_GEMINI_API_KEY'
          ? parsed.data.GEMINI_API_KEY.trim()
          : undefined,
      model: parsed.data.GEMINI_MODEL,
      thinkingLevel: parsed.data.GEMINI_THINKING_LEVEL,
      requestTimeoutMs: parsed.data.GEMINI_REQUEST_TIMEOUT_MS,
      maxRetries: parsed.data.GEMINI_MAX_RETRIES,
      embeddingModel: parsed.data.GEMINI_EMBEDDING_MODEL,
      embeddingDimensions: parsed.data.GEMINI_EMBEDDING_DIMENSIONS,
    },
    supabase: {
      url: validSupabaseUrl,
      serviceRoleKey: validServiceRoleKey,
      requestTimeoutMs: parsed.data.SUPABASE_REQUEST_TIMEOUT_MS,
    },
  };
}
