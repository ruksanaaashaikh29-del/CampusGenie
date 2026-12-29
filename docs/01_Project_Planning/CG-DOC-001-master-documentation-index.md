# CampusGenie — Master Documentation Index

**Document ID:** CG-DOC-001\
**Document Type:** Project Documentation Index\
**Version:** 0.2\
**Status:** Under Review — Aligned with Frozen Stage 01 Decisions\
**Project:** CampusGenie (Northstar Institute of Technology — Fictional Demo Institution)\
**Last Updated:** 29 December 2026

---

## 1. Purpose

This document is the central reference point for all CampusGenie project documentation.

It provides:

* A master list of project documents.
* The purpose and scope of each document.
* The current status of documentation and development activities.
* The relationship and dependencies between documents.
* A consistent reference for planning, development, testing and deployment.

**Instruction:** Always consult this Index before navigating or updating other CampusGenie project documents.

## 2. Project Overview

CampusGenie is a Hybrid RAG-based AI Campus Assistant designed to help students access institutional information through a conversational interface.

It retrieves information from an approved institutional knowledge base and provides relevant, grounded responses.

### Core objectives

* Answer campus-related questions using approved institutional information.
* Provide relevant source references.
* Support multilingual interactions.
* Reject unrelated questions politely.
* Retrieve live campus events from the database.
* Provide an AI Study Planner that generates structured JSON displayed as a weekly timetable.
* Protect confidential information and prevent unauthorized access.

## 3. Technology Stack

| Layer | Selected Technology | Purpose |
| --- | --- | --- |
| Frontend | React | User interface |
| Backend | Express.js | API, security and application logic |
| AI | Gemini API | Embeddings and/or response generation, subject to model selection |
| Database | Supabase PostgreSQL | Institutional data and application records |
| Vector Search | pgvector | Semantic retrieval |
| Backend Hosting | Render | Express deployment |
| Frontend Hosting | Vercel | React deployment |
| Version Control | GitHub | Source code and documentation management |

### 3.1 Security Architecture Principle

All sensitive operations must remain on the backend.

* React communicates with Express through HTTPS APIs.
* Express handles Gemini API requests.
* Express controls database access and authorization.
* Gemini API keys and Supabase secret credentials are stored in backend environment variables.
* No sensitive credentials may be included in frontend code, browser bundles or GitHub.
* Database access must use least-privilege permissions and appropriate Row Level Security policies.
* Administrative and ingestion operations must be separated from ordinary student requests.

**Important:** The frontend must never directly call Gemini using a private API key.

## 4. Documentation Master List

The following 18 documents form the official documentation structure under `docs/`.

| No. | Document | Location | Version | Status |
| --- | --- | --- | --- | --- |
| 01 | Master Documentation Index | `docs/01_Project_Planning/CG-DOC-001-master-documentation-index.md` | 0.2 | Under Review |
| 02 | Product Requirements Document (PRD) | `docs/01_Project_Planning/CG-DOC-002-product-requirements-document.md` | 0.2 | Under Review |
| 03 | RAG Pipeline & Ingestion Specification | `docs/03_Knowledge_Base_RAG/CG-DOC-003-rag-pipeline-ingestion-specification.md` | 1.0 | Draft |
| 04 | Database & Vector Schema | `docs/02_Architecture_Design/CG-DOC-004-database-vector-schema.md` | 1.1 | Draft |
| 05 | System Architecture | `docs/02_Architecture_Design/CG-DOC-005-system-architecture.md` | 1.1 | Draft |
| 06 | API & Workflow Specification | `docs/02_Architecture_Design/CG-DOC-006-api-workflow-specification.md` | 1.1 | Draft |
| 07 | Security & Audit | `docs/05_Security_Privacy/CG-DOC-007-security-audit.md` | 1.1 | Draft |
| 08 | Data Privacy | `docs/05_Security_Privacy/CG-DOC-008-data-privacy.md` | 1.0 | Draft |
| 09 | Frontend Reference / UI | `docs/06_UI_UX/CG-DOC-009-frontend-reference-ui.md` | 1.1 | Draft |
| 10 | Evaluation & Testing | `docs/07_Quality_Operations/CG-DOC-010-evaluation-testing.md` | 1.0 | Draft |
| 11 | Knowledge Base & Data Source Registry | `docs/03_Knowledge_Base_RAG/CG-DOC-011-knowledge-base-data-source-registry.md` | 1.0 | Draft |
| 12 | Guardrails & Responsible AI | `docs/04_AI_Configuration/CG-DOC-012-guardrails-responsible-ai-specification.md` | 1.0 | Draft |
| 13 | Prompt & Model Management | `docs/04_AI_Configuration/CG-DOC-013-prompt-model-management.md` | 1.0 | Draft |
| 14 | Monitoring & Observability | `docs/07_Quality_Operations/CG-DOC-014-monitoring-observability-specification.md` | 1.0 | Draft |
| 15 | Deployment & Environment Configuration | `docs/08_Deployment_Performance/CG-DOC-015-deployment-environment-configuration.md` | 1.0 | Draft |
| 16 | Architecture Decision Records (ADR) | `docs/01_Project_Planning/CG-DOC-016-architecture-decision-records.md` | 1.1 | Under Review |
| 17 | Performance, Scalability & Cost Plan | `docs/08_Deployment_Performance/CG-DOC-017-performance-scalability-cost-plan.md` | 1.0 | Draft |
| 18 | Project Roadmap & Release Checklist | `docs/01_Project_Planning/CG-DOC-018-project-roadmap-release-checklist.md` | 1.1 | Under Review |

