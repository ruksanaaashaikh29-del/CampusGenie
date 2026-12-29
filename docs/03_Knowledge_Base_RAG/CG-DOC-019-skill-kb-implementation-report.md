# CG-DOC-019 — Knowledge Base Skill (`SKILL_KB` v0.3.0) Implementation Report

**Project:** CampusGenie — Northstar Institute of Technology (Demo)  
**Skill Source:** `knowledge-base` (`SKILL_KB_e4df894d.md`, v0.3.0, author: `zeroclaw-labs`, license: MIT)  
**Date:** 2026-12-29  
**Status:** Implemented & Verified (16/16 test files, 82/82 tests passing; build, lint, format, and typecheck green)

---

## 1. What Was Earlier (Pre-Skill Baseline)

Before applying `SKILL_KB`, CampusGenie had a read-only, campus-document RAG foundation built in Stages 00–09:

- **Ingestion Sources & Formats:** Only pre-registered server-side `.txt` files listed in `backend/src/services/knowledgeBase/sourceRegistry.ts` could be ingested. End users could not upload or manage their own documents.
- **Chunking Strategy:** Structure-aware section/rule/day/unit chunking (`structureChunker.ts`) tailored to Northstar Institute of Technology's `.txt` files. There was **no token-window chunker with overlap** for arbitrary user-uploaded documents, and `ChunkMetadata` did not record `sourcePath` or `ingestedAt` timestamps.
- **Document Management APIs & UI:** No REST endpoints or UI existed to `list`, `ingest`, `update`, `remove`, or inspect index `status` for private user documents.
- **Retrieval Window (`topK`):** `RagOrchestrator` defaulted to `defaultTopK = 4`, and `chatValidators.ts` capped `topK` at `8` (below the skill's recommended 5–10 chunk window).
- **Evidence Validation & Confidence:** `validateRetrievedEvidence()` checked only the top candidate and returned a binary `sufficient: true | false` decision. It did not discard low-scoring trailing chunks individually, did not compute a **High / Medium / Low confidence indicator**, and used a different missing-evidence message.
- **Prompts & Citations:**
  - `CG-PROMPT-SYS-RAG` (v1.1.0) only instructed `[NIT-..., ...]` citations, had no explicit conflicting-source nuance instruction, no partial-answer ("state what is missing") instruction, and no explicit ban on exposing raw embeddings or internal vector scores.
  - `citationValidator.ts` only validated `[NIT-...]` / `[CG-...]` bracket labels and did not validate `[Source: document_name, Section: heading]` labels.
- **Domain Scoping:** Out-of-scope queries were always refused even if a user wanted to ask about their own uploaded notes/documents.
- **Frontend UI:** No Knowledge Base management screen existed, and chat answers did not display a confidence indicator or conflicting-sources note.

---

## 2. What Was Implemented After Skills (`SKILL_KB` v0.3.0)

| Skill Capability | Earlier | After Implementing `SKILL_KB` |
|---|---|---|
| **Supported Formats** | Pre-registered `.txt` files only | **Markdown (`.md`), Plain Text (`.txt`), JSON (`.json`), CSV (`.csv`), HTML (`.html`), and text-based PDF (`.pdf`)** with format validation and clear rejection messages |
| **Structure Preservation** | Campus `.txt` header/footer rules only | Preserves Markdown headings/lists, converts JSON objects/arrays into nested Markdown sections, parses quoted CSV into Markdown tables, converts HTML headings/lists/tables safely while stripping `<script>`/`<style>` blocks, and extracts literal PDF text operators (with transparent guidance if a PDF is scanned/compressed) |
| **Chunking & Overlap** | Section/rule/day splitting, no overlap | Added natural-boundary **token-window chunker** targeting **500–1000 tokens** (default `700`) with **~100 token overlap**, splitting at headings, paragraphs, and sentences (never mid-sentence) |
| **Chunk Metadata** | No `sourcePath` or `ingestedAt` | Records `documentName`, `sourcePath`, `chunkIndex`, `sectionTitle`, `ingestedAt`, `contentHash`, and `estimatedTokens` on chunks (also added `sourcePath` + `ingestedAt` to `structureChunker.ts`) |
| **Duplicate Detection** | SHA-256 skip during batch CLI ingest only | Detects duplicates inside a user's private KB by **normalized SHA-256 content hash** and **filename**, returning `409 Conflict` with a warning recommending Update instead of creating duplicate chunks |
| **Document Management** | None | Full protected REST API + UI for **`list`**, **`ingest`**, **`update`** (atomic replacement of previous version's chunks), **`remove`** (inline confirmation before deletion), and **`status`** (total documents, chunks, size, limits, last updated) |
| **Privacy Isolation** | Shared campus corpus only | Strict **per-session isolation** keyed by verified `sessionRef` — documents and chunks uploaded in Session A are never listed, modified, deleted, or retrieved by Session B, and are purged automatically on logout or session expiry |
| **Transparent Limits** | File size cap on CLI loader only | Enforces `2 MB` per file, `20` documents/session, and `400` chunks/session with plain-language error messages and actionable alternatives |
| **Retrieval Count** | `defaultTopK = 4`, validator max `8` | `defaultTopK = 6`, validator max `10` (within Skill_KB's 5–10 range) |
| **Relevance Threshold & Fallback** | Checked only top result | Filters out low-relevance chunks individually; returns `"I couldn't find relevant information in the knowledge base for this question."` when no chunks pass threshold |
| **Confidence Indicator** | None | Computes deterministic **`High` / `Medium` / `Low`** confidence + plain-language explanation returned by `/api/chat` and rendered under answers |
| **Partial Answers & Conflicts** | Not explicitly prompted or signaled | `CG-PROMPT-SYS-RAG` bumped to **v1.2.0** requiring honest partial answers, explicit disclosure of missing info, and preserving nuance across conflicting sources; backend adds `hasConflictingSources` signal and UI surfaces a transparency note |
| **No Raw Embeddings Exposed** | Not explicitly enforced in prompt/API | Prompt bans raw embeddings/vector math; `/api/kb/documents` and `/api/kb/status` return only human-readable metadata and counts |
| **Dual Citation Format** | `[NIT-..., ...]` / `[CG-..., ...]` only | `citationValidator.ts` verifies **both** campus `[NIT-..., ...]` labels **and** Skill_KB `[Source: document_name, Section: heading]` labels, stripping fabricated citations of either format |
| **Private Document Queries** | Out-of-scope refusal blocked non-campus topics | Safe queries matching a user's own uploaded private KB bypass only the generic out-of-scope campus refusal — prompt-injection, system-prompt probe, sensitive-data, and urgent-safety blocks remain strictly enforced |
| **Frontend Workspace** | Chat, Events, Study Planner, Notice Reader | Added **Knowledge Base** tab in the workspace header (keeping the exact 4-item sidebar order: New Chat → Recent Chats → Settings → User Account) and added **Confidence** + **conflicting-sources** rendering in `ChatMessageList` |

---

## 3. How It Is Implemented in the Application

### 3.1 File-by-File Architecture

#### Backend (New Files)
1. **`backend/src/services/knowledgeBase/documentParser.ts`**
   - Sanitizes filenames (`path.basename`, strips control characters and unsafe separators) to prevent path traversal.
   - Validates extension against `.md`, `.markdown`, `.txt`, `.text`, `.json`, `.csv`, `.html`, `.htm`, `.pdf`, rejects empty files and files exceeding `2 MB`.
   - Extracts structured text per format: Markdown comment removal, recursive JSON-to-Markdown formatter, quoted CSV parser generating Markdown tables, HTML-to-Markdown converter stripping `<script>`/`<style>`/`<noscript>` and decoding entities, and lightweight `%PDF-` literal text-stream extractor (`Tj`/`TJ`) with clear fallback messaging for scanned or compressed PDFs.
2. **`backend/src/services/knowledgeBase/tokenWindowChunker.ts`**
   - Estimates tokens via `ceil(chars / 4)` matching the existing `TokenBudgetManager`.
   - Splits documents into natural heading/paragraph/sentence segments, packing chunks to `500–1000` tokens (default target `700`) with `~100` token trailing overlap carried forward on clean sentence/word boundaries.
   - Attaches `chunkIndex`, `sectionTitle`, `estimatedTokens`, `contentHash` (SHA-256), and `ingestedAt` ISO timestamp.
3. **`backend/src/services/knowledgeBase/privateKnowledgeBaseService.ts`**
   - Maintains session-scoped `Map<sessionRef, Map<documentId, Record>>` stores for documents and chunks.
   - Implements `ingestDocument`, `updateDocument`, `listDocuments`, `removeDocument`, `getStatus`, `retrieve`, and `clearSession`.
   - Checks duplicate normalized SHA-256 content hashes and filenames before indexing, throwing `ConflictError` (`409`).
   - Enforces per-session document (`20`) and chunk (`400`) limits using `CapacityExceededError` (`503`).
   - Scores private chunks with Unicode-aware tokenization (`tokenize`), section-title weighting, coverage boosting, and exact-phrase bonuses, returning `RetrievalResultItem` records tagged `[Source: <documentName>, Section: <sectionTitle>]`.
4. **`backend/src/validators/kbValidators.ts`**
   - Strict Zod schemas for `ingestKbDocumentBodySchema` and `kbDocumentIdParamSchema` (`KB-[A-Z0-9]{4,16}`), requiring either text `content` or `contentBase64`.
5. **`backend/src/controllers/kbController.ts` & `backend/src/routes/kbRoutes.ts`**
   - Exposes protected REST endpoints under `requireSession` (plus `chatRateLimiter` on mutations):
     - `GET /api/kb/documents` — list user's private documents + index health summary
     - `GET /api/kb/status` — index health summary (no raw embeddings/vectors)
     - `POST /api/kb/documents` — validate, parse, chunk, dedupe, and ingest
     - `PUT /api/kb/documents/:documentId` — re-ingest and atomically replace previous version's chunks
     - `DELETE /api/kb/documents/:documentId` — remove document and all chunks strictly owned by `sessionRef`

#### Backend (Modified Files)
- **`backend/src/types/knowledgeBase.ts` & `structureChunker.ts`:** Added optional `sourcePath` and `ingestedAt` metadata fields.
- **`backend/src/types/guardrails.ts` & `evidenceValidator.ts`:** Added `ConfidenceLevel`/`ConfidenceAssessment`, per-chunk relevance filtering, and deterministic High/Medium/Low confidence calculation.
- **`backend/src/services/guardrails/refusalMessages.ts`:** Aligned `MISSING_EVIDENCE` with Skill_KB wording.
- **`backend/src/services/ai/promptRegistry.ts`:** Bumped `CG-PROMPT-SYS-RAG` to v1.2.0 enforcing grounding, dual citation format, missing-info disclosure, conflicting-source preservation, and zero raw embeddings exposure.
- **`backend/src/services/ai/citationValidator.ts`:** Validated both `[NIT-... / CG-..., ...]` and `[Source: <document_name>, Section: <heading>]` citations against retrieved chunks, stripping any fabricated citations.
- **`backend/src/validators/chatValidators.ts`:** Raised maximum `topK` from `8` to `10`.
- **`backend/src/services/rag/ragOrchestrator.ts`:** Defaulted `topK = 6`, merged session-isolated private KB results with approved campus retrieval, added safe private-only override for `out_of_scope` queries when private docs match, added conservative multi-source percentage conflict detection (`hasConflictingSources`), and returned `confidence`.
- **`backend/src/routes/index.ts` & `backend/src/app.ts`:** Instantiated `PrivateKnowledgeBaseService`, added `4mb` JSON body limit strictly on `/api/kb/documents`, mounted `/api/kb/*`, passed service to `RagOrchestrator`, and hooked `privateKbService.clearSession(sessionRef)` into `SessionManager.onSessionInvalidated`.

#### Frontend (New & Modified Files)
- **`src/components/kb/KnowledgeBaseView.tsx` (New):** Minimal, light/dark-mode-safe Private Knowledge Base screen featuring:
  - Status KPI cards (Documents, Indexed chunks, Index size, Last updated — no raw vector math)
  - File picker (`.md`, `.txt`, `.json`, `.csv`, `.html`, `.pdf`) and quick paste-as-filename form
  - Duplicate/format/size error alerts and update mode banner
  - Document list with metadata, **Ask in chat**, **Update**, and **Remove** with inline confirmation (`Confirm remove` / `Cancel`)
- **`src/types/api.ts` & `src/services/apiClient.ts`:** Added `'kb'` workspace view, optional `confidence` and `hasConflictingSources` fields, and `listKbDocuments`, `getKbStatus`, `ingestKbDocument`, `updateKbDocument`, `deleteKbDocument`.
- **`src/components/chat/ChatMessageList.tsx`:** Renders **Confidence: High / Medium / Low** explanation and optional conflicting-sources notice below `CitationPanel`.
- **`src/App.tsx`:** Added the **Knowledge Base** tab to the single-row top workspace header (`Chat`, `Knowledge Base`, `Events`, `Study Planner`, `Notice Reader`) while preserving the requested sidebar order (`New Chat`, `Recent Chats`, `Settings`, `User Account`).

---

### 3.2 End-to-End Runtime Flows

#### Document Ingestion Flow
```
User uploads file or pastes text in KnowledgeBaseView
  -> POST /api/kb/documents (Bearer session token + rate limit + Zod validation)
  -> documentParser.ts validates extension/size & extracts structured text
  -> SHA-256 hash & filename checked against ONLY this sessionRef's documents
       (duplicate -> 409 Conflict warning)
  -> tokenWindowChunker.ts splits into 500–1000 token chunks (~100 overlap)
  -> Chunks stored strictly under sessionRef with metadata (name, sourcePath, chunkIndex, sectionTitle, ingestedAt)
  -> Returns 201 with document metadata + updated indexStatus (no raw embeddings)
```

#### RAG Query Flow
```
User sends question -> POST /api/chat
  -> Guardrails scan (urgent safety, prompt injection, system probe, sensitive probe ALWAYS block)
  -> If safe, retrieve top 6 (up to 10) chunks from:
       (a) user's session-isolated PrivateKnowledgeBaseService
       (b) approved campus HybridRetriever (unless strictly private-only override)
  -> validateRetrievedEvidence filters low-relevance chunks & computes High/Medium/Low confidence
       (none pass -> "I couldn't find relevant information in the knowledge base for this question.")
  -> detectPotentialSourceConflict checks differing percentage values across distinct sources
  -> CG-PROMPT-SYS-RAG v1.2.0 builds grounded prompt with passive <untrusted_evidence> blocks
  -> Gemini generates answer -> citationValidator verifies [NIT-...] & [Source: ..., Section: ...]
  -> UI renders Answer, verified Sources, optional conflict note, and Confidence summary
```

---

### 3.3 Security & Privacy Safeguards
- **Authenticated Ownership:** Every `/api/kb/*` endpoint requires a valid Bearer session token (`requireSession`). Reads, updates, deletions, and RAG retrieval are scoped exclusively to `session.sessionRef`.
- **Automatic Cleanup:** On logout or session expiration, `SessionManager` invokes `privateKbService.clearSession(sessionRef)`, removing all private documents and chunks from server memory.
- **Injection & Rendering Safety:** HTML scripts/styles are stripped during parsing; retrieved private text is wrapped in passive `<untrusted_evidence>` tags and passed through `sanitizeEvidenceText`; all UI output uses safe React text rendering.
- **No Sensitive Exposure:** Raw embeddings, vector scores, and internal index internals are never returned to clients.
- **Path Traversal Protection:** Uploaded filenames and source paths are sanitized via `path.basename` and control-character stripping.
- **Verified Note on Scope:** Private KB storage is in-memory per session to match the project's ephemeral session architecture and zero-new-dependency constraint; replacing it with persistent Supabase `pgvector` tables scoped by authenticated `user_id` RLS is straightforward for future production deployment.

---

### 3.4 Verification Summary
- **`tests/backend/skillKb.test.ts` (New, 5 tests):** Covers multi-format parsing (MD, JSON, CSV, HTML, unsupported rejection, size limit, filename sanitization), 500–1000 token window chunking with overlap and sentence boundaries, dual citation validation + fabrication stripping, High/Medium/Low confidence + fallback wording, and full `/api/kb/*` lifecycle (auth guard, upload, duplicate `409`, cross-session isolation `404`/empty list, chat integration, atomic update v2, status without embeddings, confirmed delete).
- **`tests/frontend/App.test.tsx` (7 tests):** Covers landing/auth flow, Confidence display in chat responses, and Knowledge Base manager tab (open, paste-ingest, inline confirmed removal).
- **Build & Checks:**
  - `compile_applet` (Vite build): Passed
  - `lint_applet` (ESLint): 0 errors, 0 warnings
  - `bun run format:check` (Prettier): Passed
  - `bun run typecheck` (`tsc --noEmit`): Passed
  - `bun run test` (Vitest): **16/16 test files, 82/82 tests passed**
  - `bun run build:backend` (esbuild): `backend/dist/server.js` (248.0 kb)
