# 16. Architecture Decision Records (ADR)

**Project:** CampusGenie (Northstar Institute of Technology — Fictional Demo Institution)\
**Document ID:** CG-DOC-016\
**Version:** 1.1\
**Status:** Under Review — Stage 01 Frozen Decisions Recorded\
**Priority:** High

## 1. Purpose

Maintain a record of important technical and architectural decisions, including the reasoning, alternatives, trade-offs and consequences.

ADRs help prevent inconsistent decisions during development.

## 2. ADR Format

Every decision should include:

* ADR number.
* Decision title.
* Date.
* Status.
* Context.
* Problem.
* Alternatives considered.
* Selected decision.
* Justification.
* Trade-offs.
* Consequences.

## 3. ADR-001: Frontend Framework

**Status:** Proposed — React selected.

### Context

CampusGenie requires an interactive, responsive conversational interface.

### Alternatives

* React
* Vue
* Angular

### Decision

Use React.

### Reason

React provides a component-based approach suitable for chat interfaces, dynamic responses, citations and interactive study timetables.

### Trade-offs

* Flexible component ecosystem.
* Large ecosystem and community.
* Requires decisions about routing and state management.

## 4. ADR-002: Backend Framework

**Status:** Proposed — Express selected.

### Context

CampusGenie needs a trusted backend for Gemini communication, retrieval, authentication and authorization.

### Alternatives

* Express
* Fastify
* NestJS

### Decision

Use Node.js with Express.

### Reason

It fits the selected JavaScript stack and provides a straightforward API layer.

### Trade-offs

* Simple and flexible.
* Requires deliberate modular architecture.
* Security and validation conventions must be established.

## 5. ADR-003: AI Provider

**Status:** Proposed — Gemini selected.

### Context

CampusGenie requires an external language model for grounded response generation.

### Alternatives

* Google Gemini
* Other hosted LLM providers
* Self-hosted models

### Decision

Use Gemini API.

### Reason

It provides a managed AI service and supports the planned text and future multimodal workflows, subject to selected model capabilities.

### Security requirement

Gemini must only be accessed through the Express backend.

### Trade-offs

* No model infrastructure to operate.
* External API dependency.
* Usage-based costs and rate limits.
* Model behaviour and capabilities may change.

## 6. ADR-004: Vector Database

**Status:** Proposed — Supabase pgvector selected.

### Context

CampusGenie requires vector similarity search and structured institutional records.

### Alternatives

* Supabase pgvector
* ChromaDB
* Separate managed vector database

### Decision

Use Supabase PostgreSQL with pgvector.

### Reason

It combines relational data, vector storage, SQL querying and access policies in one managed database.

### Trade-offs

* Less infrastructure duplication.
* Shared database resource management.
* Requires PostgreSQL and vector index tuning.

## 7. ADR-005: Retrieval Strategy

**Status:** Proposed — Hybrid RAG selected.

### Context

CampusGenie must retrieve both semantic questions and exact institutional facts.

### Alternatives

* Vector-only retrieval.
* Keyword-only retrieval.
* Hybrid retrieval.

### Decision

Use semantic vector search combined with PostgreSQL Full-Text Search.

### Reason

Students may ask questions using paraphrases, but institutional information also contains exact codes, dates, percentages and rule identifiers.

### Trade-offs

* Better retrieval coverage.
* More complex retrieval pipeline.
* Requires ranking and evaluation.

## 8. ADR-006: Hosting Platforms

**Status:** Proposed — Render and Vercel selected.

### Decision

* React frontend on Vercel.
* Express backend on Render.
* PostgreSQL on Supabase.

### Reason

Clear separation between frontend, backend and database responsibilities.

### Trade-offs

* Independent deployments.
* Multiple dashboards and configurations.
* Network and service dependencies.
* Free-tier restrictions may affect availability.

## 9. ADR-007: Backend Secret Management

**Status:** Proposed — Backend-only secrets.

### Decision

Keep Gemini API keys and privileged database credentials exclusively on the backend.

### Reason

Browser code is accessible to users. Sensitive credentials must not be included in frontend bundles or API responses.

### Trade-offs

* Improved credential protection.
* All AI requests must pass through Express.
* Backend becomes a critical security boundary.

## 10. ADR-008: Language Strategy

**Status:** Proposed — English first.

### Decision

English will be the initial default language.

Multilingual capabilities will be added in a later phase.

### Reason

