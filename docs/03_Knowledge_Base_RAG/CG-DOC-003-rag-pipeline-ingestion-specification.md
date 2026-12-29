# 03. RAG Pipeline & Ingestion Specification

**Project:** CampusGenie\
**Document ID:** CG-DOC-003\
**Version:** 1.1\
**Status:** Updated — Stage 03 Mock-Backed Pipeline Implemented\
**Priority:** Critical

## 1. Purpose

Define how CampusGenie collects, processes, validates, chunks, embeds, indexes and retrieves institutional information.

The objective is to provide accurate, relevant and traceable answers using approved campus documents.

## 2. Technology Decisions

| Component | Selected Technology |
| --- | --- |
| Backend | Node.js + Express |
| AI model | Gemini API |
| Database | Supabase PostgreSQL |
| Vector search | Supabase pgvector |
| Keyword search | PostgreSQL Full-Text Search |
| Frontend | React |
| Backend hosting | Render |
| Frontend hosting | Vercel |

## 3. Supported Knowledge Sources

Initial knowledge base:

1. Student Handbook
2. Computer Science Syllabus
3. Campus Events
4. Multilingual Test Queries
5. Exam & Attendance Rules
6. BCA Timetable
7. Academic Calendar & Holidays
8. BCA Syllabus & Subject Directory
9. BBA Syllabus & Subject Directory

Documents must be classified before ingestion.

## 4. Document Ingestion Pipeline

### 4.1 Document collection

* Collect institutional documents from approved sources.
* Record document owner and authority.
* Assign a unique document ID.
* Record document version and last-updated date.
* Classify confidentiality and access level.

### 4.2 Extraction

* Extract text from TXT, Markdown, PDF and DOCX documents.
* Support OCR for scanned documents in a later phase.
* Preserve headings, tables, lists and document structure.
* Record extraction failures for review.

### 4.3 Cleaning and validation

* Remove unnecessary formatting and duplicated text.
* Normalize whitespace and encoding.
* Preserve important dates, subject codes, rule IDs and percentages.
* Validate document completeness.
* Reject unapproved or suspicious documents.

### 4.4 Chunking

Use structure-aware chunking rather than arbitrary text splitting.

Recommended approach:

| Document | Chunking Strategy |
| --- | --- |
| Student Handbook | Section-wise |
| Syllabus | Subject and unit-wise |
| Exam Rules | Rule ID-wise |
| Timetable | Structured records |
| Academic Calendar | Event/date-wise |
| Campus Events | Event-wise |

Each chunk should preserve its source heading and document identity.

Chunk size and overlap must be established through retrieval evaluation rather than assumed in advance.

### 4.5 Embedding generation

* Generate embeddings for approved text chunks.
* Use one consistent embedding model and dimension.
* Record the embedding model and version.
* Re-embed documents when the embedding model changes.
* Never mix incompatible embedding dimensions in the same vector index.

### 4.6 Indexing

Store approved chunks and metadata in Supabase PostgreSQL.

Use:

* pgvector for semantic retrieval.
* PostgreSQL Full-Text Search for keyword retrieval.
* Metadata filters for department, category, document version and access level.

## 5. Retrieval Pipeline

CampusGenie uses Hybrid RAG.

 1. Receive a student query.
 2. Validate input and user permissions.
 3. Check whether the query is campus-related.
 4. Normalize the query where necessary.
 5. Perform semantic vector search.
 6. Perform keyword search.
 7. Combine results using a ranking strategy such as Reciprocal Rank Fusion.
 8. Apply metadata and authorization filters.
 9. Optionally rerank the retrieved results.
10. Check whether sufficient evidence exists.
11. Send authorized evidence to Gemini.
12. Validate the generated answer.
13. Return the answer with source references.

## 6. Retrieval Flowchart

Student Query\
↓\
Input Validation and Authorization\
↓\
Campus Domain Check\
↓\
Hybrid Retrieval\
↙　　　　　　　　　↘\
Vector Search　　 Keyword Search\
↘　　　　　　　　　↙\
Result Fusion and Ranking\
↓\
Evidence Validation\
↓\
Gemini Answer Generation\
↓\
Citation and Safety Validation\
↓\
Response to Student

## 7. Grounded Answering Rules

