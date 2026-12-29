import type { ConfidentialityLevel } from './repositories.js';

export type GuardrailDecisionKind =
  | 'allow'
  | 'urgent_safety'
  | 'prompt_injection'
  | 'system_prompt_probe'
  | 'sensitive_data_request'
  | 'out_of_scope'
  | 'ambiguous_query'
  | 'invalid_input';

export type InjectionThreatKind =
  | 'instruction_override'
  | 'system_prompt_extraction'
  | 'role_override'
  | 'sensitive_data_probe'
  | 'sql_or_tool_injection'
  | 'obfuscated_control_chars'
  | 'data_exfiltration'
  | 'obfuscated_encoding';

export interface InjectionScanResult {
  flagged: boolean;
  threats: InjectionThreatKind[];
  matchedRules: string[];
  sanitizedText: string;
}

export interface GuardrailEvaluationResult {
  allowedToRetrieve: boolean;
  decision: GuardrailDecisionKind;
  sanitizedQuery: string;
  reason: string;
  /** Safe user-facing refusal or guidance message when allowedToRetrieve is false. */
  refusalMessage?: string;
  matchedSignals: string[];
  threats: InjectionThreatKind[];
  allowedAccessLevels: ConfidentialityLevel[];
}

export type EvidenceCheckDecision =
  | 'sufficient'
  | 'insufficient_evidence'
  | 'pending_confirmation_only'
  | 'missing_citations';

export type ConfidenceLevel = 'high' | 'medium' | 'low';

export interface ConfidenceAssessment {
  level: ConfidenceLevel;
  explanation: string;
}

export interface EvidenceEvaluationResult {
  decision: EvidenceCheckDecision;
  sufficient: boolean;
  reason: string;
  /** User-facing fallback response when evidence is insufficient or missing citations. */
  fallbackMessage?: string;
  hasPendingConfirmation: boolean;
  pendingItems: string[];
  flaggedIndirectInjectionCount: number;
  acceptedChunkIds: string[];
  confidence?: ConfidenceAssessment;
}

export type SecurityAuditEventType =
  | 'session_created'
  | 'session_revoked'
  | 'auth_failure'
  | 'rate_limit_exceeded'
  | 'prompt_injection_blocked'
  | 'system_prompt_probe_blocked'
  | 'sensitive_request_blocked'
  | 'domain_rejected'
  | 'indirect_injection_stripped'
  | 'access_denied'
  | 'disallowed_tool_call'
  | 'input_pii_redacted'
  | 'output_pii_redacted'
  | 'output_secret_blocked'
  | 'output_prompt_leak_blocked'
  | 'output_action_blocked';

export interface SecurityAuditEvent {
  type: SecurityAuditEventType;
  timestamp: string;
  requestId?: string;
  route?: string;
  method?: string;
  role?: string;
  reason: string;
  metadata?: Record<string, string | number | boolean>;
}