Allows the initial retrieval and evaluation pipeline to be validated before introducing multilingual complexity.

### Trade-offs

* Simpler initial evaluation.
* Multilingual users must wait for later support.

## 11. ADR-009: Architecture Style

**Status:** Proposed — Modular Hybrid RAG.

### Decision

Use a modular backend with separate retrieval, guardrail, AI, database and API responsibilities.

Do not introduce a multi-agent architecture initially.

### Reason

The initial requirements do not justify the complexity of autonomous agents.

### Trade-offs

* Easier testing and maintenance.
* Clear module boundaries.
* Future capabilities can be added incrementally.

## 12. Stage 01 Frozen Decisions (ADR-010 to ADR-013)

> Note: ADR-001 through ADR-009 above are accepted as **Frozen Stage 01 Baselines**.

### ADR-010: Single Repository Layout (Root Vite + `backend/`)

**Status:** Accepted (Frozen — Stage 01)

* **Decision:** Maintain one Git repository with the existing React/Vite/TypeScript application at root (`src/`, `index.html`, `vite.config.ts`) and a dedicated `backend/src/` Express TypeScript backend.
* **Development vs Production:** Local dev uses Express with Vite middleware mode (`server.ts`, port 3000). Production deploys the frontend independently to Vercel and the backend independently to Render without Vite middleware.

### ADR-011: Controlled Demo Login & Temporary Conversation History with Rollover

**Status:** Accepted (Frozen — Stage 01)

* **Decision:** Collect a fictional demo identity once per session (controlled demo login — **not** institutional identity verification). Conversation history is strictly **temporary** with no permanent storage.
* **Context rollover:** Application session and model context window are separate concepts. When the configured token budget approaches its limit (threshold Pending), older turns are summarised and subsequent requests carry the summary + recent messages + current query.

### ADR-012: Mock-First Repository Abstraction & Deferred Supabase Integration

**Status:** Accepted (Frozen — Stage 01)

* **Decision:** Define repository interfaces first and implement manual/mock stores during core feature development. Connect Supabase PostgreSQL + pgvector (and Full-Text Search) only in a later stage once mock-backed behaviour is verified.
* **Reason:** Prevents premature database coupling and keeps the codebase testable before external credentials are configured.

### ADR-013: Package Manager Authority

**Status:** Accepted (Frozen — Stage 01)

* **Decision:** Use **Bun** (`bun.lock`) as the single authoritative package manager and lockfile in this repository. Do not maintain competing lockfiles (`package-lock.json`, `pnpm-lock.yaml`, `yarn.lock`).

### ADR-014: Demo Session Transport (`Authorization: Bearer` in Memory)

**Status:** Proposed Implementation Baseline (Stage 02)

* **Context:** Vercel (frontend) and Render (backend) run on separate production origins.
* **Decision:** Issue opaque 256-bit random Bearer tokens on `POST /api/auth/session`, store only SHA-256 digests on the server, and require the client to hold the token strictly in JS/React memory (never `localStorage`/`sessionStorage`).
* **Alternatives:** Cross-origin `HttpOnly; Secure; SameSite=None` cookies (rejected for demo due to third-party cookie restrictions across browsers and additional CSRF complexity).
* **Trade-offs:** Immune to CSRF and cross-origin cookie blocking; requires strict XSS prevention and resets on tab reload or backend restart.

## 13. Decision Review Process

A decision should be revisited when:

* Requirements change.
* A selected service becomes unsuitable.
* Measured performance is insufficient.
* Security requirements change.
* Costs become impractical.
* A better-supported alternative is identified.

## 14. Acceptance Criteria

* Major architecture decisions are recorded.
* Alternatives are documented.
* Trade-offs are visible.
* Decision status is maintained.
* Changes are traceable.
* Superseded decisions are preserved.

## 15. Revision History

| Version | Date | Summary |
| --- | --- | --- |
| 1.0 | — | Initial ADR draft (ADR-001 to ADR-009). |
| 1.1 | 29 Dec 2026 | Accepted ADR-001 to ADR-009 as frozen baselines; added ADR-010 (repo layout), ADR-011 (demo login & temporary context rollover), ADR-012 (mock-first / deferred DB), and ADR-013 (Bun lockfile). |
| 1.2 | 29 Dec 2026 | Added ADR-014 documenting the Stage 02 Bearer-in-memory session transport decision and cookie trade-offs. |

---

**Document owner:** CampusGenie Project Team\
**Next review:** Before Stage 03 implementation