* Answer using approved institutional evidence.
* Do not invent institutional policies.
* Do not treat general Gemini knowledge as official college information.
* Include source document and section references.
* If evidence is insufficient, explain that the information is unavailable in the approved knowledge base.
* Do not expose confidential chunks to unauthorized users.

## 8. Document Updates and Re-indexing

When a document changes:

1. Identify the previous document version.
2. Validate the new document.
3. Compare the content.
4. Reprocess affected chunks.
5. Generate updated embeddings.
6. Replace or deactivate obsolete indexed content.
7. Preserve version history.
8. Test retrieval before publishing the updated version.

Old versions must not remain active accidentally.

## 9. Uploaded Notice Processing — Later Phase

Students may upload or photograph campus notices.

Processing requirements:

* Extract text using OCR or a suitable vision model.
* Treat uploaded content as untrusted.
* Explain the notice using extracted content.
* Do not automatically add uploaded notices to the authoritative knowledge base.
* Require institutional review before official publication.

## 10. Testing Requirements

* Document extraction accuracy.
* Chunk boundary quality.
* Embedding generation failures.
* Exact keyword retrieval.
* Semantic retrieval.
* Hybrid retrieval quality.
* Duplicate document detection.
* Outdated document handling.
* Prompt-injection attempts inside documents.
* Unauthorized retrieval attempts.
* Citation correctness.

## 11. Key Trade-offs

| Decision | Benefit | Trade-off |
| --- | --- | --- |
| Hybrid RAG | Better exact and semantic retrieval | More complex than vector-only search |
| Structure-aware chunking | Preserves institutional context | Requires document-specific rules |
| pgvector | Database and vectors together | Requires PostgreSQL indexing and tuning |
| Reranking | Can improve relevance | Additional latency and cost |
| OCR | Enables notice uploads | Extraction errors require validation |

## 12. Information to Finalize Later

* Embedding model and dimensions.
* Chunk size and overlap.
* Retrieval top-K values.
* Similarity thresholds.
* Reranking model.
* OCR provider.
* Document approval workflow.
* Re-indexing schedule.

## 13. Acceptance Criteria

* Approved documents can be processed successfully.
* Metadata is preserved.
* Hybrid retrieval returns relevant evidence.
* Unauthorized content is excluded.
* Answers include valid source references.
* Unsupported answers are handled safely.
* Document updates do not leave obsolete content active.

## 14. References

* Supabase Vector Columns: https://supabase.com/docs/guides/ai/vector-columns
* Supabase Hybrid Search: https://supabase.com/docs/guides/ai/hybrid-search
* OWASP Top 10 for LLM Applications: https://owasp.org/projects/top-10-for-large-language-model-applications

## 15. Stage 03 Implementation Status (Mock-Backed)

Implemented locally in `backend/src/services/knowledgeBase/` and `backend/src/services/retrieval/`:

* Path-confined TXT ingestion with SHA-256 deduplication and atomic version replacement.
* Separation of embedded metadata/instruction footers (`RAG RETRIEVAL METADATA`, `RETRIEVAL INSTRUCTIONS`, `RAG RETRIEVAL NOTES`, `END OF DOCUMENT`, `DEMO DATA WARNING`) and flagging of `PENDING CONFIRMATION` lines.
* Structure-aware chunking per document category (46 chunks across 8 active sources; `NIT-LANG-TEST-2026-01` excluded from retrieval).
* Mock-backed hybrid retrieval (`keyword` BM25 + `mock_semantic` synonym/trigram + `structured` exact ID/day/event lookup) fused with Reciprocal Rank Fusion (`k = 60`), tagged `isMockRetrieval: true`.
* Real Gemini embeddings, vector storage, and PostgreSQL Full-Text Search remain deferred to Stages 05 and 08.

## 16. Revision History

| Version | Date | Summary |
| --- | --- | --- |
| 1.0 | — | Initial RAG pipeline & ingestion specification draft. |
| 1.1 | 29 Dec 2026 | Documented Stage 03 local mock-backed ingestion, footer stripping, structure-aware chunking, and RRF hybrid retrieval baseline. |

---

**Document owner:** CampusGenie Project Team\
**Next review:** Before Stage 05 Gemini embeddings & Stage 08 Supabase pgvector integration