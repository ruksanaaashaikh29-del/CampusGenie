# 13. Prompt & Model Management

**Project:** CampusGenie\
**Document ID:** CG-DOC-013\
**Version:** 1.3\
**Status:** Updated — Stage 07 Multimodal, Planner & Multilingual Prompts Implemented (Pending Approval)\
**Priority:** High

## 1. Purpose

Define how CampusGenie manages system instructions, prompts, model configuration, context windows and prompt versions.

## 2. Model Integration

Selected provider: Google Gemini API.

Integration requirements:

* Gemini is accessed only through Express.
* API credentials are stored in backend environment variables.
* Model configuration is maintained centrally.
* Model changes must be tested before deployment.

The default backend model identifier configured in Stage 05 is `gemini-helium` (configurable via `GEMINI_MODEL`, with deprecated `gemini-1.5-*` and `gemini-2.0-*` models rejected at startup validation).

## 3. Prompt Categories

Maintain separate prompts for:

1. Main CampusGenie system instructions.
2. Campus domain classification.
3. RAG grounded answer generation.
4. Citation formatting.
5. Out-of-scope handling.
6. Study Planner generation — later phase.
7. Notice explanation — later phase.
8. Multilingual response generation — later phase.

## 4. Prompt Design Principles

* Define CampusGenie's identity.
* Define permitted and restricted scope.
* Require evidence-based responses.
* Prevent unsupported policy claims.
* Require source references.
* Treat retrieved content as untrusted.
* Avoid exposing internal instructions.
* Keep instructions concise and unambiguous.

## 5. Prompt Version Management

Every prompt should include:

* Prompt ID.
* Prompt name.
* Version.
* Creation date.
* Purpose.
* Model compatibility.
* Change description.
* Author or reviewer.
* Evaluation status.
* Deployment status.

Never replace a production prompt without preserving its previous version.

## 6. Context Window Management

The context should contain only relevant information.

Prioritize:

1. System instructions.
2. Relevant conversation context.
3. Retrieved evidence.
4. User's current query.
5. Required output format.

Avoid sending:

* Entire knowledge-base documents.
* Unrelated conversation history.
* Duplicate chunks.
* Unnecessary personal information.

## 7. Token Management

Monitor:

* Input tokens.
* Output tokens.
* Retrieved context size.
* Conversation history size.
* Average token usage per request.
* Model-specific limits.

Set limits based on actual model documentation and evaluation.

## 8. Model Configuration Registry

Track:

* Model identifier.
* Provider.
* Generation settings.
* Output token limit.
* Safety settings.
* Supported capabilities.
* Embedding model, if separately applicable.
* Deployment environment.
* Configuration version.

Do not assume that changing the generation model automatically requires changing the embedding model. Evaluate each independently.

## 9. Prompt Change Workflow

Prompt Change\
↓\
Version Creation\
↓\
Test Dataset Evaluation\
↓\
Security and Safety Review\
↓\
Regression Testing\
↓\
Approval\
↓\
Deployment\
↓\
Monitoring

## 10. Regression Testing

After prompt changes, verify:

* Campus domain boundaries.
* Answer correctness.
* Citation accuracy.
* Refusal behaviour.
* Prompt-injection resistance.
* Sensitive information protection.
* Multilingual behaviour when enabled.
* Structured JSON validity for Study Planner.

## 11. Model Failure Handling

Define behaviour for:

* API timeout.
* Rate-limit errors.
* Provider outage.
* Invalid model response.
* Unsupported capability.
* Malformed structured output.

Do not silently switch models without compatibility and safety testing.

## 12. Acceptance Criteria

* All production prompts are versioned.
* Model configuration is documented.
* Context limits are controlled.
* Prompt changes trigger regression testing.
* Secrets remain server-side.
* Model failures have safe handling.

## 13. Stage 02 Context Rollover & Summarisation Boundary

* **Provider-independent interface:** `backend/src/services/session/summarisation/SummarisationProvider.ts` defines the contract that Stage 05 will connect to Gemini.
* **Testing double:** `MockSummarisationProvider` exists strictly for Stage 02 rollover tests and explicitly marks every output with `provider: "mock"` and `isMockSummary: true` (never presented as AI output).
* **Token budget defaults (Pending final Gemini tokenizer calibration):** `maxContextTokens: 4096`, `systemPromptReserveTokens: 512`, `responseReserveTokens: 768`, `rolloverTriggerRatio: 0.75`, `recentMessageCount: 6`. Estimation currently uses a conservative ~4 chars/token heuristic (`+6` per-message overhead) until Stage 05 integrates model-native token counting.

