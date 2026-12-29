export type PiiKind =
  'email' | 'phone' | 'national_id' | 'payment_card' | 'secret_token';

export interface PiiRedactionResult {
  redactedText: string;
  redactedCount: number;
  kindsDetected: PiiKind[];
}

export interface RedactPiiOptions {
  /**
   * When true, fictional public institutional contacts ending in @northstar.edu
   * (e.g. academic.office@northstar.edu) are preserved in assistant answers
   * while personal emails (gmail, yahoo, outlook, etc.) are redacted.
   */
  allowInstitutionalEmails?: boolean;
}

const SECRET_TOKEN_PATTERN =
  /\b(?:AIza[0-9A-Za-z_-]{20,}|sk-[0-9A-Za-z_-]{20,}|ghp_[0-9A-Za-z]{20,}|eyJ[0-9A-Za-z_-]{15,}\.[0-9A-Za-z_-]{15,}\.[0-9A-Za-z_-]{10,}|Bearer\s+[0-9A-Za-z._-]{16,})\b/gi;

const ENV_SECRET_ASSIGN_PATTERN =
  /\b(?:GEMINI_API_KEY|SUPABASE_SERVICE_ROLE_KEY|SUPABASE_ANON_KEY|API_KEY|SECRET_KEY|DATABASE_URL|ACCESS_TOKEN|PASSWORD)\s*[:=]\s*[^\s,;]{6,}/gi;

const EMAIL_PATTERN = /\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g;

// Matches common 10–13 digit personal phone numbers with optional +country code and separators,
// avoiding ISO dates (2026-08-21) and short academic codes.
const PHONE_PATTERN =
  /(?<![A-Za-z0-9-])(?:\+?\d{1,3}[\s.-]?)?(?:\(\d{3}\)|\d{3})[\s.-]\d{3}[\s.-]\d{4}(?![A-Za-z0-9-])|(?<![A-Za-z0-9-])(?:\+\d{1,3}[\s-]?)?[6-9]\d{9}(?![A-Za-z0-9-])/g;

// Matches SSN-like (123-45-6789) and Aadhaar-like (1234 5678 9012) national ID formats.
const NATIONAL_ID_PATTERN =
  /(?<![A-Za-z0-9-])(?:\d{3}-\d{2}-\d{4}|\d{4}[\s-]\d{4}[\s-]\d{4})(?![A-Za-z0-9-])/g;

// Matches 13–19 digit payment card sequences with optional spaces or dashes.
const PAYMENT_CARD_PATTERN =
  /(?<![A-Za-z0-9-])(?:\d{4}[\s-]){3}\d{1,4}(?![A-Za-z0-9-])/g;

const INSTITUTIONAL_EMAIL_ALLOWLIST = new Set([
  'academic.office@northstar.edu',
  'student.affairs@northstar.edu',
  'exams@northstar.edu',
  'library@northstar.edu',
  'helpdesk@northstar.edu',
]);

/**
 * Detects and redacts PII and credential tokens from untrusted text while
 * preserving campus academic codes (CSE101, EXAM-ATT-001, NIT-HBK-2026-01),
 * ISO dates (2026-08-21), and optional approved institutional office contacts.
 */
export function detectAndRedactPii(
  input: string,
  options: RedactPiiOptions = {},
): PiiRedactionResult {
  if (!input) {
    return { redactedText: input, redactedCount: 0, kindsDetected: [] };
  }

  let text = input;
  let redactedCount = 0;
  const detected = new Set<PiiKind>();

  const replaceWith = (
    pattern: RegExp,
    replacement: string,
    kind: PiiKind,
  ): void => {
    text = text.replace(pattern, () => {
      redactedCount += 1;
      detected.add(kind);
      return replacement;
    });
  };

  replaceWith(SECRET_TOKEN_PATTERN, '[REDACTED_SECRET]', 'secret_token');
  replaceWith(ENV_SECRET_ASSIGN_PATTERN, '[REDACTED_SECRET]', 'secret_token');
  replaceWith(PAYMENT_CARD_PATTERN, '[REDACTED_CARD]', 'payment_card');
  replaceWith(NATIONAL_ID_PATTERN, '[REDACTED_ID]', 'national_id');

  text = text.replace(EMAIL_PATTERN, (match) => {
    if (
      options.allowInstitutionalEmails &&
      INSTITUTIONAL_EMAIL_ALLOWLIST.has(match.toLowerCase())
    ) {
      return match;
    }
    redactedCount += 1;
    detected.add('email');
    return '[REDACTED_EMAIL]';
  });

  replaceWith(PHONE_PATTERN, '[REDACTED_PHONE]', 'phone');

  return {
    redactedText: text,
    redactedCount,
    kindsDetected: Array.from(detected),
  };
}

/**
 * Deeply redacts PII and secret strings inside structured audit metadata.
 */
export function redactPiiInMetadata(
  metadata?: Record<string, string | number | boolean>,
): Record<string, string | number | boolean> | undefined {
  if (!metadata) return undefined;
  const cleaned: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(metadata)) {
    if (typeof value === 'string') {
      cleaned[key] = detectAndRedactPii(value).redactedText;
    } else {
      cleaned[key] = value;
    }
  }
  return cleaned;
}
