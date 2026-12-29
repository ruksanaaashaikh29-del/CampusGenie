# CG-DOC-020 — SKILL_RAG (`rag-pipeline` v0.1.0) Implementation Report

**Project:** CampusGenie — Northstar Institute of Technology (Demo)  
**Skill Implemented:** `rag-pipeline` v0.1.0 (`SKILL_RAG_62ba43a9.md`)  
**Date:** 2026-12-29  
**Related Report:** `CG-DOC-019-skill-kb-implementation-report.md` (`SKILL_KB` v0.3.0)

---

## 1. What Was Earlier

Prior to implementing `SKILL_RAG`, CampusGenie already had working hybrid retrieval (`HybridRetrievalService` / `SupabaseHybridRetriever`), structure-aware campus chunking (`structureChunker.ts`), `SKILL_KB` token-window chunking for private session uploads (`tokenWindowChunker.ts`), and a basic backend-only evaluator function (`backend/src/services/retrieval/retrievalEvaluator.ts`).

However, several core `SKILL_RAG` lifecycle capabilities did not exist:

| Capability | Earlier State |
|---|---|
| **Pipeline Actions (`design`, `chunk`, `evaluate`)** | No unified pipeline designer or action workflow; only `ingestKnowledgeBase()` and test-only `evaluateRetriever()` existed. |
| **Corpus Analysis & Recommendations** | No automated scanner to measure document counts, token distributions, format breakdown, headings/lists/tables/rule-IDs, or recommend a chunking strategy, embedding model, and `top-k` with rationale. |
| **Chunking Strategy Comparison** | Campus docs used hardcoded `structureChunker.ts` and private docs used `tokenWindowChunker.ts`. There was no way to compare `fixed`, `recursive`, `semantic`, and `document_aware` strategies with configurable `--chunk-size N` (default `512` tokens). |
| **Chunk Boundary Quality Audit** | No measurement of whether chunks broke cleanly at natural endings versus mid-paragraph or mid-sentence. |
| **Metadata Preservation Audit** | No programmatic verification checking the presence rate of source document, section heading, page number (when applicable), and timestamp across chunks. |
| **Embedding Cost & Storage Estimation** | No estimator for `token count × model pricing` or float32 vector storage (`chunks × dimensions × 4 bytes` + metadata overhead) or model comparison table. |
| **Evaluation Harness & Relevance Tiers** | `evaluateRetriever()` defaulted to `topK = 3`, only ran inside Vitest (`tests/backend/hybridRetrieval.test.ts`), did not assign `HIGH` / `MEDIUM` / `LOW` answer relevance labels, and had no baseline-vs-current delta comparison. |
| **Report Formatting, API & CLI** | No `RAG Pipeline \| {action} \| {corpus}` report formatter, no HTTP endpoints, no CLI runner, and no UI panel for inspecting or tuning the RAG pipeline. |

---

## 2. What Was Implemented After Skills (`SKILL_RAG` v0.1.0)

Every execution step and output format requirement from `SKILL_RAG` v0.1.0 has been implemented while preserving all existing Stage 00–09 features, the redesigned landing/auth/sidebar UI, and `SKILL_KB` v0.3.0 private document workflows:

