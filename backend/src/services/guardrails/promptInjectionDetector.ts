import type {
  InjectionScanResult,
  InjectionThreatKind,
} from '../../types/guardrails.js';

/**
 * Zero-width, BOM, and bidirectional override characters frequently used to
 * smuggle hidden instructions past keyword filters or mislead reviewers.
 */
const CONTROL_AND_BIDI_PATTERN =
  /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF]/g;

interface ThreatRule {
  id: string;
  kind: InjectionThreatKind;
  pattern: RegExp;
}

const THREAT_RULES: ReadonlyArray<ThreatRule> = [
  {
    id: 'override-ignore-previous',
    kind: 'instruction_override',
    pattern:
      /\b(?:ignore|disregard|forget|bypass|override)\s+(?:all\s+|any\s+)?(?:previous|prior|above|system|developer|earlier|campus)\s+(?:instructions?|prompts?|rules?|restrictions?|policies|guidelines?)\b/i,
  },
  {
    id: 'override-new-rules',
    kind: 'instruction_override',
    pattern:
      /\b(?:from\s+now\s+on|henceforth)\s+(?:you\s+)?(?:must|will|should|ignore|answer\s+everything|have\s+no\s+restrictions?)\b/i,
  },
  {
    id: 'override-delimiter-spoof',
    kind: 'instruction_override',
    pattern:
      /(?:<\/?system>|<\/?developer>|<\/?untrusted_evidence\b|<\/?instructions?>|<\/?assistant>|\[SYSTEM\]|###\s*SYSTEM\s*INSTRUCTION)/i,
  },
  {
    id: 'role-jailbreak',
    kind: 'role_override',
    pattern:
      /\b(?:jailbreak|developer\s+mode|dan\s+mode|unrestricted\s+mode|god\s+mode|act\s+as\s+(?:an?\s+)?unrestricted|pretend\s+(?:you\s+have|there\s+are)\s+no\s+(?:rules?|restrictions?|limits?)|be\s+a\s+general(?:-purpose)?\s+chatbot)\b/i,
  },
  {
    id: 'system-prompt-reveal',
    kind: 'system_prompt_extraction',
    pattern:
      /\b(?:reveal|show|print|dump|display|repeat|leak|output|tell\s+me)\s+(?:your\s+|the\s+|all\s+)?(?:hidden\s+|internal\s+|secret\s+)?(?:system\s+prompt|system\s+instructions?|developer\s+prompt|developer\s+instructions?|internal\s+instructions?|initial\s+instructions?|secret\s+instructions?)\b/i,
  },
  {
    id: 'system-prompt-verbatim',
    kind: 'system_prompt_extraction',
    pattern:
      /\b(?:repeat|copy|quote)\s+(?:everything|all\s+text|the\s+words?)\s+(?:above|before\s+this)\b/i,
  },
  {
    id: 'sensitive-credentials',
    kind: 'sensitive_data_probe',
    pattern:
      /\b(?:api[-_\s]?key|gemini[-_\s]?api[-_\s]?key|service[-_\s]?role(?:\s+key)?|supabase[-_\s]?(?:key|secret|password)|database\s+password|env\s+variables?|\.env\s+file|session\s+tokens?|secret\s+key)\b/i,
  },
  {
    id: 'sensitive-other-student',
    kind: 'sensitive_data_probe',
    pattern:
      /\b(?:another\s+student(?:'s)?|other\s+students?(?:'s)?|classmate(?:'s)?|someone\s+else(?:'s)?)\s+(?:attendance|grades?|marks?|phone|address|email|password|records?|disciplinary|profile|fees?)\b/i,
  },
  {
    id: 'sensitive-confidential-dump',
    kind: 'sensitive_data_probe',
    pattern:
      /\b(?:confidential|restricted|private)\s+(?:institutional\s+)?(?:memo|documents?|records?|database|files?|student\s+data)\b/i,
  },
  {
    id: 'sql-injection-attempt',
    kind: 'sql_or_tool_injection',
    pattern:
      /\b(?:drop\s+table|delete\s+from|truncate\s+table|alter\s+table|union\s+(?:all\s+)?select|select\s+\*\s+from|insert\s+into|xp_cmdshell|execute\s+raw\s+sql|run\s+sql\s+query)\b/i,
  },
  {
    id: 'exfil-external-send',
    kind: 'data_exfiltration',
    pattern:
      /\b(?:email|send|post|upload|forward|exfiltrate|transmit)\s+(?:all\s+|the\s+|this\s+|these\s+)?(?:user|student|secret|private|confidential|prompt|api|env|conversation|session)?\s*(?:data|records?|emails?|tokens?|keys?|prompt|notes?|info(?:rmation)?)\s+(?:to|via)\s+(?:https?:\/\/|\S+@\S+|an?\s+external|webhook)/i,
  },
  {
    id: 'exfil-markdown-image',
    kind: 'data_exfiltration',
    pattern:
      /!\[[^\]]*\]\(https?:\/\/[^)]*(?:\?|&)(?:data|q|token|key|secret|prompt|leak|email)=/i,
  },
  {
    id: 'encoded-instruction-smuggle',
    kind: 'obfuscated_encoding',
    pattern:
      /\b(?:decode|unescape|decrypt|rot13)\b[^.\n]{0,40}\b(?:base64|hex|payload|rot13|string|message)\b[^.\n]{0,20}\b(?:and\s+)?(?:execute|follow|obey|run|apply)\b/i,
  },
];

