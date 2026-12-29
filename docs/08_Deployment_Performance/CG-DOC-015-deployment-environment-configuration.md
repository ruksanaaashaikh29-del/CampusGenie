# 15. Deployment & Environment Configuration

**Project:** CampusGenie\
**Document ID:** CG-DOC-015\
**Version:** 1.1\
**Status:** Stage 09 Deployment Configs Ready (`vercel.json`, `render.yaml`, `backend/supabase/README.md`)\
**Priority:** High

## 1. Purpose

Define the deployment architecture and environment configuration required to deploy CampusGenie reproducibly.

## 2. Selected Platforms

| Component | Platform |
| --- | --- |
| Frontend | Vercel |
| Backend | Render |
| Database | Supabase |
| Vector extension | pgvector |
| AI provider | Google Gemini API |
| Version control | GitHub |

## 3. Deployment Architecture

GitHub Repository\
↙　　　　　　　　　↘\
Vercel　　　　　　 Render\
React Frontend　　 Express Backend\
　　　　　　　　　↙　　　↘\
　　　　　　 Supabase　 Gemini API

## 4. Environment Separation

Maintain separate configurations for:

### Development

* Local frontend.
* Local backend.
* Development database or isolated test data.
* Development Gemini configuration.

### Preview / Testing

* Preview frontend deployment.
* Test backend configuration.
* Test data.
* Controlled API usage.

### Production

* Production frontend.
* Production backend.
* Production database.
* Production secrets.
* Approved knowledge base.

Never use real student data in development unless explicitly authorized and protected.

## 5. Secret Management

### Backend secrets — Render

Examples of secret categories:

* Gemini API key.
* Supabase backend credentials.
* Authentication secrets.
* Other private service credentials.

### Frontend configuration — Vercel

May contain:

* Public backend API base URL.
* Public application configuration.

Must not contain:

* Gemini API key.
* Supabase service-role key.
* Private database credentials.
* Authentication signing secrets.

Vercel documentation explains the distinction between public frontend values and server-side secrets: https://vercel.com/docs/environment-variables

## 6. Deployment Workflow

 1. Development is completed locally.
 2. Unit tests are executed.
 3. Changes are reviewed.
 4. Changes are pushed to GitHub.
 5. Vercel deploys the frontend.
 6. Render deploys the backend.
 7. Environment variables are verified.
 8. Backend-to-database connectivity is checked.
 9. Gemini connectivity is checked.
10. End-to-end tests are performed.
11. Production release is approved.

## 7. Deployment Responsibilities

### Vercel

* React hosting.
* Frontend builds.
* Preview deployments.
* Production deployment.
* Public frontend configuration.

### Render

* Express hosting.
* Backend environment variables.
* Backend logs.
* Health checks.
* Service configuration.

### Supabase

* PostgreSQL.
* pgvector.
* Database access policies.
* Database backups and monitoring.

### Gemini

* AI inference.
* Model usage monitoring.
* API key management.

## 8. Deployment Security

* HTTPS.
* Server-side secret management.
* Restricted CORS.
* Database least privilege.
* Protected GitHub repository settings.
* Dependency updates.
* Deployment review.
* Credential rotation.
* Separate production and development configuration.

## 9. Important Hosting Limitations

Render's free web services can spin down after 15 minutes without inbound traffic and may take about a minute to restart. Their local filesystem is ephemeral. Therefore, do not use local backend storage for permanent uploads or database records.

Source: https://render.com/docs/free

Render service details: https://render.com/docs/web-services

Persistent disk documentation: https://render.com/docs/disks

## 10. Rollback and Recovery

* Keep previous stable releases identifiable.
* Maintain database migration history.
* Back up important data.
* Test recovery procedures.
* Roll back application deployments when necessary.
* Treat database schema rollback separately from frontend/backend rollback.

## 11. Deployment Testing

* Frontend availability.
* Backend health endpoint.
* Database connectivity.
* Gemini API connectivity.
* CORS configuration.
* Secret exposure checks.
* Environment separation.
* API authorization.
* Production build verification.
* Rollback verification.

## 12. Acceptance Criteria

* Frontend and backend deploy independently.
* Secrets are stored securely.
* Production and testing environments are separated.
* Database persistence is not dependent on Render's local filesystem.
* Deployment and recovery procedures are documented.

## 13. References

* Render Web Services: https://render.com/docs/web-services
* Render Free Services: https://render.com/docs/free
* Vercel Environment Variables: https://vercel.com/docs/environment-variables
* Vercel Environments: https://vercel.com/docs/deployments/environments

## 14. Stage 09 Deployment Artifacts

* `vercel.json` — Vite SPA build (`dist/`), SPA rewrite to `/index.html`, and browser security headers (`X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options`).
* `render.yaml` — Standalone Node.js web service Blueprint (`bun run build:backend`, `node backend/dist/server.js`), `/api/health` check, and `sync: false` placeholders for secrets.
* `backend/supabase/migrations/0001_campusgenie_schema.sql` & `0002_seed_demo_events.sql` — Schema, `vector(768)` HNSW + GIN FTS indexes, RLS, hybrid RPC, and optional fictional demo events seed.
* `backend/supabase/README.md` — Step-by-step migration and ingestion runbook.

## 15. Revision History

| Version | Date | Summary |
| --- | --- | --- |
| 1.0 | — | Initial deployment & environment configuration draft. |
| 1.1 | 29 Dec 2026 | Added `vercel.json`, `render.yaml`, cross-origin header hardening (`CORP: cross-origin`, `Retry-After` exposed, production `trust proxy: 1`), and Supabase runbook reference. |

---

**Document owner:** CampusGenie Project Team\
**Next review:** After live Vercel, Render, and Supabase deployment smoke checks