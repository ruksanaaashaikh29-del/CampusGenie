# CampusGenie — Supabase PostgreSQL + pgvector Setup (Stage 08)

All database credentials stay strictly in backend environment variables (Render / local server `.env`). Never place `SUPABASE_SERVICE_ROLE_KEY` in React or any `VITE_*` variable.

## 1. Apply Migrations

Run these SQL scripts in your Supabase project SQL Editor (or via `supabase db push` once linked):

1. `migrations/0001_campusgenie_schema.sql` — enables `pgcrypto` and `vector`, creates `documents`, `document_chunks` (`vector(768)` + generated `tsvector` FTS + HNSW & GIN indexes), `campus_events`, `study_plans`, enables RLS with default-deny for `anon`/`authenticated`, and registers the parameterized `match_document_chunks_hybrid` RPC.
2. `migrations/0002_seed_demo_events.sql` *(optional)* — seeds the 6 fictional Northstar Institute of Technology demo events.

`conversations` and `messages` tables are intentionally omitted to honor the frozen temporary-session architecture.

## 2. Backend Environment Variables

Set these on your Express backend host (Render or local `.env`):

- `SUPABASE_URL` — your Supabase project URL (`https://<project-ref>.supabase.co`).
- `SUPABASE_SERVICE_ROLE_KEY` — backend-only service-role key.
- `GEMINI_API_KEY` — required for `gemini-embedding-2` query and ingestion embeddings.
- `GEMINI_EMBEDDING_MODEL` — defaults to `gemini-embedding-2`.
- `GEMINI_EMBEDDING_DIMENSIONS` — defaults to `768` (must match the `vector(768)` column).
- `SUPABASE_REQUEST_TIMEOUT_MS` — defaults to `10000`.

When `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, and `GEMINI_API_KEY` are configured, the backend automatically switches from mock repositories to Supabase repositories and `supabase_hybrid` retrieval. Otherwise it stays explicitly on mock stores and reports `integrations.supabase: "not_configured"` and `integrations.rag: "hybrid_mock"` on `GET /api/health`.

## 3. Ingest the 9 Knowledge Base TXT Files

With backend env vars set:

```bash
bunx tsx backend/src/scripts/ingestToSupabase.ts
```

This runs the Stage 03 cleaner and structure-aware chunker, excludes `Multilingual-Test-Queries.txt` from chunk indexing, generates `gemini-embedding-2` vectors in batches, and upserts `documents` + `document_chunks` into Supabase.