## 5. Current Development Status

CampusGenie is currently in **Stage 01 — Architecture Lock & Repository Foundation**.

| Workstream | Current Activity | Status |
| --- | --- | --- |
| Documentation | All 18 documents organised under `docs/` and aligned with frozen decisions | In Progress |
| Repository & Tooling | Single Git repo, root Vite + `backend/`, Bun (`bun.lock`), Vitest/Supertest/RTL | In Progress |
| Backend Foundation | Express skeleton, `/api/health`, foundational middleware, config validation | In Progress |
| Frontend Foundation | Root React/Vite shell, CampusGenie branding, API boundary | In Progress |
| Knowledge Base | 9 institutional TXT files deferred to Stage 03 (not yet added) | Planned |
| Database Integration | Supabase PostgreSQL + pgvector deferred to final integration stage | Planned |
| Testing | Foundation test suite established; full RAG/security suites planned | In Progress |
| Deployment | Vercel (frontend) and Render (backend) deployment | Planned |

Statuses must be updated as work progresses. Do not mark a task complete until it has been reviewed.

## 6. Knowledge Base Inventory

The initial institutional knowledge base includes:

1. Student Handbook
2. Computer Science Syllabus
3. Campus Events
4. Multilingual Test Queries
5. Exam & Attendance Rules
6. BCA Timetable
7. Academic Calendar & Holidays
8. BCA Syllabus & Subject Directory
9. BBA Syllabus & Subject Directory

Knowledge-base documents must be reviewed for accuracy, authority, duplication, version and access classification before ingestion.

Uploaded student notices must not automatically become authoritative knowledge-base documents.

## 7. Major Application Features

The following features are part of the current product vision. Their detailed acceptance criteria will be established in the PRD.

* Hybrid RAG retrieval.
* Campus-only domain restriction.
* Source citations.
* Multilingual support.
* Voice input.
* Image upload and notice explanation.
* Live campus-event retrieval through database function calling.
* AI Study Planner with structured JSON output.
* Weekly timetable presentation.
* Security, privacy and access control.

## 8. Document Dependencies

The recommended documentation sequence is:

 1. Master Documentation Index.
 2. Product Requirements Document.
 3. Architecture Decision Records.
 4. System Architecture.
 5. Knowledge Base & Data Source Registry.
 6. RAG Pipeline & Ingestion Specification.
 7. Database & Vector Schema.
 8. Guardrails & Responsible AI Specification.
 9. Security & Audit.
10. Data Privacy.
11. API & Workflow Specification.
12. Prompt & Model Management.
13. Frontend Reference / UI.
14. Evaluation & Testing.
15. Monitoring & Observability.
16. Deployment & Environment Configuration.
17. Performance, Scalability & Cost Plan.
18. Project Roadmap & Release Checklist.

