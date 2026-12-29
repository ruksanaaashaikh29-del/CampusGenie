# 06. API & Workflow Specification

**Project:** CampusGenie\
**Document ID:** CG-DOC-006\
**Version:** 1.3\
**Status:** Updated — Stage 07 Post-Core APIs Implemented (Pending Approval)\
**Priority:** High

## 1. Purpose

Define how the React frontend communicates with the Express backend and how backend workflows process requests.

## 2. API Principles

* All AI requests pass through Express.
* Use HTTPS.
* Validate every incoming request.
* Apply authentication and authorization where required.
* Return consistent response structures.
* Use appropriate HTTP status codes.
* Do not expose internal errors, API keys or database credentials.

## 3. Proposed API Endpoints

The following endpoints are proposed and must be finalized during implementation.

| Method | Endpoint | Purpose | Stage Status |
| --- | --- | --- | --- |
| GET | /api/health | Service health check (process status + non-sensitive integration states: `gemini: configured \| missing_key`, `rag: hybrid_mock`, `supabase: deferred`) | Implemented (Stage 01, updated Stage 05) |
| POST / GET / DELETE | /api/auth/session | Controlled demo session creation, retrieval, and logout (`Authorization: Bearer` opaque token; temporary only) | Implemented (Stage 02) |
| POST | /api/chat | CampusGenie Hybrid RAG chat with guardrails, citations, and context rollover (`requireSession` + `chatRateLimiter`) | Implemented (Stage 05) |
| GET | /api/conversations | List temporary conversations owned by the caller's session | Implemented (Stage 05) |
| GET / DELETE | /api/conversations/:conversationId | Retrieve or delete a specific session-owned temporary conversation | Implemented (Stage 05) |
| POST | /api/feedback | Submit answer feedback | Planned (Stage 06) |
| GET | /api/events | Retrieve fictional campus events with department/status/search filters (`requireSession`) | Implemented (Stage 07, mock repo) |
| GET | /api/events/:id | Retrieve single campus event details (`requireSession`) | Implemented (Stage 07, mock repo) |
| POST | /api/study-plans | Generate conflict-checked weekly study plan JSON (`requireSession` + `chatRateLimiter`) | Implemented (Stage 07, mock repo) |
| GET | /api/study-plans | Retrieve caller session's temporary study plans | Implemented (Stage 07, mock repo) |
| DELETE | /api/study-plans/:planId | Delete caller session's temporary study plan | Implemented (Stage 07, mock repo) |
| POST | /api/upload/notice | Transient untrusted notice image analysis with magic-byte checks (8 MB scoped limit) | Implemented (Stage 07) |
| POST | /api/voice/transcribe | Transient audio transcription via `gemini-3.5-transcribe` (8 MB scoped limit) | Implemented (Stage 07) |

Endpoint names and authentication design require final review.

## 4. Chat Request Workflow

 1. React sends a student query.
 2. Express validates the request.
 3. Authentication and authorization are checked.
 4. Input guardrails inspect the request.
 5. Campus domain classification is performed.
 6. Query is routed to the correct retrieval module.
 7. Relevant evidence is retrieved.
 8. Evidence sufficiency is checked.
 9. Gemini generates a grounded answer.
10. Backend validates output and citations.
11. React receives the response.

## 5. Proposed Chat Response Structure

A successful response should conceptually contain:

* Response text.
* Source references.
* Conversation identifier, if applicable.
* Request identifier.
* Optional feedback information.
* Response status.

Do not return hidden prompts, internal reasoning, secret keys or unrestricted database information.

## 6. Event Retrieval Workflow

1. Student requests event information.
2. Backend identifies an event-related request.
3. Approved event retrieval operation is selected.
4. Database query is executed with validated filters.
5. Event records are returned.
6. Gemini formats the information if natural-language generation is needed.
7. Backend validates the response.
8. Frontend displays event details.

## 7. Study Planner Workflow — Later Phase

1. Student provides subjects and availability.
2. Backend validates the input.
3. Approved syllabus and academic information are retrieved.
4. Gemini generates structured schedule data.
5. Backend validates the required schema.
6. Scheduling rules detect conflicts.
7. React renders the weekly timetable.
8. Student can revise or save the plan, subject to approved functionality.

## 8. Image Upload Workflow — Later Phase

1. Student uploads an image.
2. Backend validates file type and size.
3. File safety checks are performed.
4. OCR or vision processing extracts information.
5. Extracted content is treated as untrusted.
6. Backend returns a notice explanation.
7. Official knowledge-base ingestion requires separate approval.

## 9. Voice Workflow — Later Phase

1. Student records speech.
2. Audio is transmitted securely.
3. Speech-to-text generates a transcript.
4. Student can review the transcript.
5. Transcript enters the standard chat workflow.
6. Response is displayed as text initially.

## 10. Error Handling

| Situation | Expected Behaviour |
| --- | --- |
| Invalid request | Validation error |
| Unauthorized request | Access denied |
| Rate limit exceeded | Request rejected with retry guidance |
| Gemini unavailable | Safe temporary error |
| Database unavailable | Safe service error |
| No relevant evidence | Information unavailable response |
| Unsupported file | Upload rejected |
| Invalid model output | Reject or retry under controlled policy |

## 11. API Security

* Validate request schemas.
* Apply rate limits.
* Restrict upload sizes.
* Validate file types.
* Use CORS allowlists.
* Avoid exposing stack traces.
* Protect administrative endpoints.
* Apply authorization on every protected resource.
* Use parameterized database operations.

## 12. Testing Requirements

* Endpoint unit tests.
* Integration tests.
* Authentication tests.
* Authorization tests.
* Invalid input tests.
* Rate-limit tests.
* Prompt-injection tests.
* File upload security tests.
* Gemini failure tests.
* API response validation tests.

## 13. Information to Finalize Later

* Authentication provider.
* Session strategy.
* Exact endpoint schemas.
* Pagination rules.
* Upload size limits.
* API versioning strategy.
* Streaming response requirements.
* Conversation history behaviour.

## 14. Acceptance Criteria

* All endpoints have documented responsibilities.
* Requests and responses have defined schemas.
* Protected operations enforce authorization.
* Failures return safe and consistent errors.
* AI and database operations are performed server-side.

## 15. Revision History

| Version | Date | Summary |
| --- | --- | --- |
| 1.0 | — | Initial API & workflow specification draft. |
| 1.1 | 29 Dec 2026 | Noted Stage 01 `/api/health` implementation (process-only status) and clarified `/api/auth/session` as controlled demo session entry. |
| 1.2 | 29 Dec 2026 | Documented Stage 05 `/api/chat`, `/api/conversations`, `/api/conversations/:conversationId`, and updated `/api/health` integration statuses (`gemini`, `rag`, `supabase`). |
| 1.3 | 29 Dec 2026 | Documented Stage 07 `/api/events`, `/api/study-plans`, `/api/upload/notice`, `/api/voice/transcribe`, and optional `language` field on `POST /api/chat`. |

---

**Document owner:** CampusGenie Project Team\
**Next review:** Before Stage 08 Supabase integration