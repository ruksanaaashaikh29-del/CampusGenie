import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { SecurityAuditLogger } from '../services/guardrails/securityAuditLogger.js';
import { TooManyRequestsError } from '../utils/errors.js';

export interface RateLimiterOptions {
  windowMs: number;
  maxRequests: number;
  /** Optional prefix to isolate route-specific counters (e.g., 'auth'). */
  scope?: string;
  /** Maximum tracked client keys to prevent memory exhaustion. */
  maxEntries?: number;
  /** Paths relative to the router mount that bypass rate limiting (e.g., ['/health']). */
  skipPaths?: ReadonlyArray<string>;
  auditLogger?: SecurityAuditLogger;
  now?: () => number;
}

interface BucketEntry {
  count: number;
  resetAt: number;
}

/**
 * In-memory fixed-window rate limiter with bounded storage and standard
 * X-RateLimit-* / Retry-After headers. Designed as a single-instance Stage 04
 * baseline; multi-instance production deployments should back limits with a
 * shared store if horizontal scaling is introduced.
 */
export function createRateLimiter(options: RateLimiterOptions): RequestHandler {
  const windowMs = Math.max(1000, options.windowMs);
  const maxRequests = Math.max(1, options.maxRequests);
  const maxEntries = Math.max(50, options.maxEntries ?? 5000);
  const scope = options.scope ?? 'api';
  const skipSet = new Set(options.skipPaths ?? []);
  const now = options.now ?? (() => Date.now());
  const buckets = new Map<string, BucketEntry>();

  const sweep = (currentTime: number): void => {
    for (const [key, entry] of buckets.entries()) {
      if (entry.resetAt <= currentTime) {
        buckets.delete(key);
      }
    }
  };

  const cleanupTimer = setInterval(
    () => sweep(now()),
    Math.min(windowMs, 60000),
  );
  cleanupTimer.unref?.();

  return (req: Request, res: Response, next: NextFunction): void => {
    if (skipSet.has(req.path)) {
      next();
      return;
    }

    const currentTime = now();
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${scope}:${clientIp}`;

    let entry = buckets.get(key);
    if (!entry || entry.resetAt <= currentTime) {
      if (buckets.size >= maxEntries) {
        sweep(currentTime);
        if (buckets.size >= maxEntries) {
          const oldestKey = buckets.keys().next().value;
          if (oldestKey !== undefined) {
            buckets.delete(oldestKey);
          }
        }
      }
      entry = {
        count: 0,
        resetAt: currentTime + windowMs,
      };
      buckets.set(key, entry);
    }

    entry.count += 1;
    const remaining = Math.max(0, maxRequests - entry.count);
    const resetSeconds = Math.ceil((entry.resetAt - currentTime) / 1000);

    res.setHeader('X-RateLimit-Limit', String(maxRequests));
    res.setHeader('X-RateLimit-Remaining', String(remaining));
    res.setHeader('X-RateLimit-Reset', String(Math.ceil(entry.resetAt / 1000)));

    if (entry.count > maxRequests) {
      const retryAfter = Math.max(1, resetSeconds);
      res.setHeader('Retry-After', String(retryAfter));
      options.auditLogger?.record(
        'rate_limit_exceeded',
        `Rate limit exceeded for scope "${scope}"`,
        {
          requestId:
            typeof res.locals.requestId === 'string'
              ? res.locals.requestId
              : undefined,
          route: req.path,
          method: req.method,
          metadata: {
            scope,
            limit: maxRequests,
            windowMs,
          },
        },
      );
      next(new TooManyRequestsError(retryAfter));
      return;
    }

    next();
  };
}
