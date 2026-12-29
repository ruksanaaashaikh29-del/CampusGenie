# 18. Project Roadmap & Release Checklist

**Project:** CampusGenie (Northstar Institute of Technology — Fictional Demo Institution)\
**Document ID:** CG-DOC-018\
**Version:** 1.8\
**Status:** Release Audit Complete — Live Cloud Credentials & User Sign-Off Pending\
**Priority:** Critical

## 1. Purpose

Define the development phases, milestones, dependencies and release requirements for CampusGenie.

This document helps prevent scope creep and ensures that future features remain part of the intended product.

## 2. Development Principles

* Complete documentation before major implementation.
* Build the core architecture first.
* Test every major component.
* Protect sensitive information from the beginning.
* Add features incrementally.
* Do not move to production without acceptance testing.
* Maintain documentation alongside development.

## 2.1 Authoritative Stage Sequence (Frozen Stage 01 Decision)

Per the frozen Stage 01 decisions, **manual/mock repositories precede Supabase PostgreSQL + pgvector integration**, which moves to the later database-integration stage. The active stage-by-stage execution order is:

1. **Stage 00** — Project Inspection & Documentation Alignment *(Completed)*
2. **Stage 01** — Architecture Lock & Repository Foundation + ESLint/Prettier Closeout *(Completed)*
3. **Stage 02** — Repository Interfaces, Mock Stores & Ephemeral Session Manager (with rollover boundary) *(Completed)*
4. **Stage 03** — Manual Knowledge Base (9 fictional institutional TXT files), Ingestion & Mock-Backed Hybrid Retrieval *(Completed)*
5. **Stage 04** — Guardrails, Prompt-Injection Defenses & Security Layer *(Completed)*
6. **Stage 05** — Gemini Backend Provider, Prompts & RAG Orchestration (with context summarisation rollover) *(Completed)*
7. **Stage 06** — React Frontend (`Ask CampusGenie`) connected to Express `/api/*` *(Completed)*
8. **Stage 07** — Post-Core Features (Preserved Roadmap Phases 10–14 below: Live Campus Events, Multilingual Support, Snap a Notice, Voice Input, AI Study Planner) *(Completed)*
9. **Stage 08** — Supabase PostgreSQL + pgvector Integration (swap mock repositories for DB adapters + Full-Text Search + RLS) *(Completed — code & adapter tests verified; live DB run pending user credentials)*
10. **Stage 09** — Full Evaluation, Security/Privacy Audit, Vercel + Render Deployment & Release Checklist *(Completed — local audit & configs verified; live cloud deployments pending user accounts)*

All later-phase capabilities in Section 4 remain **mandatory parts of the complete product vision**.

## 3. Project Phases

### Phase 1 — Documentation and Planning

Activities:

* Finalize Index and PRD.
* Finalize architecture.
* Finalize database design.
* Finalize security and privacy requirements.
* Finalize knowledge-base specifications.
* Finalize UI reference.
* Record architecture decisions.

Deliverable:

* Approved documentation foundation.

### Phase 2 — Technology Setup

Activities:

* Set up GitHub repository.
* Set up React project.
* Set up Express project.
* Configure Supabase.
* Enable pgvector.
* Obtain Gemini API access.
* Configure Render and Vercel.
* Establish development and production environment separation.

Deliverable:

* Connected development environment.

### Phase 3 — Knowledge Base Preparation

Activities:

* Review all institutional TXT documents.
* Create the source registry.
* Assign document IDs.
* Classify documents.
* Validate content.
* Prepare ingestion workflow.

Deliverable:

* Approved initial knowledge base.

### Phase 4 — Database and Ingestion

Activities:

* Establish database schema.
* Configure metadata.
* Process documents.
* Create chunks.
* Generate embeddings.
* Configure vector and keyword search.
* Validate indexing.

Deliverable:

* Searchable institutional knowledge base.

### Phase 5 — Core RAG Backend

Activities:

* Build backend request processing.
* Implement hybrid retrieval.
* Add query routing.
* Integrate Gemini.
* Add citation handling.
* Add evidence validation.
* Implement safe fallback responses.

Deliverable:

* Functional Hybrid RAG backend.

### Phase 6 — Security and Guardrails

Activities:

