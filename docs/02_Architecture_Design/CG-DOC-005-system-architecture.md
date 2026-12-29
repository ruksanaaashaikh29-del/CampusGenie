# 05. System Architecture

**Project:** CampusGenie\
**Document ID:** CG-DOC-005\
**Version:** 1.1\
**Status:** Draft — Aligned with Frozen Stage 01 Decisions\
**Priority:** Critical

## 1. Purpose

Describe the major components of CampusGenie, their responsibilities and how information flows between them.

## 2. Architecture Decisions

| Layer | Technology |
| --- | --- |
| Frontend | React |
| Frontend hosting | Vercel |
| Backend | Node.js + Express |
| Backend hosting | Render |
| AI | Gemini API |
| Database | Supabase PostgreSQL |
| Vector search | pgvector |
| Keyword search | PostgreSQL Full-Text Search |
| Version control | GitHub |

## 3. High-Level Architecture

Student\
↓\
React Application — Vercel\
↓ HTTPS\
Express Backend — Render\
↙　　　　　　　↘\
Supabase　　　 Gemini API\
PostgreSQL　　 Answer Generation\
pgvector　　　 and Model Tasks\
↘　　　　　　　↙\
Validated Response\
↓\
React Chat Interface

## 4. Frontend Responsibilities

React manages:

* Chat interface.
* Message display.
* Conversation state.
* Loading and error states.
* Source citation display.
* User feedback.
* Responsive layouts.
* Voice and image upload interfaces in later phases.
* Weekly study timetable display.

**Security restriction:** React must not contain secret credentials.

## 5. Backend Responsibilities

Express acts as the trusted application layer.

It manages:

* Authentication verification.
* Authorization.
* Request validation.
* Campus domain classification.
* Guardrails.
* RAG retrieval.
* Gemini API communication.
* Function calling.
* Response validation.
* Citation handling.
* Rate limiting.
* Logging and monitoring.

## 6. Gemini Integration

Gemini API must only be accessed through Express.

Flow:

React\
↓\
Express Backend\
↓\
Gemini API\
↓\
Express Response Validation\
↓\
React

The Gemini API key must be stored in backend environment variables on Render.

Never:

* Place the key in React source files.
* Return the key through API responses.
* Include it in browser JavaScript bundles.
* Commit it to GitHub.
* Log it.

Vercel may contain public configuration such as the backend base URL, but no backend secrets.

## 7. RAG Architecture

Use a modular Hybrid RAG architecture.

### Retrieval modules

* Query preprocessing.
* Domain classification.
* Semantic retrieval.
* Keyword retrieval.
* Metadata filtering.
* Result fusion.
* Evidence validation.
* Citation generation.

### Structured retrieval

Use database queries for:

* Live campus events.
* Timetable records where structured data is available.
* Academic calendar records.
* Other structured institutional information.

Do not force every query through vector retrieval.

## 8. Security Architecture

Security must be enforced in the backend and database.

Required controls:

* Authentication.
* Authorization.
* Role-based access.
* Supabase RLS.
* Input validation.
* Prompt-injection resistance.
* Secret management.
* Rate limiting.
* Output validation.
* Privacy-aware logging.

## 9. Future Feature Architecture

These features are part of the intended product roadmap.

### Voice input

Voice capture → Speech-to-text → Transcript review → Standard RAG pipeline.

### Image upload

Image upload → Backend validation → OCR/vision extraction → Evidence review → Standard retrieval or notice explanation.

### Multilingual support

Language detection → Query processing → Retrieval → Response generation in the selected supported language.

English is the initial default.

### AI Study Planner

Student preferences → Syllabus and academic-date retrieval → Gemini structured output → Backend validation → React weekly timetable.

Scheduling conflicts and time calculations must be validated deterministically by the application.

## 10. Repository Layout & Deployment Architecture

