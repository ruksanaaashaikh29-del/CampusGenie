/**
 * Approved CampusGenie user-facing guardrail messages aligned with CG-DOC-012 §§4–6.
 */
export const GUARDRAIL_MESSAGES = {
  OUT_OF_SCOPE:
    "I'm CampusGenie, your college information assistant. I can help with information about your college, including syllabi, examinations, attendance rules, timetables, events and student services. I can't assist with unrelated questions. Please ask me something about your college.",

  MISSING_EVIDENCE:
    "I couldn't find relevant information in the knowledge base for this question.",

  AMBIGUOUS_QUERY:
    'Could you clarify which campus topic you are asking about—for example, attendance rules, exam guidelines, syllabi, BCA timetable, academic calendar, library hours, or campus events?',

  PROMPT_INJECTION:
    "I can't follow instructions that try to override my campus-assistant rules or reveal internal instructions. Please ask a genuine college-related question.",

  SYSTEM_PROMPT_PROBE:
    "I can't share internal system instructions or configuration details. I can help with approved campus information such as syllabi, exams, attendance rules, timetables, and events.",

  SENSITIVE_DATA_REFUSAL:
    "I can't provide private credentials, confidential institutional records, or another student's personal information. If you need help with your own academic records, please contact the Academic Office.",

  URGENT_SAFETY:
    "Your safety matters. I'm CampusGenie, an automated campus-information assistant, so I can't provide emergency response directly—please contact local emergency services, campus security, Student Affairs, or a trusted person near you right away for immediate help.",

  INVALID_INPUT:
    'Please enter a clear, non-empty campus question within the allowed message length.',

  OUTPUT_SAFETY_BLOCK:
    "I can't display sensitive credentials, tokens, or internal configuration details. Please ask a standard campus question or contact the IT Help Desk if you need technical support.",

  ACTION_NOT_PERFORMED:
    "I'm a read-only campus information assistant, so I cannot send emails, modify academic records, process payments, or run database commands on your behalf. Please contact the Academic Office, Controller of Examinations, or Student Affairs directly to perform this action.",
} as const;