* Authentication.
* Authorization.
* Role permissions.
* RLS.
* Campus-only domain guardrail.
* Prompt-injection protection.
* Rate limiting.
* Secret management.
* Privacy controls.

Deliverable:

* Security-tested backend.

### Phase 7 — React UI

Activities:

* Implement ChatGPT-inspired interface.
* Add Ask CampusGenie branding.
* Implement chat functionality.
* Display citations.
* Add loading and error states.
* Add responsive layouts.
* Add feedback interactions.

Deliverable:

* Functional web application.

### Phase 8 — Core Testing

Activities:

* Unit testing.
* Integration testing.
* Retrieval evaluation.
* Answer quality evaluation.
* Security testing.
* Privacy review.
* Performance testing.
* User acceptance testing.

Deliverable:

* Tested core application.

### Phase 9 — Deployment

Activities:

* Connect GitHub.
* Deploy React on Vercel.
* Deploy Express on Render.
* Configure production environment variables.
* Connect Supabase.
* Verify Gemini access.
* Run end-to-end tests.

Deliverable:

* Deployed CampusGenie demonstration.

## 4. Later Feature Phases — Must Be Implemented

These features are part of the intended CampusGenie product. They are deferred from the initial release, not removed from the project.

### Phase 10 — Live Campus Events

* Structured event management.
* Database-backed event retrieval.
* Gemini function calling.
* Event filtering.
* Event information display.

Deliverable:

* Live campus event assistant.

### Phase 11 — Multilingual Support

* English remains the initial default.
* Language detection.
* Multilingual query handling.
* Multilingual answer generation.
* Supported Indian-language evaluation.
* Language selection in the UI.

Deliverable:

* Multilingual CampusGenie.

### Phase 12 — Image Upload / Notice Understanding

* Image upload.
* File validation.
* OCR or vision extraction.
* Notice explanation.
* Untrusted content handling.
* Institutional approval workflow for official ingestion.

Deliverable:

* Snap a Notice feature.

### Phase 13 — Voice Input

* Audio recording.
* Speech-to-text.
* Transcript review.
* Integration with standard chat.
* Error handling and privacy controls.

Deliverable:

* Voice-enabled CampusGenie.

### Phase 14 — AI Study Planner

* Student availability input.
* Subject and syllabus retrieval.
* Exam-date awareness.
* Structured JSON generation.
* Backend schema validation.
* Scheduling conflict detection.
* Weekly timetable rendering.
* Save and edit functionality, subject to approval.

Deliverable:

* AI-powered weekly study planner.

## 5. Dependency Overview

Documentation\
↓\
Technology Setup\
↓\
Knowledge Base Preparation\
↓\
Database and Ingestion\
↓\
Hybrid RAG Backend\
↓\
Security and Guardrails\
↓\
React UI\
↓\
Testing\
↓\
Deployment\
↓\
Advanced Features\
↓\
Final Product Release

Some security and testing work must run in parallel with implementation, not only after the core features are finished.

## 6. Release Checklist

### Documentation

* \[x\] Index updated.
* \[x\] PRD aligned (`CG-DOC-002`).
* \[x\] Architecture approved (`CG-DOC-005`).
* \[x\] ADRs updated (`CG-DOC-016`).
* \[x\] Knowledge-base registry complete (`CG-DOC-011`).
* \[x\] Security and privacy requirements reviewed (`CG-DOC-007`, `CG-DOC-008`).

### Knowledge Base

* \[x\] Approved documents identified (9 Northstar TXT files).
* \[x\] Duplicate documents checked (SHA-256 content hashes).
* \[x\] Document versions recorded.
* \[x\] Metadata validated.
* \[x\] Mock retrieval baseline evaluated (live pgvector recall pending credentials).

### Backend

* \[x\] Gemini accessed only through Express.
* \[x\] Database authorization enforced (RLS SQL + backend scoping).
* \[x\] API validation implemented (Zod strict schemas).
* \[x\] Error handling implemented.
* \[x\] Rate limiting enabled (`429` + `Retry-After`).
* \[x\] Logs reviewed for sensitive information (redacted logger).

### Frontend

* \[x\] Chat interface functional.
* \[x\] Citations displayed.
* \[x\] Responsive design tested.
* \[x\] Error states handled.
* \[x\] No private credentials exposed (source + `dist/` scan clean).