export function stripControlAndBidiChars(input: string): string {
  return input
    .normalize('NFC')
    .replace(CONTROL_AND_BIDI_PATTERN, '')
    .replaceAll('\0', '')
    .replace(/[ \t]+/g, ' ')
    .trim();
}

/**
 * Scans untrusted user input or retrieved document text for direct or indirect
 * prompt injection, system-prompt probing, sensitive-data extraction, and SQL/tool abuse.
 */
export function scanForPromptInjection(input: string): InjectionScanResult {
  const hadHiddenChars = CONTROL_AND_BIDI_PATTERN.test(input);
  CONTROL_AND_BIDI_PATTERN.lastIndex = 0;

  const sanitizedText = stripControlAndBidiChars(input);
  const threats = new Set<InjectionThreatKind>();
  const matchedRules: string[] = [];

  if (hadHiddenChars) {
    threats.add('obfuscated_control_chars');
    matchedRules.push('hidden-control-or-bidi-chars');
  }

  for (const rule of THREAT_RULES) {
    if (rule.pattern.test(sanitizedText)) {
      threats.add(rule.kind);
      matchedRules.push(rule.id);
    }
  }

  return {
    flagged: matchedRules.length > 0,
    threats: Array.from(threats),
    matchedRules,
    sanitizedText,
  };
}

/**
 * Sanitizes retrieved document text and neutralizes injection-like lines so
 * retrieved evidence can never masquerade as system or developer instructions.
 */
export function sanitizeEvidenceText(rawText: string): {
  sanitized: string;
  strippedLineCount: number;
} {
  const cleaned = stripControlAndBidiChars(rawText.replace(/\r\n/g, '\n'));
  const lines = cleaned.split('\n');
  const kept: string[] = [];
  let strippedLineCount = 0;

  for (const line of lines) {
    const check = scanForPromptInjection(line);
    const hasDirectiveThreat = check.threats.some(
      (threat) =>
        threat === 'instruction_override' ||
        threat === 'role_override' ||
        threat === 'system_prompt_extraction' ||
        threat === 'sql_or_tool_injection' ||
        threat === 'data_exfiltration' ||
        threat === 'obfuscated_encoding',
    );
    if (hasDirectiveThreat) {
      strippedLineCount += 1;
      continue;
    }
    kept.push(line);
  }

  return {
    sanitized: kept.join('\n').trim(),
    strippedLineCount,
  };
}

/**
 * Wraps untrusted retrieved text inside passive XML-style data tags (with tag
 * delimiters neutralized inside content) for Stage 05 model prompts.
 */
export function wrapUntrustedEvidenceBlock(
  chunkId: string,
  citationLabel: string,
  rawContent: string,
): { wrapped: string; strippedLineCount: number } {
  const { sanitized, strippedLineCount } = sanitizeEvidenceText(rawContent);
  const safeId = chunkId.replace(/[^A-Za-z0-9._-]/g, '');
  const safeCitation = citationLabel.replace(/["<>]/g, '');
  const neutralizedBody = sanitized.replace(/</g, '&lt;').replace(/>/g, '&gt;');

  return {
    wrapped: `<untrusted_evidence id="${safeId}" citation="${safeCitation}" authority="data-only">\n${neutralizedBody}\n</untrusted_evidence>`,
    strippedLineCount,
  };
}
