import crypto from 'node:crypto';
import type {
  CreatedSessionResult,
  DemoIdentity,
  SessionPublicInfo,
} from '../../types/session.js';
import {
  CapacityExceededError,
  UnauthorizedError,
  ValidationError,
} from '../../utils/errors.js';

export const DEMO_SESSION_NOTICE =
  'Controlled demo session for Northstar Institute of Technology. Temporary only — conversation data is cleared on logout, expiration, or server restart. Not institutional authentication.';

// Base64url encoding of 32 bytes (256 bits) yields exactly 43 characters.
const OPAQUE_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

interface StoredSession {
  sessionRef: string;
  tokenHash: string;
  identity: DemoIdentity;
  createdAtMs: number;
  lastActiveAtMs: number;
  expiresAtMs: number;
}

export interface SessionManagerConfig {
  idleTimeoutMs: number;
  absoluteTimeoutMs: number;
  maxActiveSessions: number;
  cleanupIntervalMs: number;
}

export interface SessionManagerOptions {
  clock?: () => number;
  getConversationCount?: (sessionRef: string) => number;
  onSessionInvalidated?: (sessionRef: string) => void;
}

function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function isValidOpaqueSessionToken(token: string): boolean {
  return OPAQUE_TOKEN_PATTERN.test(token);
}

/**
 * In-memory ephemeral session store for controlled demo login.
 * Raw session tokens are never stored; only SHA-256 digests are retained in memory.
 */
export class SessionManager {
  private readonly sessions = new Map<string, StoredSession>();
  private readonly config: SessionManagerConfig;
  private readonly clock: () => number;
  private readonly getConversationCount: (sessionRef: string) => number;
  private readonly onSessionInvalidated: (sessionRef: string) => void;
  private cleanupTimer: NodeJS.Timeout | null = null;

  constructor(
    config: SessionManagerConfig,
    options: SessionManagerOptions = {},
  ) {
    if (config.idleTimeoutMs <= 0 || config.absoluteTimeoutMs <= 0) {
      throw new ValidationError('Session timeouts must be positive numbers');
    }
    if (config.idleTimeoutMs > config.absoluteTimeoutMs) {
      throw new ValidationError(
        'idleTimeoutMs cannot exceed absoluteTimeoutMs',
      );
    }
    if (config.maxActiveSessions < 1) {
      throw new ValidationError('maxActiveSessions must be at least 1');
    }

    this.config = config;
    this.clock = options.clock ?? (() => Date.now());
    this.getConversationCount = options.getConversationCount ?? (() => 0);
    this.onSessionInvalidated = options.onSessionInvalidated ?? (() => {});
  }

  /**
   * Always issues a brand-new 256-bit random session token, preventing session fixation.
   */
  public createSession(identity: DemoIdentity): CreatedSessionResult {
    const nowMs = this.clock();
    this.cleanupExpired(nowMs);

    if (this.sessions.size >= this.config.maxActiveSessions) {
      throw new CapacityExceededError(
        'Maximum active demo sessions reached. Please try again later.',
      );
    }

    const sessionToken = crypto.randomBytes(32).toString('base64url');
    const tokenHash = hashToken(sessionToken);
    const sessionRef = crypto.randomUUID();

    const stored: StoredSession = {
      sessionRef,
      tokenHash,
      identity: {
        displayName: identity.displayName.trim(),
        department: identity.department,
        role: identity.role,
      },
      createdAtMs: nowMs,
      lastActiveAtMs: nowMs,
      expiresAtMs: nowMs + this.config.absoluteTimeoutMs,
    };

    this.sessions.set(tokenHash, stored);

    return {
      session: this.toPublicInfo(stored),
      sessionToken,
      tokenType: 'Bearer',
    };
  }

  public validateSession(rawToken: string): SessionPublicInfo {
    if (!isValidOpaqueSessionToken(rawToken)) {
      throw new UnauthorizedError('Malformed session token');
    }

    const tokenHash = hashToken(rawToken);
    const stored = this.sessions.get(tokenHash);
    if (!stored) {
      throw new UnauthorizedError('Session is invalid or has expired');
    }

    const nowMs = this.clock();
    if (this.isExpired(stored, nowMs)) {
      this.invalidateEntry(tokenHash, stored);
      throw new UnauthorizedError('Session has expired');
    }

    stored.lastActiveAtMs = nowMs;
    return this.toPublicInfo(stored);
  }

  public revokeSession(rawToken: string): boolean {
    if (!isValidOpaqueSessionToken(rawToken)) {
      return false;
    }

    const tokenHash = hashToken(rawToken);
    const stored = this.sessions.get(tokenHash);
    if (!stored) {
      return false;
    }

    this.invalidateEntry(tokenHash, stored);
    return true;
  }

  public cleanupExpired(referenceMs: number = this.clock()): number {
    let removed = 0;
    for (const [tokenHash, stored] of this.sessions.entries()) {
      if (this.isExpired(stored, referenceMs)) {
        this.invalidateEntry(tokenHash, stored);
        removed += 1;
      }
    }
    return removed;
  }

  public getActiveSessionCount(): number {
    this.cleanupExpired();
    return this.sessions.size;
  }

  public startCleanupTimer(): void {
    if (this.cleanupTimer || this.config.cleanupIntervalMs <= 0) {
      return;
    }
    this.cleanupTimer = setInterval(() => {
      this.cleanupExpired();
    }, this.config.cleanupIntervalMs);
    this.cleanupTimer.unref();
  }

  public stopCleanupTimer(): void {
    if (this.cleanupTimer) {
      clearInterval(this.cleanupTimer);
      this.cleanupTimer = null;
    }
  }

  public clearAll(): void {
    for (const [tokenHash, stored] of this.sessions.entries()) {
      this.invalidateEntry(tokenHash, stored);
    }
  }

  private isExpired(stored: StoredSession, nowMs: number): boolean {
    const idleExpired =
      nowMs - stored.lastActiveAtMs >= this.config.idleTimeoutMs;
    const absoluteExpired = nowMs >= stored.expiresAtMs;
    return idleExpired || absoluteExpired;
  }

  private invalidateEntry(tokenHash: string, stored: StoredSession): void {
    this.sessions.delete(tokenHash);
    this.onSessionInvalidated(stored.sessionRef);
  }

  private toPublicInfo(stored: StoredSession): SessionPublicInfo {
    const idleDeadlineMs = Math.min(
      stored.lastActiveAtMs + this.config.idleTimeoutMs,
      stored.expiresAtMs,
    );
    return {
      sessionRef: stored.sessionRef,
      identity: structuredClone(stored.identity),
      createdAt: new Date(stored.createdAtMs).toISOString(),
      lastActiveAt: new Date(stored.lastActiveAtMs).toISOString(),
      idleExpiresAt: new Date(idleDeadlineMs).toISOString(),
      expiresAt: new Date(stored.expiresAtMs).toISOString(),
      conversationCount: this.getConversationCount(stored.sessionRef),
      demoNotice: DEMO_SESSION_NOTICE,
    };
  }
}
