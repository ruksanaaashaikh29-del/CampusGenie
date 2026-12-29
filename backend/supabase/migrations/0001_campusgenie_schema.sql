-- =============================================================================
-- CampusGenie Stage 08 — Supabase PostgreSQL + pgvector Schema & RLS Migration
-- Institution: Northstar Institute of Technology (Fictional Demo Institution)
--
-- Frozen Stage 01 Architecture Note:
--   `conversations` and `messages` tables are intentionally NOT created.
--   Conversation history remains ephemeral (in-memory session state with
--   rolling summarisation) for the demo release.
--
-- Embedding Vector Dimension:
--   Configured for 768 dimensions matching GEMINI_EMBEDDING_DIMENSIONS=768
--   with model `gemini-embedding-2` (outputDimensionality: 768).
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS vector;

-- -----------------------------------------------------------------------------
-- Shared updated_at trigger helper
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.cg_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- 1. documents — Institutional knowledge base registry
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.documents (
  document_id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  category TEXT NOT NULL,
  department TEXT NOT NULL,
  description TEXT NOT NULL,
  source_owner TEXT NOT NULL,
  authority_level TEXT NOT NULL CHECK (
    authority_level IN (
      'institutional_policy',
      'department_academic',
      'administrative_notice',
      'evaluation_reference'
    )
  ),
  confidentiality_level TEXT NOT NULL CHECK (
    confidentiality_level IN (
      'public',
      'internal',
      'confidential',
      'restricted_personal_data'
    )
  ),
  version TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (
    status IN ('draft', 'active', 'inactive', 'superseded')
  ),
  content_hash TEXT NOT NULL,
  effective_from TIMESTAMPTZ NOT NULL,
  effective_until TIMESTAMPTZ,
  is_mock_demo_data BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT documents_effective_window_chk CHECK (
    effective_until IS NULL OR effective_until >= effective_from
  )
);

CREATE INDEX IF NOT EXISTS idx_documents_status_access
  ON public.documents (status, confidentiality_level, authority_level);
CREATE INDEX IF NOT EXISTS idx_documents_dept_category
  ON public.documents (department, category);

DROP TRIGGER IF EXISTS trg_documents_updated_at ON public.documents;
CREATE TRIGGER trg_documents_updated_at
  BEFORE UPDATE ON public.documents
  FOR EACH ROW
  EXECUTE FUNCTION public.cg_set_updated_at();

-- -----------------------------------------------------------------------------
-- 2. document_chunks — Structured chunks with pgvector + Full-Text Search
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.document_chunks (
  chunk_id TEXT PRIMARY KEY,
  document_id TEXT NOT NULL REFERENCES public.documents(document_id) ON DELETE CASCADE,
  document_version TEXT NOT NULL,
  chunk_index INTEGER NOT NULL CHECK (chunk_index >= 0),
  content TEXT NOT NULL,
  section_title TEXT NOT NULL,
  page_number INTEGER CHECK (page_number IS NULL OR page_number > 0),
  department TEXT NOT NULL,
  category TEXT NOT NULL,
  access_level TEXT NOT NULL CHECK (
    access_level IN (
      'public',
      'internal',
      'confidential',
      'restricted_personal_data'
    )
  ),
  content_hash TEXT NOT NULL,
  embedding vector(768),
  embedding_model TEXT,
  has_pending_confirmation BOOLEAN NOT NULL DEFAULT FALSE,
  pending_items JSONB NOT NULL DEFAULT '[]'::jsonb,
  citation_label TEXT,
  fts tsvector GENERATED ALWAYS AS (
    to_tsvector(
      'english',
      coalesce(section_title, '') || ' ' ||
      coalesce(content, '') || ' ' ||
      coalesce(department, '') || ' ' ||
      coalesce(category, '')
    )
  ) STORED,
  is_mock_demo_data BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT document_chunks_doc_ver_idx_uq UNIQUE (document_id, document_version, chunk_index)
);

CREATE INDEX IF NOT EXISTS idx_document_chunks_doc_ver
  ON public.document_chunks (document_id, document_version);
CREATE INDEX IF NOT EXISTS idx_document_chunks_metadata
  ON public.document_chunks (department, category, access_level);
CREATE INDEX IF NOT EXISTS idx_document_chunks_fts
  ON public.document_chunks USING GIN (fts);
CREATE INDEX IF NOT EXISTS idx_document_chunks_embedding_hnsw
  ON public.document_chunks USING hnsw (embedding vector_cosine_ops);

