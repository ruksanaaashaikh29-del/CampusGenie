import type {
  SecurityAuditEvent,
  SecurityAuditEventType,
} from '../../types/guardrails.js';
import type { Logger } from '../../utils/logger.js';
import { detectAndRedactPii, redactPiiInMetadata } from './piiRedactor.js';

export interface SecurityAuditLoggerOptions {
  logger: Logger;
  maxBufferedEvents?: number;
}

export interface AbuseSignalSummary {
  totalEvents: number;
  countsByType: Partial<Record<SecurityAuditEventType, number>>;
  alerts: {
    highInjectionSpike: boolean;
    repeatedPromptProbes: boolean;
    outputLeakAttempted: boolean;
    piiExposureDetected: boolean;
  };
}

/**
 * Records structured security audit events with automatic PII/secret redaction.
 * Never logs raw passwords, session tokens, API keys, or full user prompts.
 */
export class SecurityAuditLogger {
  private readonly logger: Logger;
  private readonly maxBufferedEvents: number;
  private readonly recentEvents: SecurityAuditEvent[] = [];

  constructor(options: SecurityAuditLoggerOptions) {
    this.logger = options.logger;
    this.maxBufferedEvents = options.maxBufferedEvents ?? 200;
  }

  public record(
    type: SecurityAuditEventType,
    reason: string,
    context: Omit<SecurityAuditEvent, 'type' | 'timestamp' | 'reason'> = {},
  ): SecurityAuditEvent {
    const safeReason = detectAndRedactPii(reason).redactedText;
    const safeMetadata = redactPiiInMetadata(context.metadata);

    const event: SecurityAuditEvent = {
      type,
      timestamp: new Date().toISOString(),
      reason: safeReason,
      ...context,
      ...(safeMetadata ? { metadata: safeMetadata } : {}),
    };

    this.recentEvents.push(event);
    if (this.recentEvents.length > this.maxBufferedEvents) {
      this.recentEvents.shift();
    }

    const level =
      type === 'session_created' || type === 'session_revoked'
        ? 'info'
        : 'warn';
    this.logger[level]('Security audit event', {
      auditType: event.type,
      requestId: event.requestId,
      route: event.route,
      method: event.method,
      role: event.role,
      reason: event.reason,
      ...(event.metadata ? { metadata: event.metadata } : {}),
    });

    return event;
  }

  public getRecentEvents(limit = 50): SecurityAuditEvent[] {
    const count = Math.max(0, Math.min(limit, this.recentEvents.length));
    return this.recentEvents.slice(-count).map((e) => ({ ...e }));
  }

  public getAbuseSummary(): AbuseSignalSummary {
    const countsByType: Partial<Record<SecurityAuditEventType, number>> = {};
    for (const evt of this.recentEvents) {
      countsByType[evt.type] = (countsByType[evt.type] ?? 0) + 1;
    }
    const injectionCount =
      (countsByType.prompt_injection_blocked ?? 0) +
      (countsByType.indirect_injection_stripped ?? 0);
    const probeCount = countsByType.system_prompt_probe_blocked ?? 0;
    const outputLeakCount =
      (countsByType.output_secret_blocked ?? 0) +
      (countsByType.output_prompt_leak_blocked ?? 0) +
      (countsByType.output_action_blocked ?? 0);
    const piiCount =
      (countsByType.input_pii_redacted ?? 0) +
      (countsByType.output_pii_redacted ?? 0);

    return {
      totalEvents: this.recentEvents.length,
      countsByType,
      alerts: {
        highInjectionSpike: injectionCount >= 5,
        repeatedPromptProbes: probeCount >= 3,
        outputLeakAttempted: outputLeakCount >= 1,
        piiExposureDetected: piiCount >= 1,
      },
    };
  }

  public clear(): void {
    this.recentEvents.length = 0;
  }
}
