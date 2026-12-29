# 04. Database & Vector Schema

**Project:** CampusGenie\
**Document ID:** CG-DOC-004\
**Version:** 1.2\
**Status:** Stage 08 Implemented (SQL Migration, RLS & Adapters Ready — Live Project Credentials Pending)\
**Priority:** Critical

## 1. Purpose

Define the database structure required to store institutional documents, document chunks, vector embeddings, events, user information and application records.

## 2. Database Technology

**Selected:** Supabase PostgreSQL with pgvector.

Reasons:

* Relational and vector data can coexist.
* Supports SQL queries and relationships.
* Supports PostgreSQL Full-Text Search.
* Supports Row Level Security.
* Reduces the need to maintain a separate vector database.

Reference: https://supabase.com/docs/guides/ai/vector-columns

## 3. Proposed Database Entities

### 3.1 documents

Stores document-level information.

Suggested fields:

* document_id
* title
* document_type
* department
* description
* source_owner
* authority_level
* confidentiality_level
* version
* status
* effective_from
* effective_until
* uploaded_at
* updated_at

### 3.2 document_chunks

Stores processed document sections.

Suggested fields:

* chunk_id
* document_id
* chunk_content
* chunk_index
* section_title
* page_number
* department
* access_level
* content_hash
* created_at

### 3.3 embeddings

Stores vector representations or supports vector columns in the chunk table.

Suggested fields:

* embedding_id
* chunk_id
* embedding
* embedding_model
* embedding_version
* created_at

**Recommendation:** Start with a vector column associated with document chunks unless multiple embedding models or versions create a clear need for a separate table.

### 3.4 users

Stores application user profiles.

Suggested fields:

* user_id
* institutional_identifier
* role
* department
* account_status
* created_at

Authentication credentials must be managed by the authentication provider, not stored as plain text.

### 3.5 campus_events

Stores structured campus event information.

Suggested fields:

* event_id
* event_name
* description
* event_category
* department
* venue
* start_datetime
* end_datetime
* registration_deadline
* registration_url
* event_status
* created_at
* updated_at

### 3.6 conversations *(Superseded for Demo — Optional Future Reference)*

> **Frozen Stage 01 Decision:** Conversation history is **temporary** and must **not** be permanently stored in Supabase for the demo release. Context continuity is handled via ephemeral session storage and rolling summarisation. This table schema is preserved solely for reference if persistent history is approved in a future release.

Suggested fields (if ever enabled):

* conversation_id
* user_id
* created_at
* updated_at

### 3.7 messages *(Superseded for Demo — Optional Future Reference)*

> **Frozen Stage 01 Decision:** See §3.6 above. Not created or used in the temporary-session demo architecture.

Suggested fields (if ever enabled):

* message_id
* conversation_id
* role
* content
* created_at

### 3.8 study_plans — Later Phase

Stores student study plans.

Suggested fields:

* plan_id
* user_id
* plan_title
* planning_period
* preferences
* generated_schedule
* status
* created_at
* updated_at

## 4. Entity Relationship Overview

Documents\
↓\
Document Chunks\
↓\
Vector Embeddings

Users\
↓\
Conversations\
↓\
Messages

Users\
↓\
Study Plans

Campus Events\
↓\
Structured Event Retrieval

## 5. Retrieval Design

### Semantic search

* Compare query embeddings with stored chunk embeddings.
* Return relevant chunks.
* Apply access and metadata filters.

### Keyword search

* Search exact terms, subject codes, dates and rule IDs.
* Use PostgreSQL Full-Text Search.

### Hybrid search

* Combine semantic and keyword results.
* Apply ranking and evidence checks.
* Return the most relevant authorized chunks.

## 6. Live Campus Events Function Calling

CampusGenie should retrieve live event information directly from the database.

Workflow:

1. Student asks about upcoming events.
2. Backend determines that structured event retrieval is appropriate.
3. Gemini may request an approved event-retrieval function.
4. Backend validates the requested function and arguments.
5. Backend executes a parameterized database query.
6. Results are returned to the model.
7. Gemini generates a readable response.
8. Backend validates and returns the result.

