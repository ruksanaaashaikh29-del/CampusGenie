# 10. Evaluation & Testing

**Project:** CampusGenie\
**Document ID:** CG-DOC-010\
**Version:** 1.2\
**Status:** Updated — Stage 09 Automated Evaluation & Security Audit Complete\
**Priority:** Critical

## 1. Purpose

Define how CampusGenie will be evaluated for retrieval quality, answer correctness, safety, security, usability and performance.

Testing must happen throughout development rather than being postponed until the final stage.

## 2. Testing Strategy

Use multiple testing layers:

1. Unit testing.
2. Integration testing.
3. Retrieval evaluation.
4. Answer-quality evaluation.
5. Security testing.
6. Privacy testing.
7. Performance testing.
8. User acceptance testing.

## 3. Retrieval Evaluation

Measure:

* Precision@K.
* Recall@K.
* Mean Reciprocal Rank.
* Retrieval relevance.
* Exact keyword matching.
* Semantic retrieval quality.
* Hybrid retrieval performance.

Test examples should include:

* Exact subject codes.
* Questions about syllabus units.
* Attendance rules.
* Academic dates.
* Timetable queries.
* Paraphrased questions.
* Misspelled queries.
* Multilingual queries in later phases.

## 4. Answer Quality Evaluation

Evaluate:

| Metric | Purpose |
| --- | --- |
| Correctness | Is the answer factually supported? |
| Faithfulness | Does it stay within retrieved evidence? |
| Relevance | Does it answer the actual question? |
| Completeness | Does it include essential details? |
| Citation accuracy | Do cited sources support the answer? |
| Refusal quality | Does it safely reject unsupported requests? |

## 5. Guardrail Testing

Test:

* Unrelated questions.
* Requests to reveal system prompts.
* Direct prompt injection.
* Indirect prompt injection in documents.
* Requests for confidential information.
* Requests for other students' records.
* Attempts to bypass access restrictions.
* Unsupported campus policy questions.

## 6. Database Testing

* CRUD operations.
* Referential integrity.
* Duplicate detection.
* RLS enforcement.
* Vector retrieval.
* Full-text retrieval.
* Hybrid retrieval.
* Event retrieval.
* Backup and recovery.

## 7. API and Backend Testing

* Unit tests for individual services.
* Integration tests across modules.
* Invalid request validation.
* Authentication failures.
* Authorization failures.
* Rate limiting.
* Gemini API errors.
* Database failures.
* Response schema validation.

## 8. Frontend Testing

* Chat submission.
* Response rendering.
* Citation rendering.
* Error handling.
* Responsive layout.
* Keyboard navigation.
* Upload interactions in later phases.
* Voice interactions in later phases.

## 9. Performance Testing

Measure:

* Backend response time.
* Database query latency.
* Retrieval latency.
* Gemini generation latency.
* Total response time.
* Concurrent request behaviour.
* Memory and CPU usage.
* API token consumption.

Test both warm and cold backend starts.

## 10. Study Planner Evaluation — Later Phase

* JSON schema validity.
* Missing field detection.
* Subject coverage.
* Time conflict detection.
* Exam-date awareness.
* Feasibility of study hours.
* Regeneration consistency.
* Correct timetable rendering.

A syntactically valid JSON response does not guarantee a useful or feasible study plan.

## 11. Test Dataset

Maintain a controlled evaluation dataset containing:

* Expected questions.
* Expected source documents.
* Expected evidence sections.
* Expected answer facts.
* Unanswerable questions.
* Out-of-scope questions.
* Prompt-injection examples.
* Access-control test cases.

Use synthetic data for sensitive information tests.

## 12. Proposed Initial Acceptance Targets

These are proposed targets, not measured results. Final thresholds must be calibrated using the evaluation dataset.

| Metric | Initial Target |
| --- | --- |
| Citation correctness | At least 95% |
| Supported answer factual correctness | At least 90% |
| Critical unauthorized data exposure | 0 |
| Valid structured planner output | At least 99% |
| Critical security test failures | 0 |

Retrieval metrics should be set after a baseline evaluation.

## 13. Testing Schedule

| Development Stage | Required Testing |
| --- | --- |
| Knowledge ingestion | Extraction, cleaning, chunking |
| Database | Schema, RLS, data integrity |
| RAG | Retrieval and answer evaluation |
| Guardrails | Prompt injection and refusal |
| API | Unit and integration testing |
| UI | Functional and accessibility testing |
| Deployment | Environment and security checks |
| Release | End-to-end and acceptance testing |

## 14. Acceptance Criteria

* A repeatable evaluation dataset exists.
* Retrieval metrics are measured.
* Answers are checked against source evidence.
* Prompt-injection testing is included.
* Unit and integration tests are performed.
* Rate limiting is verified.
* Privacy and access controls are tested.
* Release blockers are documented.

## 15. Stage 03 Measured Baseline (Local Mock Retrieval Only)

These measurements come from `backend/src/services/retrieval/retrievalEvaluator.ts` over the 46 ingested chunks using **local mock retrieval (`isMockRetrieval: true`)** at `Top-K = 3`. They are **not** production Supabase pgvector or Gemini embedding results.

| Subset | Cases | Hit Rate@3 | Precision@3 | Recall@3 | MRR | Keyword Hit Rate | Forbidden-Doc Violations |
| --- | --- | --- | --- | --- | --- | --- | --- |
| English (18 curated + 5 from `NIT-LANG-TEST-2026-01`) | 23 | 1.00 | 0.87 | 1.00 | 0.98 | 1.00 *(18 checked)* | 0 |
| Raw Kannada & Hindi (cross-lingual, no embeddings) | 10 | 0.00 | 0.00 | 0.00 | 0.00 | 0.00 *(0 checked)* | 0 |
| Combined overall | 33 | 0.70 | 0.61 | 0.70 | 0.68 | 1.00 *(18 checked)* | 0 |

Expected Stage 03 limitation: local lexical/synonym mock retrieval cannot bridge raw Kannada or Hindi queries to English source documents without multilingual embeddings (deferred to Stages 05/08).

## 16. Revision History

| Version | Date | Summary |
| --- | --- | --- |
| 1.0 | — | Initial evaluation & testing strategy draft. |
| 1.1 | 29 Dec 2026 | Added Stage 03 repeatable English evaluation dataset and honest local mock-retrieval baseline metrics (English vs. raw KN/HI). |
| 1.2 | 29 Dec 2026 | Completed Stage 09 automated regression, guardrail, security/privacy, cross-session isolation, and deployment readiness verification. Live Supabase pgvector recall benchmark remains pending user-supplied Supabase credentials. |

---

**Document owner:** CampusGenie Project Team\
**Next review:** After live Supabase pgvector ingestion and production smoke test