Documents may be developed iteratively when dependencies require it, but major architectural decisions must be recorded before implementation.

## 9. Testing Requirements

Testing must be integrated throughout development.

Required activities include:

* Unit testing.
* Prompt-injection testing.
* Content and response safety checks.
* Rate-limiting tests.
* Data privacy reviews.
* Retrieval relevance and answer-grounding tests.
* Access-control and authorization tests.
* API and integration tests.

Testing must not be postponed until the final release.

## 10. Documentation Management

All approved documentation must:

* Use Markdown (`.md`) format.
* Be maintained in the CampusGenie GitHub repository.
* Follow consistent document IDs and version numbers.
* Record important architectural decisions.
* Distinguish confirmed decisions from proposed decisions.
* Identify pending information explicitly.
* Be updated whenever an approved requirement or architecture changes.

### Document Status Definitions

| Status | Meaning |
| --- | --- |
| Planned | Not yet started |
| Draft | Being prepared |
| Under Review | Awaiting review |
| Approved | Reviewed and accepted |
| In Progress | Related implementation is underway |
| Completed | Deliverable has been completed and verified |
| Deprecated | Replaced by a newer approved document |

## 11. Project Decision Register

The following decisions are **Frozen (Stage 01)** and supersede conflicting draft passages:

| Decision | Frozen Position |
| --- | --- |
| Institution (Demo) | Northstar Institute of Technology (fictional demo institution) |
| Frontend | React + Vite + TypeScript at repository root |
| Backend | Node.js + Express + TypeScript under `backend/` |
| AI Provider | Gemini API (backend-only) |
| Database | Supabase PostgreSQL + pgvector (integrated in a later stage after mock verification) |
| Keyword / Vector Retrieval | PostgreSQL Full-Text Search + pgvector (in final database implementation) |
| Repository Layout | One Git repository; root Vite app + dedicated `backend/` directory |
| Package Manager | Bun (`bun.lock` as single authoritative lockfile) |
| Knowledge Base (Initial) | Manual document management; 9 fictional institutional TXT files introduced in Stage 03 |
| Authentication (Demo) | Controlled demo login (one-time demo identity entry per session; not institutional auth) |
| Conversation History | Temporary session history only — no permanent storage |
| Context Rollover | Summarise older turns when approaching token budget; continue with summary + recent messages |
| Development Approach | Modular, stage-by-stage with user approval gate and tests after every stage |
| Deployment Targets | Vercel (frontend) and Render (backend) |
| API Key Security | Backend-only Gemini and future Supabase service-role credentials |

Detailed justifications, alternatives and trade-offs are recorded in `CG-DOC-016` — Architecture Decision Records.

## 12. Pending Decisions

The following details remain **Pending** and must not be assumed or invented:

* Final institutional authentication provider (only relevant if moving beyond the controlled demo login).
* Exact RBAC permission matrix across Guest, Student, Faculty and Admin roles.
* Gemini generation model identifier and embedding model identifier / dimensions.
* Chunk size, overlap, top-K, similarity thresholds, and RRF ranking parameters.
* Conversation token-budget threshold and summarisation trigger count (to be defined in Stage 02/05).
* Multilingual retrieval strategy (multilingual embeddings vs query normalization).
* Voice transcription and OCR/image extraction provider selection and upload limits.
* AI Study Planner JSON schema constraints and conflict rules.
* Formal retention/deletion periods, privacy notice wording, and DPDP legal review.
* Hosting tier, operational budget alerts, and concurrency/latency targets.

## 13. Revision History

| Version | Date | Summary |
| --- | --- | --- |
| 0.1 | 29 Dec 2026 | Initial Master Documentation Index draft. |
| 0.2 | 29 Dec 2026 | Updated statuses and paths for all 18 documents under `docs/`; recorded Stage 01 frozen decisions, Bun lockfile, Northstar Institute of Technology demo scope, and remaining Pending items. |

## 14. Final Project Objective

Establish a secure, scalable and maintainable Hybrid RAG-based Campus Assistant supported by complete documentation.

The documentation will serve as the primary project reference in Google AI Studio and during implementation, testing, GitHub management and deployment.

**End of Document — CG-DOC-001**