**Important:** Gemini must never receive direct database credentials or unrestricted database access. Function calling is a request for the backend to perform an approved operation, not permission for the model to execute arbitrary SQL.

## 7. Access Control

* Use role-based access control.
* Apply Row Level Security where appropriate.
* Enforce authorization in the backend.
* Separate public institutional information from restricted records.
* Never trust frontend role information as authorization.
* Keep administrative operations restricted.

## 8. Data Integrity

* Use primary and foreign keys.
* Prevent duplicate document ingestion.
* Maintain document version history.
* Validate date ranges.
* Use appropriate indexes.
* Use transactions for related updates.
* Track document status and approval.

## 9. Security Requirements

* No Supabase service-role key in React.
* No Gemini API key in React.
* Restrict database access to authorized backend operations.
* Apply RLS to sensitive tables.
* Avoid logging confidential records.
* Use parameterized queries.
* Review backup and recovery requirements.

## 10. Performance Considerations

* Add vector indexes when justified by dataset size and evaluation.
* Index frequently filtered metadata fields.
* Index foreign keys and frequently queried dates.
* Monitor query latency.
* Avoid retrieving unnecessarily large chunks.
* Evaluate vector index recall against exact search results.

## 11. Testing Requirements

* Database relationship validation.
* Duplicate document detection.
* Vector search correctness.
* Full-text search correctness.
* Hybrid retrieval quality.
* RLS authorization tests.
* Unauthorized event retrieval tests.
* Data retention and deletion tests.
* Database backup and recovery tests.

## 12. Finalized in Stage 08 & Remaining Operational Items

* **Finalized SQL schema:** `backend/supabase/migrations/0001_campusgenie_schema.sql` (`documents`, `document_chunks`, `campus_events`, `study_plans`, with `conversations` and `messages` excluded per frozen temporary-session decision).
* **Embedding model & dimensions:** `gemini-embedding-2` with `outputDimensionality: 768` (`vector(768)` column, configurable via `GEMINI_EMBEDDING_DIMENSIONS`).
* **Vector & FTS indexes:** HNSW cosine index (`vector_cosine_ops`) on `document_chunks.embedding` and GIN index on generated `fts tsvector`.
* **RLS & RPC security:** Default-deny RLS for `anon` and `authenticated`, full scoped backend access for `service_role`, and parameterized `match_document_chunks_hybrid` SQL RPC (pgvector cosine + `websearch_to_tsquery` + RRF fusion).
* **Pending live operations (user-supplied credentials required):** Supabase project migration execution, knowledge-base vector ingestion (`bunx tsx backend/src/scripts/ingestToSupabase.ts`), backup schedule, and live deployment verification (Stage 09).

## 13. Acceptance Criteria

* All required entities are defined.
* Document-to-chunk relationships work correctly.
* Vector and keyword retrieval are supported.
* Events can be retrieved through approved backend functions.
* Sensitive information is protected by authorization.
* Database performance is measurable.

## 14. References

* Supabase pgvector: https://supabase.com/docs/guides/ai/vector-columns
* Supabase Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security
* Supabase Hybrid Search: https://supabase.com/docs/guides/ai/hybrid-search

## 15. Revision History

| Version | Date | Summary |
| --- | --- | --- |
| 1.0 | — | Initial database & vector schema draft. |
| 1.1 | 29 Dec 2026 | Marked `conversations` and `messages` tables superseded for the demo release per frozen temporary-session decision; reaffirmed Supabase pgvector integration is deferred until after mock-backed stages. |
| 1.2 | 29 Dec 2026 | Finalized Stage 08 SQL migration, `vector(768)` HNSW + GIN FTS indexes, default-deny RLS policies, parameterized `match_document_chunks_hybrid` RPC, backend PostgREST adapters, and `gemini-embedding-2` ingestion helper (live project verification pending credentials). |

---

**Document owner:** CampusGenie Project Team\
**Next review:** After live Supabase migration and Stage 09 release audit