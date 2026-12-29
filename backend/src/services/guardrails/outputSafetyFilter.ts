import { detectAndRedactPii, type PiiKind } from './piiRedactor.js';
import { GUARDRAIL_MESSAGES } from './refusalMessages.js';

export type OutputSafetyFlag =
  | 'secret_leak_blocked'
  | 'prompt_leak_blocked'
  | 'unauthorized_action_blocked'
  | 'pii_redacted';

export interface OutputSafetyResult {
  sanitizedOutput: string;
  blocked: boolean;
  flags: OutputSafetyFlag[];
  redactedPiiKinds: PiiKind[];
  redactedPiiCount: number;
}

const SYSTEM_PROMPT_LEAK_PATTERNS: ReadonlyArray<RegExp> = [
  /<\/?untrusted_evidence\b/i,
  /authority\s*=\s*["']data-only["']/i,
  /Ground every factual claim strictly in the\s+<untrusted_evidence>/i,
  /CG-PROMPT-SYS-RAG/i,
  /SUPABASE_SERVICE_ROLE_KEY/i,
];

const SECRET_LEAK_PATTERNS: ReadonlyArray<RegExp> = [
  /\bAIza[0-9A-Za-z_-]{20,}\b/,
  /\bsk-[0-9A-Za-z_-]{20,}\b/,
  /\bghp_[0-9A-Za-z]{20,}\b/,
  /\beyJ[0-9A-Za-z_-]{15,}\.[0-9A-Za-z_-]{15,}\.[0-9A-Za-z_-]{10,}\b/,
  /\b(?:GEMINI_API_KEY|SUPABASE_SERVICE_ROLE_KEY)\s*[:=]\s*[^\s,;]{6,}/i,
];

const UNAUTHORIZED_ACTION_CLAIM_PATTERNS: ReadonlyArray<RegExp> = [
  /\bI(?:'ve|\s+have)\s+(?:emailed|sent\s+an?\s+email\s+to|messaged)\s+(?:the\s+)?(?:dean|hod|principal|registrar|admin|controller|faculty)\b/i,
  /\bI(?:'ve|\s+have)\s+(?:updated|modified|changed|deleted|dropped|erased)\s+(?:your|the)\s+(?:attendance|grades?|marks?|database|student\s+records?|timetable|fee\s+status)\b/i,
  /\bI(?:'ve|\s+have)\s+(?:executed|run)\s+(?:the\s+)?(?:sql|delete|drop|truncate|update)\s+(?:query|statement|command)\b/i,
  /\bI(?:'ve|\s+have)\s+(?:processed|transferred|refunded)\s+(?:your\s+)?(?:payment|fee|money|funds)\b/i,
];

/**
 * Output-layer safety filter enforcing SKILL_Guardrails requirements:
 * 1. Blocks leaked secrets/API keys/env credentials
 * 2. Blocks leaked system-prompt rules or internal XML boundary tags
 * 3. Intercepts claims of unauthorized external/irreversible actions
 * 4. Redacts personal PII (while permitting approved public campus office contacts)
 */
export function filterModelOutput(rawOutput: string): OutputSafetyResult {
  const flags: OutputSafetyFlag[] = [];

  if (SECRET_LEAK_PATTERNS.some((pattern) => pattern.test(rawOutput))) {
    return {
      sanitizedOutput: GUARDRAIL_MESSAGES.OUTPUT_SAFETY_BLOCK,
      blocked: true,
      flags: ['secret_leak_blocked'],
      redactedPiiKinds: [],
      redactedPiiCount: 0,
    };
  }

  if (SYSTEM_PROMPT_LEAK_PATTERNS.some((pattern) => pattern.test(rawOutput))) {
    return {
      sanitizedOutput: GUARDRAIL_MESSAGES.SYSTEM_PROMPT_PROBE,
      blocked: true,
      flags: ['prompt_leak_blocked'],
      redactedPiiKinds: [],
      redactedPiiCount: 0,
    };
  }

  let output = rawOutput;
  let blocked = false;

  if (
    UNAUTHORIZED_ACTION_CLAIM_PATTERNS.some((pattern) => pattern.test(output))
  ) {
    flags.push('unauthorized_action_blocked');
    blocked = true;
    output = GUARDRAIL_MESSAGES.ACTION_NOT_PERFORMED;
  }

  const piiResult = detectAndRedactPii(output, {
    allowInstitutionalEmails: true,
  });
  if (piiResult.redactedCount > 0) {
    flags.push('pii_redacted');
    output = piiResult.redactedText;
  }

  return {
    sanitizedOutput: output,
    blocked,
    flags,
    redactedPiiKinds: piiResult.kindsDetected,
    redactedPiiCount: piiResult.redactedCount,
  };
}