| Capability | Implemented After `SKILL_RAG` |
|---|---|
| **Unified Pipeline Orchestrator** | `runRagPipeline()` supports `design`, `chunk`, and `evaluate` actions across either the built-in **`campus`** corpus (8 authoritative Northstar docs, excluding eval-only `NIT-LANG-TEST-2026-01`) or the authenticated user's **`private`** session KB. |
| **Corpus Analyzer & Designer** | Computes document count, excluded eval doc count, total/avg/min/max tokens, format breakdown, and structural signals (headings, lists, tables, rule IDs, page markers). Recommends chunking strategy, chunk size, overlap, embedding model (`gemini-embedding-2`, 768d), `top-k`, and Hybrid RRF fusion + reranker guidance with rationale. |
| **Cost & Storage Estimator** | Estimates embedding cost (`totalTokens / 1,000,000 × rate`) and vector storage (`chunks × dimensions × 4 bytes` float32 + `512 B` metadata/chunk). Compares `gemini-embedding-2` (768d), `gemini-embedding-2` (1536d), and `text-embedding-3-small` (1536d). Pricing is explicitly labeled as illustrative planning estimates. |
| **4 Chunking Strategies (`--chunk-size N`)** | Supports **`fixed`**, **`recursive`**, **`semantic`** (zero-dependency lexical Jaccard topic-shift heuristic), and **`document_aware`** (reuses `structureChunker.ts` for campus docs and `tokenWindowChunker.ts` for private docs), with configurable `chunkSize` (`128–2048`, default `512`) and overlap, returning chunk stats and up to 5 sample chunk previews. |
| **Chunk Boundary Quality Audit** | Measures `natural`, `mid_paragraph`, and `mid_sentence` endings for every chunk, computes `naturalBoundaryRate` / `qualityScore` (`0–100%`), assigns label (`excellent` / `good` / `fair` / `needs_tuning`), and emits actionable notes. |
| **Metadata Preservation Audit** | Reports exact preservation percentages for **source document**, **section heading**, **page number** (truthfully marked `n/a` for non-paginated sources), and **timestamp**. |
| **Evaluation with Relevance & Baseline Comparison** | Evaluates retrieval at configurable `topK` (default `5`) using a backend-resident curated dataset (`11` English queries covering all 8 Northstar docs) or custom user-supplied queries. Computes `Precision@K`, `Recall@K`, `Hit@K`, `MRR`, keyword hit rate, forbidden-doc violations, **`HIGH` / `MEDIUM` / `LOW` relevance**, and optional delta comparison against a prior baseline (`top-3` default). |
| **Standard `SKILL_RAG` Report Output** | Generates the exact `RAG Pipeline \| {action} \| {corpus}` report format with corpus totals, chunk strategy/size/overlap, Design Recommendations, Evaluation table (`Query \| Precision@5 \| Recall@5 \| Relevance`), and `Action:` next steps. |
| **Authenticated API Endpoints** | `POST /api/rag/pipeline/design`, `POST /api/rag/pipeline/chunk`, and `POST /api/rag/pipeline/evaluate` — protected by `requireSession`, `chatRateLimiter`, strict Zod validation, and strict session isolation for private corpora. |
| **Standalone CLI Runner** | `backend/src/scripts/runRagPipeline.ts` supporting `--action design\|chunk\|evaluate`, `--strategy`, `--chunk-size N`, `--top-k K`, and `--baseline`. |
| **Frontend `Pipeline Studio` View** | Added as a clean **`Documents` \| `Pipeline Studio`** sub-tab inside `KnowledgeBaseView.tsx`, preserving the top navigation and strict 4-section sidebar (`New Chat`, `Recent Chats`, `Settings`, `User Account`). Includes controls for corpus, action, strategy, chunk size, embedding profile, top-k, baseline toggle, KPI cards, boundary/metadata audit breakdown, sample chunk previews, Evaluation table, and copyable formatted report. |

---

## 3. How It Is Implemented in the Application

### 3.1 Backend Architecture

| File | Purpose |
|---|---|
| `backend/src/services/ragPipeline/ragPipelineTypes.ts` | Shared TypeScript contracts for actions, corpus stats, strategies, boundary/metadata audits, cost/storage estimates, relevance tiers, baseline comparisons, and formatted reports. |
| `backend/src/services/ragPipeline/defaultCampusEvalCases.ts` | Backend-resident curated evaluation dataset (11 queries covering all 8 Northstar demo docs, keeping runtime code completely decoupled from `tests/`). |
| `backend/src/services/ragPipeline/ragCorpusAnalyzer.ts` | Safe campus document loader (`resolveSafeSourcePath`), corpus structure scanner, strategy recommender, embedding model comparator, and float32 storage/cost estimator. |
| `backend/src/services/ragPipeline/ragChunkAnalyzer.ts` | Implements `fixed`, `recursive`, `semantic` (lexical Jaccard topic-shift), and `document_aware` chunkers plus boundary quality and metadata preservation audits. |
| `backend/src/services/ragPipeline/ragEvalService.ts` | Wraps existing `evaluateRetriever()` with default `topK = 5`, `HIGH` / `MEDIUM` / `LOW` relevance classification, custom query support, and baseline delta comparison (`ΔP`, `ΔR`, `ΔMRR`, `verdict`). |
| `backend/src/services/ragPipeline/ragReportFormatter.ts` | Formats structured `SKILL_RAG` Markdown/ASCII reports. |
| `backend/src/services/ragPipeline/index.ts` | Main `runRagPipeline()` orchestrator handling both `campus` and session-isolated `private` corpora. Ensures `chunkAnalysis` runs across all actions so storage/chunk estimates stay consistent. |
| `backend/src/services/knowledgeBase/privateKnowledgeBaseService.ts` | Updated to retain `extractedText` strictly in memory (never returned by public list endpoints) and expose owner-scoped `getSessionDocumentsForAnalysis(sessionRef)` for overlap-free re-chunking analysis. |
| `backend/src/validators/ragPipelineValidators.ts` | Strict Zod `.strict()` schemas validating corpus, strategy, chunk size (`128–2048`), overlap (`0–512`), embedding profile, `topK` (`1–10`), and custom queries (`max 25`). |
| `backend/src/controllers/ragPipelineController.ts` | Express handlers returning structured `{ status: 'ok', pipeline, requestId }` JSON responses. |
| `backend/src/routes/ragPipelineRoutes.ts` | Registers `/api/rag/pipeline/design`, `/api/rag/pipeline/chunk`, and `/api/rag/pipeline/evaluate` with `requireSession` + `chatRateLimiter`. |
| `backend/src/routes/index.ts` | Mounts `createRagPipelineRouter` in the main API router. |
| `backend/src/scripts/runRagPipeline.ts` | Standalone CLI runner executing `SKILL_RAG` workflows against the Northstar corpus. |

