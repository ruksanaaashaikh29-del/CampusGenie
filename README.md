# CampusGenie

Hybrid RAG-based AI Campus Assistant for **Northstar Institute of Technology** *(fictional demo institution)*.

> **Current status:** **Stage 09 — Complete (Release Readiness Audit & Deployment Configs Ready).**  
> All Stages 00–09 software deliverables are implemented and verified with automated tests. Live Supabase migration/ingestion and Vercel/Render cloud deployments remain ready for your account credentials.

---

## Architecture Overview

Single Git repository preserving the root React/Vite frontend alongside a dedicated Express backend:

```text
/
├── src/                    # React + Vite + TypeScript frontend (Vercel target)
│   ├── components/         # Session entry, chat, citations, events, notice, voice, planner
│   ├── config/             # Public VITE_* environment config reader
│   ├── services/           # HTTP API boundary (Express /api/* only)
│   └── types/              # Frontend-only API contract types
├── backend/
│   ├── knowledge-base/     # 9 manual fictional Northstar TXT source files
│   ├── supabase/           # PostgreSQL + pgvector migrations, RLS, seed, and setup runbook
│   └── src/                # Node.js + Express + TypeScript backend (Render target)
│       ├── config/         # Zod environment validation
│       ├── controllers/    # Health, session, chat, events, notice, voice, study planner
│       ├── middleware/     # Request ID, security headers, CORS, rate limit, auth, errors
│       ├── repositories/   # Interfaces + Mock & Supabase PostgREST/RPC adapters
│       ├── routes/         # Modular /api router
│       ├── scripts/        # Manual KB-to-Supabase ingestion CLI
│       ├── services/       # AI/Gemini, retrieval, guardrails, RAG, media, planner, session
│       ├── types/          # Backend domain and API contracts
│       ├── utils/          # AppError hierarchy & redacted JSON logger
│       ├── app.ts          # Testable Express app factory
│       └── server.ts       # Standalone production server entrypoint
├── docs/                   # 18 aligned project docs (CG-DOC-001 through CG-DOC-018)
├── tests/                  # Vitest + Supertest + React Testing Library suite
├── vercel.json             # Vercel SPA hosting & browser security headers
├── render.yaml             # Render backend Blueprint & health check config
├── server.ts               # Unified single-port dev server (Express + Vite middleware)
└── .env.example            # Placeholder-only environment template
```

---

## Features Delivered

- **Ask CampusGenie Chat (Hybrid RAG + Citations):** Evidence-grounded answers with verified source citations, pending-confirmation warnings, fabricated-citation stripping, and rolling conversation summarisation.
- **Controlled Demo Sessions (Temporary Only):** CSPRNG opaque Bearer token kept strictly in React memory (zero `localStorage`/`sessionStorage`), SHA-256 digest-only server storage, idle/absolute timeouts, and no permanent `conversations`/`messages` database tables.
- **Guardrails & Security:** Campus-only domain enforcement, direct & indirect prompt-injection defenses, access-level filtering, rate limiting (`429` + `Retry-After`), redacted structured logging, and strict backend-only secret boundaries.
- **Post-Core Features:** Live Campus Events, Multilingual support (`EN` / `ಕನ್ನಡ` / `हिन्दी`), Snap a Notice (transient image validation & analysis), Voice Input (transient audio transcription), and AI Study Planner (structured Zod-validated JSON with conflict detection).
- **Supabase PostgreSQL + pgvector Ready:** Idempotent SQL migration with `vector(768)` HNSW index, generated `tsvector` GIN full-text index, default-deny RLS policies, parameterized `match_document_chunks_hybrid` RPC, `gemini-embedding-2` adapter, and runtime auto-switching when env vars are set.

---

## Package Manager

**Authoritative package manager:** **Bun** (`bun.lock`).  
Do not introduce competing lockfiles (`package-lock.json`, `pnpm-lock.yaml`, `yarn.lock`).

---

## Environment Variables

Copy `.env.example` to `.env` for local overrides (never commit `.env`):

| Variable | Scope | Purpose |
| --- | --- | --- |
| `NODE_ENV` | Backend | `development` \| `test` \| `production` |
| `PORT` | Backend | HTTP listen port (default `3000`) |
| `CORS_ALLOWED_ORIGINS` | Backend | Comma-separated explicit origins (wildcards rejected) |
| `REQUEST_BODY_LIMIT` | Backend | Max JSON/form body size (default `100kb`) |
| `LOG_LEVEL` | Backend | `debug` \| `info` \| `warn` \| `error` \| `silent` |
| `API_VERSION` | Backend | Reported by `GET /api/health` |
| `GEMINI_API_KEY` | Backend only | Gemini API key for chat, vision, audio, and embeddings |
| `GEMINI_MODEL` | Backend only | Default `gemini-helium` |
| `GEMINI_EMBEDDING_MODEL` | Backend only | Default `gemini-embedding-2` |
| `GEMINI_EMBEDDING_DIMENSIONS` | Backend only | Default `768` (matches SQL `vector(768)`) |
| `SUPABASE_URL` | Backend only | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Backend only | Supabase service-role credential (never in frontend) |
| `APP_URL` | Backend | Runtime hosted origin injected by platform |
| `VITE_API_BASE_URL` | Frontend public | Empty for same-origin dev; Render API origin on Vercel |

---

## Commands

```bash
bun install                                      # Install dependencies from bun.lock
bun run dev                                      # Start Express + Vite middleware dev server (port 3000)
bun run build                                    # Build frontend static bundle (dist/)
bun run build:backend                            # Bundle standalone backend (backend/dist/server.js)
bun run start                                    # Run standalone backend (backend/src/server.ts)
bun run test                                     # Run full Vitest suite (backend + frontend)
bun run typecheck                                # TypeScript strict check (tsc --noEmit)
bun run lint                                     # ESLint check
bun run format:check                             # Prettier formatting check
bunx tsx backend/src/scripts/ingestToSupabase.ts # Ingest 9 KB TXT files into Supabase pgvector
```

---

## Deployment Checklist

1. **Supabase:** Apply `backend/supabase/migrations/0001_campusgenie_schema.sql` (and optionally `0002_seed_demo_events.sql`), then run `bunx tsx backend/src/scripts/ingestToSupabase.ts` with backend env vars configured. See `backend/supabase/README.md`.
2. **Render (Backend):** Deploy using `render.yaml` (`node backend/dist/server.js`, health check `/api/health`). Set `GEMINI_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `APP_URL`, and `CORS_ALLOWED_ORIGINS` (your Vercel origin).
3. **Vercel (Frontend):** Deploy using `vercel.json` (`dist/`). Set `VITE_API_BASE_URL` to your deployed Render backend origin.
4. **Smoke Check:** Confirm `GET /api/health` returns `200` with `gemini: "configured"`, `supabase: "configured"`, and `rag: "supabase_hybrid"`.