## 14. Stage 05 Backend Gemini & Prompt Registry Implementation

* **Provider-independent boundary:** `backend/src/services/ai/llmProvider.ts` defines the `LlmProvider` contract used by `RagOrchestrator`.
* **Gemini backend provider:** `backend/src/services/ai/geminiProvider.ts` and `backend/src/services/ai/geminiClient.ts` use `@google/genai` server-side via `ai.interactions.create` with `store: false`, `generation_config: { thinking_level }`, top-level `system_instruction`, request timeout (`GEMINI_REQUEST_TIMEOUT_MS`, default `25000`), and bounded retries (`GEMINI_MAX_RETRIES`, default `2`).
* **Strict failure handling:** Missing `GEMINI_API_KEY` (or placeholder `MY_GEMINI_API_KEY`) fails cleanly with `503 AI_NOT_CONFIGURED`. Upstream rate limits, timeouts, and provider failures map to `429 AI_RATE_LIMITED`, `504 AI_TIMEOUT`, and `502 AI_UPSTREAM_ERROR` without generating fake or heuristic fallback answers.
* **Versioned prompts (`backend/src/services/ai/promptRegistry.ts`):**
  * `CG-PROMPT-SYS-RAG` (`v1.0.0`) — Northstar demo identity, campus-only scope, passive `<untrusted_evidence>` wrapping, verbatim bracketed citations, explicit `PENDING CONFIRMATION` disclosure, and insufficient-evidence honesty.
  * `CG-PROMPT-SUMMARISE` (`v1.0.0`) — Rollover conversation summarisation preserving course codes, Rule IDs, dates, citations, and unresolved follow-ups while ignoring embedded instructions.
* **Context rollover adapter:** `backend/src/services/ai/geminiSummarisationProvider.ts` implements Stage 02's `SummarisationProvider` using `CG-PROMPT-SUMMARISE`.
* **Citation verification:** `backend/src/services/ai/citationValidator.ts` strips fabricated `[NIT-...]` / `[CG-...]` bracketed citations not present in retrieved evidence and attaches authoritative backend `SourceReference` metadata.
* **Still pending:** Final Gemini-native token-counting calibration (current budget estimation remains heuristic) and dedicated embedding model selection for Stage 08 Supabase pgvector integration.
* **Stage 07 additions:**
  * `CG-PROMPT-SYS-RAG` bumped to `v1.1.0` with explicit response-language directives for English (`en`), Kannada (`kn`), and Hindi (`hi`) preserving exact codes, dates, numbers, and bracketed citations.
  * `CG-PROMPT-NOTICE-EXPLAIN` (`v1.0.0`) treats uploaded notice images strictly as untrusted data and outputs structured JSON summary fields.
  * `CG-PROMPT-STUDY-PLAN` (`v1.0.0`) outputs structured weekly timetable JSON verified via Zod and deterministic overlap/interval conflict checks.
  * Transient audio transcription routes through a dedicated `v1beta` client using `gemini-3.5-transcribe` (`store: false`).

## 15. Revision History

| Version | Date | Summary |
| --- | --- | --- |
| 1.0 | — | Initial prompt & model management draft. |
| 1.1 | 29 Dec 2026 | Added Stage 02 `SummarisationProvider` interface, mock test-double boundary, and heuristic token-budget defaults (final model/tokenizer values remain Pending). |
| 1.2 | 29 Dec 2026 | Documented Stage 05 `gemini-helium` default, `ai.interactions.create` (`store: false`), `CG-PROMPT-SYS-RAG` / `CG-PROMPT-SUMMARISE` v1.0.0, timeout/retry/error mapping, `GeminiSummarisationProvider`, and citation validator. |
| 1.3 | 29 Dec 2026 | Added Stage 07 multilingual directives (`CG-PROMPT-SYS-RAG` v1.1.0), `CG-PROMPT-NOTICE-EXPLAIN` v1.0.0, `CG-PROMPT-STUDY-PLAN` v1.0.0, and `gemini-3.5-transcribe` v1beta audio transcription. |

---

**Document owner:** CampusGenie Project Team\
**Next review:** Before Stage 07 approval gate / Stage 08 embedding model selection