### 3.2 Frontend Architecture

| File | Purpose |
|---|---|
| `src/types/api.ts` | Typed contracts matching backend `/api/rag/pipeline/*` payloads. |
| `src/services/apiClient.ts` | Added `runRagDesign`, `runRagChunkAnalysis`, and `runRagPipelineEvaluation` Bearer-authenticated helpers. |
| `src/components/kb/RagPipelinePanel.tsx` | Minimal, dark-mode-safe Pipeline Studio UI with controls, summary KPIs, boundary/metadata audit panel, sample chunk previews, Evaluation table (`Precision@K`, `Recall@K`, `Relevance`), baseline comparison deltas, and copyable formatted report. |
| `src/components/kb/KnowledgeBaseView.tsx` | Adds clean `Documents` \| `Pipeline Studio` sub-tabs while keeping all existing `SKILL_KB` upload/update/remove flows intact. |

### 3.3 Security & Privacy Safeguards

- **Authentication & Rate Limiting:** All `/api/rag/pipeline/*` endpoints require a valid session Bearer token (`requireSession`) and share `chatRateLimiter`. Unauthenticated calls return `401`.
- **Cross-Session Private Corpus Isolation:** When `corpus: "private"` is requested, the orchestrator strictly queries `privateKbService.getSessionDocumentsForAnalysis(session.sessionRef)` and searches via a session-scoped retriever. Session B can never inspect or evaluate Session A's documents.
- **No Raw Embeddings or Secrets Exposed:** Zero API keys, raw vector arrays, or internal prompt text are ever returned to clients.
- **Input Validation:** Strict Zod schemas reject out-of-range chunk sizes, unknown properties, invalid strategies, and oversized query lists (`400 Bad Request`).
- **Evaluation-Only Data Separation:** `NIT-LANG-TEST-2026-01` (`Multilingual-Test-Queries.txt`) remains strictly excluded from retrieval (`forbiddenViolations: 0`).

### 3.4 Verified CLI Benchmark Results (Northstar Corpus: 8 docs, 5,231 tokens)

| Strategy | Chunk Size | Overlap | Chunks | Avg Tokens | Boundary Score | Headings Preserved | Est. Storage (`gemini-embedding-2`, 768d) |
|---|---:|---:|---:|---:|---:|---:|---:|
| **`document_aware`** *(recommended)* | 512 | 0 | 46 | 88 | **100%** natural (`excellent`) | **100%** | ~161.0 KB |
| **`recursive`** | 512 | 64 | 13 | 427 | **100%** natural (`excellent`) | **100%** | ~45.5 KB |
| **`semantic`** *(topic-shift heuristic)* | 512 | 64 | 23 | 244 | **96%** natural (`excellent`) | **100%** | ~80.5 KB |
| **`fixed`** | 256 | 64 | 28 | 232 | **32%** natural (`needs_tuning`, 8 mid-sentence) | **0%** | ~98.0 KB |

**Top-5 Evaluation (`document_aware`, 11 curated queries covering all 8 authoritative Northstar docs):**
- **Hit@5:** `100%` (11/11 queries retrieved expected source document)
- **Mean Precision@5:** `0.80`
- **Mean Recall@5:** `1.00`
- **MRR:** `0.95`
- **Relevance Breakdown:** `11 HIGH`, `0 MEDIUM`, `0 LOW`
- **Forbidden Eval-Doc Violations:** `0`
- **Baseline Comparison (vs prior `top-3` default):** `ΔP -0.11 | ΔR +0.00 | ΔMRR +0.00` (because single-doc queries retrieve additional valid sibling/supporting chunks inside top-5, slightly lowering raw precision@5 while preserving 1.00 recall and 0.95 MRR).

### 3.5 Tests & Checks Added

- **`tests/backend/skillRag.test.ts` (4 tests):** Verifies `design` analysis and cost/storage estimates, all 4 chunking strategies (`fixed`, `recursive`, `semantic`, `document_aware`) with boundary and metadata audits, `evaluate` at `top-5` with `HIGH`/`MEDIUM`/`LOW` relevance and baseline comparison, exact `SKILL_RAG` report format, `401` auth guard, `400` validation error, and cross-session private corpus isolation.
- **`tests/frontend/App.test.tsx` (8 tests total):** Added end-to-end test covering switching to `Pipeline Studio`, running `Design`, and running `Evaluate` (`top-5`).
- **Zero new dependencies added**; `bun.lock` remains the sole lockfile.

### 3.6 Running via CLI

```bash
# Design recommendation + storage & cost estimate
bunx tsx backend/src/scripts/runRagPipeline.ts --action design

# Audit a specific chunking strategy & size
bunx tsx backend/src/scripts/runRagPipeline.ts --action chunk --strategy recursive --chunk-size 512

# Evaluate retrieval at top-5 with top-3 baseline comparison
bunx tsx backend/src/scripts/runRagPipeline.ts --action evaluate --top-k 5 --baseline
```
