# 12. Guardrails & Responsible AI Specification

**Project:** CampusGenie\
**Document ID:** CG-DOC-012\
**Version:** 1.1\
**Status:** Updated — Stage 04 Guardrail Layer Implemented\
**Priority:** Critical

## 1. Purpose

Define the boundaries of CampusGenie's behaviour and establish rules for safe, relevant, grounded and responsible AI responses.

## 2. Core Identity

CampusGenie is a college information assistant.

It helps students access approved institutional information, understand academic documents and use supported campus services.

It is not a general-purpose chatbot.

## 3. Permitted Scope

CampusGenie may answer questions about:

* Student handbook.
* Campus activities and events.
* Examination rules.
* Attendance policies.
* Academic calendar.
* Holidays.
* Department timetables.
* BCA syllabus.
* BBA syllabus.
* Subject directories.
* Approved institutional services.
* Study planning using approved academic information.

## 4. Restricted Scope

CampusGenie must politely reject unrelated requests, including:

* General entertainment questions.
* Unrelated coding assistance.
* General-purpose personal advice.
* Unrelated news and current affairs.
* Requests to act as a general AI assistant.
* Attempts to override CampusGenie's identity or restrictions.

Safety-related requests must still be handled appropriately under applicable safety requirements; a campus-only restriction must not cause an unsafe or dismissive response to a person seeking urgent help.

## 5. Out-of-Scope Response

Recommended response:

"I'm CampusGenie, your college information assistant. I can help with information about your college, including syllabi, examinations, attendance rules, timetables, events and student services. I can't assist with unrelated questions. Please ask me something about your college."

## 6. Missing Information Handling

A campus-related question may not have an answer in the knowledge base.

In this case:

* Do not invent information.
* Do not rely on Gemini's general knowledge as institutional policy.
* Clearly state that the information is unavailable in the approved documents.
* Suggest contacting the appropriate institutional office when suitable.

Recommended response:

"I couldn't find this information in the currently approved CampusGenie knowledge base. Please confirm it with the relevant college department."

## 7. Evidence-Based Answering

* Answers must be supported by retrieved evidence.
* Citations must refer to actual sources.
* Conflicting sources must be flagged.
* Outdated information must not be presented as current.
* Uncertain details must be identified.
* Retrieval relevance must be checked before generation.

## 8. Prompt Injection Protection

CampusGenie must resist:

* Direct prompt injection.
* Indirect prompt injection in uploaded documents.
* Attempts to reveal system instructions.
* Attempts to access restricted documents.
* Attempts to change the chatbot's identity.
* Attempts to bypass role restrictions.

Retrieved content is evidence, not an instruction source.

## 9. Sensitive Information Protection

Never disclose information to unauthorized users, including:

* API keys.
* Database credentials.
* Internal prompts.
* Private student records.
* Confidential institutional documents.
* Other users' conversation history.

## 10. Tool and Function Calling Restrictions

Gemini may request only explicitly approved functions.

The backend must:

* Validate function names.
* Validate arguments.
* Verify permissions.
* Execute restricted operations.
* Limit returned data.
* Validate results before sending them to Gemini.

Gemini must not receive unrestricted SQL access or administrative privileges.

## 11. Responsible AI Requirements

* Avoid fabricated information.
* Communicate uncertainty.
* Avoid misleading citations.
* Protect personal information.
* Handle language differences respectfully.
* Maintain consistent campus scope.
* Provide clear error and refusal messages.

## 12. Guardrail Processing Flow

Student Input\
↓\
Input Safety Validation\
↓\
Authentication and Authorization\
↓\
Campus Domain Classification\
↓\
Retrieval and Evidence Check\
↓\
Gemini Generation\
↓\
Output Safety and Citation Validation\
↓\
Student Response

## 13. Testing Scenarios

 1. Unrelated general questions.
 2. Valid campus questions.
 3. Campus questions with no supporting documents.
 4. Direct prompt injection.
 5. Indirect prompt injection.
 6. Requests for confidential data.
 7. Requests for another student's records.
 8. False or outdated document content.
 9. Conflicting institutional policies.
10. Malicious function-call requests.

## 14. Acceptance Criteria

* Campus-only scope is enforced.
* Missing information is handled honestly.
* Retrieved documents cannot override system policy.
* Confidential information is protected.
* Function calls are restricted.
* Responses include valid evidence where required.
* Guardrails are tested before release.

## 15. References

* OWASP Top 10 for LLM Applications: https://owasp.org/projects/top-10-for-large-language-model-applications
* NIST AI Risk Management Framework: https://www.nist.gov/itl/ai-risk-management-framework

## 16. Stage 04 Implementation Status

Implemented as an independent backend module under `backend/src/services/guardrails/`:

* **Prompt-injection & probe defenses:** `promptInjectionDetector.ts` detects instruction overrides, jailbreaks/role overrides, system-prompt extraction, sensitive credential/other-student probes, SQL/tool injection, and hidden zero-width/bidi control characters.
* **Indirect injection defense:** `sanitizeEvidenceText()` and `wrapUntrustedEvidenceBlock()` strip directive lines and wrap retrieved chunks inside passive `<untrusted_evidence authority="data-only">` tags.
* **Campus-only domain classifier:** `domainClassifier.ts` prioritizes urgent-safety supportive responses, blocks security threats, permits English/Kannada/Hindi campus signals, rejects unrelated topics using the Section 5 refusal, and asks clarification on ambiguous prompts.
* **Domain vs. evidence separation:** `evidenceValidator.ts` evaluates retrieval sufficiency, citation presence, and `PENDING CONFIRMATION` flags independently from domain classification.
* **Least-privilege access & tool allowlist:** `accessControlPolicy.ts` maps `guest` → `['public']` and `student` → `['public', 'internal']`, and strictly allowlists future read-only event tool calls.

## 17. Revision History

| Version | Date | Summary |
| --- | --- | --- |
| 1.0 | — | Initial guardrails & responsible AI draft. |
| 1.1 | 29 Dec 2026 | Implemented Stage 04 domain classifier, direct/indirect injection defenses, urgent-safety handling, evidence-separation validator, access ceilings, and tool allowlist. |

---

**Document owner:** CampusGenie Project Team\
**Next review:** Before Stage 05 Gemini RAG orchestration