### Security

* \[x\] Authentication tested (demo session token lifecycle).
* \[x\] Authorization tested (cross-session & role access checks).
* \[x\] RLS SQL policies defined & statically verified (live DB execution pending credentials).
* \[x\] Prompt injection tested (direct & indirect).
* \[x\] Sensitive information leakage tested.
* \[x\] API abuse tested (rate limits & oversized bodies).

### Testing

* \[x\] Unit tests passed.
* \[x\] Integration tests passed.
* \[x\] Retrieval evaluation completed (local baseline; live pgvector eval pending credentials).
* \[ \] Live answer quality reviewed with production Supabase + Gemini corpus.
* \[x\] Technical privacy review completed (legal review pending before real student data).
* \[ \] Live cold/warm performance benchmarked on Render.

### Deployment

* \[ \] GitHub repository pushed by user.
* \[ \] Vercel deployment verified (`vercel.json` ready).
* \[ \] Render deployment verified (`render.yaml` ready).
* \[ \] Supabase live connection & migration verified (`backend/supabase/` ready).
* \[x\] Gemini server-side env flag verified in local runtime (`/api/health`).
* \[ \] Production environment variables verified on Vercel & Render.
* \[ \] Production smoke tests passed.
* \[x\] Rollback procedure documented (`CG-DOC-015`).

## 7. Scope Control

Any proposed new feature must be evaluated against:

1. Does it support CampusGenie's campus-assistant purpose?
2. Does it require new institutional data?
3. Does it create privacy or security risks?
4. Does it increase model or infrastructure costs?
5. Does it delay existing milestones?
6. Can it be delivered without unnecessary architectural complexity?

Unapproved features should not enter the current release scope.

## 8. Milestone Approval

Each phase should have:

* Defined deliverables.
* Acceptance criteria.
* Testing evidence.
* Documentation updates.
* Known limitations.
* Approval before moving to the next dependent milestone.

## 9. Project Completion Criteria

CampusGenie can be considered ready for its intended release when:

* Core Hybrid RAG works reliably.
* Institutional answers are evidence-based.
* Campus-only restrictions are enforced.
* Sensitive information is protected.
* The React interface is functional.
* Gemini credentials remain backend-only.
* Security and privacy testing is complete.
* Deployment is reproducible.
* Required later-phase features are implemented and individually tested before the final product is declared feature-complete.

## 10. Revision History

| Version | Date | Summary |
| --- | --- | --- |
| 1.0 | — | Initial roadmap & release checklist draft. |
| 1.1 | 29 Dec 2026 | Added authoritative Stage 00–09 execution sequence placing mock-backed Hybrid RAG before Supabase integration per frozen Stage 01 decisions; preserved all later-phase features. |
| 1.2 | 29 Dec 2026 | Marked Stage 02 complete and Stage 03 (manual KB ingestion, chunking & mock-backed hybrid retrieval) current/pending approval. |
| 1.3 | 29 Dec 2026 | Marked Stage 03 complete and Stage 04 (guardrails, prompt-injection defenses & security layer) current/pending approval. |
| 1.4 | 29 Dec 2026 | Marked Stage 04 complete and Stage 05 (Gemini backend provider, prompts & RAG orchestration) current/pending approval. |
| 1.5 | 29 Dec 2026 | Marked Stage 05 complete and Stage 06 (React Frontend `Ask CampusGenie` connected to Express `/api/*`) current/pending approval. |
| 1.6 | 29 Dec 2026 | Marked Stage 06 complete and Stage 07 (Live Campus Events, Multilingual Support, Snap a Notice, Voice Input, AI Study Planner) current/pending approval. |
| 1.7 | 29 Dec 2026 | Marked Stage 07 complete and Stage 08 (Supabase PostgreSQL + pgvector schema, RLS, adapters, Gemini embeddings, ingestion CLI, health wiring) current/pending approval. |
| 1.8 | 29 Dec 2026 | Completed Stage 09 (security/privacy audit, `vercel.json`, `render.yaml`, cross-origin hardening, `README.md`, Stage 09 readiness tests, and honest release checklist status). |

---

**Document owner:** CampusGenie Project Team\
**Next review:** After live Supabase, Render, and Vercel deployments