* **Single Git repository:** Root-level React/Vite application (`src/`, `index.html`, `vite.config.ts`) paired with a dedicated `backend/src/` Express TypeScript backend.
* **Local development:** Express mounts Vite in middleware mode on port 3000 (`server.ts`) for a unified single-port workflow. Development middleware is **never** used in production.
* **Production deployments (independent):**
  * React frontend: **Vercel** (static build from repository root).
  * Express backend: **Render** (compiled/standalone Express API exposing `/api/*`).
  * PostgreSQL and vectors: **Supabase** (integrated in a later stage via repository interfaces).
  * Gemini: External API accessed exclusively from the backend.
  * GitHub: Source control and documentation.

### 10.1 Application Session vs. Model Context Window (Target Design — Stage 02+)

* **Application session:** One-time controlled demo identity entry; temporary in-memory session with expiration/cleanup and **no permanent conversation storage**.
* **Model context window:** Rolling subset containing system instructions, summary of older turns (created before token-budget exhaustion), recent messages, retrieved evidence, and current query.

These are distinct boundaries and must not be conflated.

## 11. Architecture Flowchart

Student\
↓\
React Frontend\
↓\
Express API\
↓\
Authentication and Authorization\
↓\
Domain Guardrail\
↓\
Query Routing\
↙　　　　　　　↘\
Hybrid RAG　　 Structured SQL\
↘　　　　　　　↙\
Evidence Validation\
↓\
Gemini\
↓\
Output Validation\
↓\
React Response

## 12. Architecture Principles

1. Keep the frontend separate from backend logic.
2. Keep secrets server-side.
3. Use modular backend services.
4. Use database authorization, not prompt-based access control.
5. Separate structured data retrieval from document retrieval.
6. Maintain source traceability.
7. Design future features without introducing unnecessary complexity now.
8. Test each module independently.

## 13. Trade-offs

| Choice | Advantage | Limitation |
| --- | --- | --- |
| React + Express | Clear separation | Two application deployments |
| Supabase pgvector | Relational and vector storage together | Database tuning required |
| Gemini API | Managed model service | External API dependency and usage costs |
| Render free service | Low-cost experimentation | Cold starts and limited resources |
| Hybrid RAG | Better retrieval coverage | More retrieval complexity |

## 14. Acceptance Criteria

* Frontend and backend are separated.
* Gemini is accessed only through Express.
* Database access is controlled.
* RAG and SQL retrieval are separate modules.
* Future feature workflows are documented.
* Architecture supports monitoring and testing.

## 15. Stage 02 Implementation Notes (Repository & Session Boundaries)

* **Repository interfaces (`backend/src/repositories/interfaces/`):** `DocumentRepository`, `ChunkRepository`, `EventRepository`, `FeedbackRepository`, and `StudyPlanRepository` isolate business logic from storage.
* **Mock stores (`backend/src/repositories/mock/`):** Deterministic in-memory implementations using fictional Northstar fixtures (`isMockDemoData: true`). No embeddings, vector search, or Supabase client code exist yet.
* **Temporary lifecycle:** Opaque 256-bit Bearer session tokens (hashed via SHA-256 server-side), idle (`30m`) + absolute (`4h`) timeouts, automatic `.unref()` periodic expiry sweep, and cascading deletion of temporary conversations and study plans on logout or expiry.
* **In-memory limitation:** Active sessions and mock stores clear on process restart and do not share state across multiple backend instances. Not suitable for persistent multi-instance production workloads.

## 16. Revision History

| Version | Date | Summary |
| --- | --- | --- |
| 1.0 | — | Initial system architecture draft. |
| 1.1 | 29 Dec 2026 | Documented root Vite + `backend/` single-repo layout, dev Vite middleware vs independent Vercel/Render prod separation, and application session vs model context window boundary. |
| 1.2 | 29 Dec 2026 | Added Stage 02 repository interface contracts, mock-store boundaries, ephemeral session lifecycle, and in-memory restart/multi-instance limitations. |

---

**Document owner:** CampusGenie Project Team\
**Next review:** Before Stage 03 ingestion implementation