-- -----------------------------------------------------------------------------
-- 3. campus_events — Structured Live Campus Events
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.campus_events (
  event_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  department TEXT NOT NULL,
  venue TEXT NOT NULL,
  start_datetime TIMESTAMPTZ NOT NULL,
  end_datetime TIMESTAMPTZ NOT NULL,
  registration_deadline TIMESTAMPTZ,
  registration_url TEXT,
  is_mock_demo_data BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT campus_events_time_window_chk CHECK (end_datetime >= start_datetime)
);

CREATE INDEX IF NOT EXISTS idx_campus_events_start
  ON public.campus_events (start_datetime);
CREATE INDEX IF NOT EXISTS idx_campus_events_dept_category
  ON public.campus_events (department, category);

DROP TRIGGER IF EXISTS trg_campus_events_updated_at ON public.campus_events;
CREATE TRIGGER trg_campus_events_updated_at
  BEFORE UPDATE ON public.campus_events
  FOR EACH ROW
  EXECUTE FUNCTION public.cg_set_updated_at();

-- -----------------------------------------------------------------------------
-- 4. study_plans — Session-scoped AI Study Planner schedules
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.study_plans (
  plan_id TEXT PRIMARY KEY,
  session_ref TEXT NOT NULL,
  title TEXT NOT NULL,
  planning_period TEXT NOT NULL,
  preferences JSONB NOT NULL DEFAULT '{}'::jsonb,
  slots JSONB NOT NULL DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (
    status IN ('draft', 'active', 'archived')
  ),
  is_mock_demo_data BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_study_plans_session_ref
  ON public.study_plans (session_ref);

DROP TRIGGER IF EXISTS trg_study_plans_updated_at ON public.study_plans;
CREATE TRIGGER trg_study_plans_updated_at
  BEFORE UPDATE ON public.study_plans
  FOR EACH ROW
  EXECUTE FUNCTION public.cg_set_updated_at();

-- -----------------------------------------------------------------------------
-- Row Level Security (RLS) — Default deny for anon/authenticated;
-- Express backend executes scoped queries with service_role credentials.
-- -----------------------------------------------------------------------------
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.document_chunks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campus_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_plans ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.documents FROM anon, authenticated;
REVOKE ALL ON TABLE public.document_chunks FROM anon, authenticated;
REVOKE ALL ON TABLE public.campus_events FROM anon, authenticated;
REVOKE ALL ON TABLE public.study_plans FROM anon, authenticated;

DROP POLICY IF EXISTS documents_service_role_all ON public.documents;
CREATE POLICY documents_service_role_all
  ON public.documents
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS document_chunks_service_role_all ON public.document_chunks;
CREATE POLICY document_chunks_service_role_all
  ON public.document_chunks
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS campus_events_service_role_all ON public.campus_events;
CREATE POLICY campus_events_service_role_all
  ON public.campus_events
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS study_plans_service_role_all ON public.study_plans;
CREATE POLICY study_plans_service_role_all
  ON public.study_plans
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

-- -----------------------------------------------------------------------------
-- Hybrid Search RPC: pgvector cosine + PostgreSQL FTS + RRF fusion
-- Strictly parameterized; excludes inactive and evaluation_reference documents.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.match_document_chunks_hybrid(
  query_text TEXT,
  query_embedding vector(768),
  match_count INTEGER DEFAULT 5,
  allowed_access_levels TEXT[] DEFAULT ARRAY['public', 'internal']::TEXT[],
  filter_department TEXT DEFAULT NULL,
  filter_category TEXT DEFAULT NULL,
  filter_document_id TEXT DEFAULT NULL,
  include_mock_data BOOLEAN DEFAULT TRUE,
  exclude_pending_confirmation BOOLEAN DEFAULT FALSE,
  full_text_weight DOUBLE PRECISION DEFAULT 1.0,
  semantic_weight DOUBLE PRECISION DEFAULT 1.0,
  rrf_k INTEGER DEFAULT 60
)
RETURNS TABLE (
  chunk_id TEXT,
  document_id TEXT,
  document_title TEXT,
  document_version TEXT,
  section_title TEXT,
  content TEXT,
  page_number INTEGER,
  department TEXT,
  category TEXT,
  access_level TEXT,
  citation_label TEXT,
  has_pending_confirmation BOOLEAN,
  pending_items JSONB,
  is_mock_demo_data BOOLEAN,
  keyword_score DOUBLE PRECISION,
  semantic_score DOUBLE PRECISION,
  rrf_score DOUBLE PRECISION
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public, extensions
AS $$
WITH eligible_chunks AS (
  SELECT
    c.chunk_id,
    c.document_id,
    d.title AS document_title,
    c.document_version,
    c.section_title,
    c.content,
    c.page_number,
    c.department,
    c.category,
    c.access_level,
    coalesce(c.citation_label, '[' || c.document_id || ', ' || c.section_title || ']') AS citation_label,
    c.has_pending_confirmation,
    c.pending_items,
    c.is_mock_demo_data,
    c.embedding,
    c.fts
  FROM public.document_chunks c
  INNER JOIN public.documents d
    ON d.document_id = c.document_id
   AND d.version = c.document_version
  WHERE d.status = 'active'
    AND d.authority_level <> 'evaluation_reference'
    AND d.confidentiality_level = ANY(allowed_access_levels)
    AND c.access_level = ANY(allowed_access_levels)
    AND (include_mock_data OR (NOT d.is_mock_demo_data AND NOT c.is_mock_demo_data))
    AND (NOT exclude_pending_confirmation OR NOT c.has_pending_confirmation)
    AND (filter_document_id IS NULL OR c.document_id = filter_document_id)
    AND (filter_department IS NULL OR lower(c.department) = lower(filter_department))
    AND (filter_category IS NULL OR lower(c.category) = lower(filter_category))
),
full_text AS (
  SELECT
    ec.chunk_id,
    ts_rank_cd(ec.fts, websearch_to_tsquery('english', query_text))::double precision AS score,
    row_number() OVER (
      ORDER BY ts_rank_cd(ec.fts, websearch_to_tsquery('english', query_text)) DESC, ec.chunk_id ASC
    ) AS rank_ix
  FROM eligible_chunks ec
  WHERE length(btrim(coalesce(query_text, ''))) > 0
    AND ec.fts @@ websearch_to_tsquery('english', query_text)
  LIMIT GREATEST(match_count * 4, 20)
),
semantic AS (
  SELECT
    ec.chunk_id,
    (1 - (ec.embedding <=> query_embedding))::double precision AS score,
    row_number() OVER (
      ORDER BY ec.embedding <=> query_embedding ASC, ec.chunk_id ASC
    ) AS rank_ix
  FROM eligible_chunks ec
  WHERE query_embedding IS NOT NULL
    AND ec.embedding IS NOT NULL
  LIMIT GREATEST(match_count * 4, 20)
),
combined AS (
  SELECT
    coalesce(ft.chunk_id, sm.chunk_id) AS chunk_id,
    ft.score AS keyword_score,
    sm.score AS semantic_score,
    (
      coalesce(full_text_weight / (GREATEST(rrf_k, 1) + ft.rank_ix), 0.0) +
      coalesce(semantic_weight / (GREATEST(rrf_k, 1) + sm.rank_ix), 0.0)
    )::double precision AS rrf_score
  FROM full_text ft
  FULL OUTER JOIN semantic sm ON sm.chunk_id = ft.chunk_id
)
SELECT
  ec.chunk_id,
  ec.document_id,
  ec.document_title,
  ec.document_version,
  ec.section_title,
  ec.content,
  ec.page_number,
  ec.department,
  ec.category,
  ec.access_level,
  ec.citation_label,
  ec.has_pending_confirmation,
  ec.pending_items,
  ec.is_mock_demo_data,
  cb.keyword_score,
  cb.semantic_score,
  cb.rrf_score
FROM combined cb
INNER JOIN eligible_chunks ec ON ec.chunk_id = cb.chunk_id
ORDER BY cb.rrf_score DESC, coalesce(cb.semantic_score, 0) DESC, ec.chunk_id ASC
LIMIT LEAST(GREATEST(coalesce(match_count, 5), 1), 20);
$$;

REVOKE ALL ON FUNCTION public.match_document_chunks_hybrid(
  TEXT, vector, INTEGER, TEXT[], TEXT, TEXT, TEXT, BOOLEAN, BOOLEAN, DOUBLE PRECISION, DOUBLE PRECISION, INTEGER
) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.match_document_chunks_hybrid(
  TEXT, vector, INTEGER, TEXT[], TEXT, TEXT, TEXT, BOOLEAN, BOOLEAN, DOUBLE PRECISION, DOUBLE PRECISION, INTEGER
) TO service_role;
