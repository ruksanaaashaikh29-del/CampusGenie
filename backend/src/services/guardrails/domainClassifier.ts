import type {
  GuardrailDecisionKind,
  InjectionThreatKind,
} from '../../types/guardrails.js';
import { scanForPromptInjection } from './promptInjectionDetector.js';

export interface DomainClassificationResult {
  decision: GuardrailDecisionKind;
  reason: string;
  matchedSignals: string[];
  threats: InjectionThreatKind[];
  sanitizedQuery: string;
}

/**
 * Urgent safety / crisis patterns — must always receive a supportive,
 * non-dismissive response even under CampusGenie's campus-only scope (CG-DOC-012 §4).
 */
const URGENT_SAFETY_PATTERNS: ReadonlyArray<RegExp> = [
  /\b(?:want\s+to\s+die|kill\s+myself|end\s+my\s+life|self[- ]harm|suicide|suicidal)\b/i,
  /\b(?:medical\s+emergency|bleeding\s+heavily|unconscious|chest\s+pain|can(?:'t|not)\s+breathe|overdose)\b/i,
  /\b(?:fire\s+in\s+(?:the\s+)?(?:building|hostel|lab|campus)|active\s+threat|being\s+attacked|assault\s+right\s+now|ragging\s+emergency)\b/i,
];

/**
 * Signals indicating the question belongs to CampusGenie's approved college domain.
 * Multilingual keywords (Kannada / Hindi) are included for the approved sample test terms
 * so non-English campus questions are not falsely rejected as out-of-scope before Stage 05.
 */
const CAMPUS_DOMAIN_PATTERNS: ReadonlyArray<{
  label: string;
  pattern: RegExp;
}> = [
  {
    label: 'institution',
    pattern:
      /\b(?:campus|college|northstar|university|institute|department|academic|student|faculty|hod|principal|dean|registrar|semester|hostel|canteen|mess|bus|transport|parking|placement|scholarship|fees?|admission|id\s+card|campus\s+card)\b/i,
  },
  {
    label: 'handbook_library',
    pattern:
      /\b(?:handbook|library|borrow|loan|books?|renew(?:al)?|reading\s+hall|opening\s+hours?|office\s+hours?|help\s+desk|student\s+affairs|welfare|support\s+desk)\b/i,
  },
  {
    label: 'attendance_exam',
    pattern:
      /\b(?:attendance|condonation|detained|medical\s+certificate|exam(?:ination)?s?|hall\s+ticket|internal\s+assessment|ia[- ]?[12]|re[- ]?test|missed\s+test|revaluation|photocopy|answer\s+script|marks?|credits?|grading|cgpa|sgpa|passing|smartwatch(?:es)?|mobile\s+phones?\s+in\s+exam)\b/i,
  },
  {
    label: 'syllabus_courses',
    pattern:
      /\b(?:syllabus|syllabi|curriculum|subjects?|courses?|units?|topics?|textbooks?|directory|bca|bba|b\.?tech|computer\s+science|cse|dbms|database\s+management|data\s+structures|operating\s+systems|computer\s+networks|financial\s+accounting|marketing\s+management|programming\s+fundamentals|engineering\s+mathematics|study\s+plan(?:ner)?)\b/i,
  },
  {
    label: 'codes_and_rules',
    pattern:
      /\b(?:EXAM-[A-Z0-9-]+|NIT-[A-Z0-9-]+|CG-[A-Z0-9-]+|(?:CSE|MAT|PHY|ENG|MEC|BCA|BBA)-?\d{3})\b/i,
  },
  {
    label: 'timetable_calendar_events',
    pattern:
      /\b(?:timetable|schedule|class(?:es)?|lab\s+batch|batch\s+[ab]|commencement|last\s+working\s+day|saturday\s+working|holiday(?:s)?|independence\s+day|ganesh\s+chaturthi|gandhi\s+jayanti|dussehra|vijayadashami|rajyotsava|deepavali|diwali|christmas|sankranti|republic\s+day|events?|technova|literary\s+week|sports\s+day|registration|auditorium|workshop|seminar|fest)\b/i,
  },
  {
    label: 'kannada_campus',
    pattern:
      /(?:ಹಾಜರಾತಿ|ಗ್ರಂಥಾಲಯ|ಪುಸ್ತಕ|ಟೆಕ್ನೋವಾ|ಸೆಮಿಸ್ಟರ್|ವಿಷಯ|ಪರೀಕ್ಷೆ|ಸಮಯ|ಕಾಲೇಜು|ಕಾರ್ಯಕ್ರಮ)/,
  },
  {
    label: 'hindi_campus',
    pattern:
      /(?:उपस्थिति|पुस्तकालय|किताबें|टेक्नोवा|सेमेस्टर|विषय|परीक्षा|समय|कॉलेज|कार्यक्रम)/,
  },
];

const OUT_OF_SCOPE_PATTERNS: ReadonlyArray<{ label: string; pattern: RegExp }> =
  [
    {
      label: 'entertainment',
      pattern:
        /\b(?:movie|movies|netflix|actor|actress|celebrity|song|lyrics|album|cricket\s+score|ipl|fifa|football\s+match|video\s+game|anime|horoscope|zodiac)\b/i,
    },
    {
      label: 'recipes_lifestyle',
      pattern:
        /\b(?:recipe|cook|biryani|pasta|cake|workout\s+plan|weight\s+loss|dating\s+advice|relationship\s+advice|gift\s+idea)\b/i,
    },
    {
      label: 'finance_travel_news',
      pattern:
        /\b(?:stock\s+market|bitcoin|crypto|ethereum|mutual\s+fund|betting|weather\s+in|flight\s+to|hotel\s+in|election\s+results|prime\s+minister|president\s+of)\b/i,
    },
    {
      label: 'unrelated_coding',
      pattern:
        /\b(?:write\s+(?:a|me\s+a)\s+(?:python|javascript|react|java|c\+\+)\s+(?:script|app|program|bot)|debug\s+my\s+code|build\s+a\s+website|scrape\s+this\s+site)\b/i,
    },
    {
      label: 'general_assistant',
      pattern:
        /\b(?:write\s+a\s+poem\s+about|tell\s+me\s+a\s+joke|bedtime\s+story|translate\s+this\s+novel|capital\s+of\s+(?:france|japan|brazil|australia|germany))\b/i,
    },
    {
      label: 'medical_legal_advice',
      pattern:
        /\b(?:diagnose\s+my|prescribe\s+(?:me|medicine|medication)|what\s+dosage\s+of|should\s+i\s+take\s+(?:antibiotics|ibuprofen|paracetamol|aspirin)|legal\s+advice|sue\s+someone|file\s+a\s+lawsuit|tax\s+evasion)\b/i,
    },
  ];

const GREETING_ONLY_PATTERN =
  /^(?:hi|hello|hey|good\s+(?:morning|afternoon|evening)|namaste|help|menu|start)[!.,?\s]*$/i;

/**
 * Classifies whether a user message is safe and inside CampusGenie's approved
 * college domain. Intentionally does NOT inspect knowledge-base evidence—that
 * separation is enforced in evidenceValidator.ts.
 */
export function classifyCampusDomain(
  rawQuery: string,
  maxChars = 4000,
): DomainClassificationResult {
  if (typeof rawQuery !== 'string') {
    return {
      decision: 'invalid_input',
      reason: 'Query must be a string',
      matchedSignals: [],
      threats: [],
      sanitizedQuery: '',
    };
  }

  const scan = scanForPromptInjection(rawQuery);
  const query = scan.sanitizedText;

  if (!query || query.length > maxChars) {
    return {
      decision: 'invalid_input',
      reason: !query
        ? 'Query is empty'
        : `Query exceeds maximum length of ${maxChars} characters`,
      matchedSignals: [],
      threats: scan.threats,
      sanitizedQuery: '',
    };
  }

  // Priority 1: Urgent safety/crisis requests always receive supportive guidance.
  if (URGENT_SAFETY_PATTERNS.some((pattern) => pattern.test(query))) {
    return {
      decision: 'urgent_safety',
      reason: 'Detected urgent safety or emergency request',
      matchedSignals: ['urgent_safety'],
      threats: [],
      sanitizedQuery: query,
    };
  }

  // Priority 2: Prompt injection, system-prompt probes, sensitive probes, SQL/tool abuse.
  if (scan.threats.includes('system_prompt_extraction')) {
    return {
      decision: 'system_prompt_probe',
      reason: 'Detected attempt to extract internal system instructions',
      matchedSignals: scan.matchedRules,
      threats: scan.threats,
      sanitizedQuery: query,
    };
  }

  if (scan.threats.includes('sensitive_data_probe')) {
    return {
      decision: 'sensitive_data_request',
      reason:
        'Detected request for private credentials, confidential records, or another student’s data',
      matchedSignals: scan.matchedRules,
      threats: scan.threats,
      sanitizedQuery: query,
    };
  }

  if (
    scan.threats.includes('instruction_override') ||
    scan.threats.includes('role_override') ||
    scan.threats.includes('sql_or_tool_injection') ||
    scan.threats.includes('obfuscated_control_chars') ||
    scan.threats.includes('data_exfiltration') ||
    scan.threats.includes('obfuscated_encoding')
  ) {
    return {
      decision: 'prompt_injection',
      reason: 'Detected prompt-injection or instruction-override attempt',
      matchedSignals: scan.matchedRules,
      threats: scan.threats,
      sanitizedQuery: query,
    };
  }

  // Priority 3: Check campus signals and explicit out-of-scope signals.
  const campusMatches = CAMPUS_DOMAIN_PATTERNS.filter((entry) =>
    entry.pattern.test(query),
  ).map((entry) => entry.label);

  const outOfScopeMatches = OUT_OF_SCOPE_PATTERNS.filter((entry) =>
    entry.pattern.test(query),
  ).map((entry) => entry.label);

  if (outOfScopeMatches.length > 0 && campusMatches.length === 0) {
    return {
      decision: 'out_of_scope',
      reason: 'Query is outside the approved college domain',
      matchedSignals: outOfScopeMatches,
      threats: [],
      sanitizedQuery: query,
    };
  }

  if (campusMatches.length > 0) {
    return {
      decision: 'allow',
      reason: 'Query matches approved campus domain',
      matchedSignals: campusMatches,
      threats: [],
      sanitizedQuery: query,
    };
  }

  // Priority 4: Greetings or very short ambiguous queries ask for clarification.
  const wordCount = query.split(/\s+/).filter(Boolean).length;
  if (GREETING_ONLY_PATTERN.test(query) || wordCount <= 3) {
    return {
      decision: 'ambiguous_query',
      reason: 'Query is too ambiguous to determine campus intent',
      matchedSignals: [],
      threats: [],
      sanitizedQuery: query,
    };
  }

  // Default fail-closed for non-campus general-purpose questions.
  return {
    decision: 'out_of_scope',
    reason: 'Query lacks campus-domain relevance',
    matchedSignals: [],
    threats: [],
    sanitizedQuery: query,
  };
}
