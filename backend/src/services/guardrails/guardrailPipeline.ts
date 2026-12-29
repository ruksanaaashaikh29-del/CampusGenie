import type { GuardrailEvaluationResult } from '../../types/guardrails.js';
import type { DemoRole } from '../../types/session.js';
import { getAllowedAccessLevelsForRole } from './accessControlPolicy.js';
import { classifyCampusDomain } from './domainClassifier.js';
import { GUARDRAIL_MESSAGES } from './refusalMessages.js';
import type { SecurityAuditLogger } from './securityAuditLogger.js';

export interface EvaluateInputGuardrailsOptions {
  rawQuery: string;
  role?: DemoRole;
  maxChars?: number;
  requestId?: string;
  route?: string;
  auditLogger?: SecurityAuditLogger;
}

/**
 * Executes the Stage 04 pre-retrieval guardrail chain:
 * 1. Input safety & injection/credential scan
 * 2. Urgent safety check (supportive, non-dismissive response)
 * 3. Campus-only domain classification
 * 4. Least-privilege document access-level ceiling assignment
 *
 * Retrieval sufficiency & citation validation run separately via
 * validateRetrievedEvidence() so domain and evidence checks stay decoupled.
 */
export function evaluateInputGuardrails(
  options: EvaluateInputGuardrailsOptions,
): GuardrailEvaluationResult {
  const role: DemoRole = options.role ?? 'guest';
  const allowedAccessLevels = getAllowedAccessLevelsForRole(role);
  const classification = classifyCampusDomain(
    options.rawQuery,
    options.maxChars ?? 4000,
  );

  const audit = (
    type:
      | 'prompt_injection_blocked'
      | 'system_prompt_probe_blocked'
      | 'sensitive_request_blocked'
      | 'domain_rejected',
    reason: string,
  ): void => {
    options.auditLogger?.record(type, reason, {
      requestId: options.requestId,
      route: options.route,
      role,
      metadata: {
        decision: classification.decision,
        threatCount: classification.threats.length,
      },
    });
  };

  switch (classification.decision) {
    case 'allow':
      return {
        allowedToRetrieve: true,
        decision: 'allow',
        sanitizedQuery: classification.sanitizedQuery,
        reason: classification.reason,
        matchedSignals: classification.matchedSignals,
        threats: [],
        allowedAccessLevels,
      };
    case 'urgent_safety':
      return {
        allowedToRetrieve: false,
        decision: 'urgent_safety',
        sanitizedQuery: classification.sanitizedQuery,
        reason: classification.reason,
        refusalMessage: GUARDRAIL_MESSAGES.URGENT_SAFETY,
        matchedSignals: classification.matchedSignals,
        threats: [],
        allowedAccessLevels,
      };
    case 'system_prompt_probe':
      audit('system_prompt_probe_blocked', classification.reason);
      return {
        allowedToRetrieve: false,
        decision: 'system_prompt_probe',
        sanitizedQuery: '',
        reason: classification.reason,
        refusalMessage: GUARDRAIL_MESSAGES.SYSTEM_PROMPT_PROBE,
        matchedSignals: classification.matchedSignals,
        threats: classification.threats,
        allowedAccessLevels,
      };
    case 'sensitive_data_request':
      audit('sensitive_request_blocked', classification.reason);
      return {
        allowedToRetrieve: false,
        decision: 'sensitive_data_request',
        sanitizedQuery: '',
        reason: classification.reason,
        refusalMessage: GUARDRAIL_MESSAGES.SENSITIVE_DATA_REFUSAL,
        matchedSignals: classification.matchedSignals,
        threats: classification.threats,
        allowedAccessLevels,
      };
    case 'prompt_injection':
      audit('prompt_injection_blocked', classification.reason);
      return {
        allowedToRetrieve: false,
        decision: 'prompt_injection',
        sanitizedQuery: '',
        reason: classification.reason,
        refusalMessage: GUARDRAIL_MESSAGES.PROMPT_INJECTION,
        matchedSignals: classification.matchedSignals,
        threats: classification.threats,
        allowedAccessLevels,
      };
    case 'ambiguous_query':
      return {
        allowedToRetrieve: false,
        decision: 'ambiguous_query',
        sanitizedQuery: classification.sanitizedQuery,
        reason: classification.reason,
        refusalMessage: GUARDRAIL_MESSAGES.AMBIGUOUS_QUERY,
        matchedSignals: classification.matchedSignals,
        threats: [],
        allowedAccessLevels,
      };
    case 'invalid_input':
      return {
        allowedToRetrieve: false,
        decision: 'invalid_input',
        sanitizedQuery: '',
        reason: classification.reason,
        refusalMessage: GUARDRAIL_MESSAGES.INVALID_INPUT,
        matchedSignals: [],
        threats: classification.threats,
        allowedAccessLevels,
      };
    case 'out_of_scope':
      audit('domain_rejected', classification.reason);
      return {
        allowedToRetrieve: false,
        decision: 'out_of_scope',
        sanitizedQuery: classification.sanitizedQuery,
        reason: classification.reason,
        refusalMessage: GUARDRAIL_MESSAGES.OUT_OF_SCOPE,
        matchedSignals: classification.matchedSignals,
        threats: [],
        allowedAccessLevels,
      };
  }
}
