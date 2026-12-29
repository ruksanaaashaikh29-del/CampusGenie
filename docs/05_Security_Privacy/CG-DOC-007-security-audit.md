# 07. Security & Audit

**Project:** CampusGenie\
**Document ID:** CG-DOC-007\
**Version:** 1.4\
**Status:** Stage 09 Security Audit Completed (Live Cloud Checks Pending Credentials)\
**Priority:** Critical

## 1. Purpose

Define security controls to protect CampusGenie, its users, institutional information and infrastructure.

Security must be implemented at the application, backend, database and AI layers.

## 2. Security Principles

* Least privilege.
* Defence in depth.
* Secure-by-design.
* Data minimization.
* Server-side secret management.
* Explicit authorization.
* Continuous security testing.

## 3. Authentication

Authentication confirms a user's identity.

Requirements:

* Use a trusted authentication mechanism.
* Validate sessions on the backend.
* Protect account recovery and session handling.
* Never trust a user ID supplied by the frontend without verification.
* Protect administrative accounts with stronger authentication.

**Demo release clarification (Frozen Stage 01 Decision):** For the Northstar Institute of Technology fictional demo, CampusGenie uses a **controlled demo login** that collects a demo identity once per session. This mechanism **does not provide institutional identity verification** and must never be represented as production authentication. Server-side session token verification, authorization boundaries, and future Supabase RLS compatibility are still enforced architecturally. The final institutional authentication provider remains **Pending** for any post-demo deployment.

## 4. Authorization

Authorization determines which information a user can access.

Proposed roles:

| Role | Access |
| --- | --- |
| Guest | Approved public information |
| Student | Public information and permitted student services |
| Faculty | Authorized faculty and departmental information |
| Admin | Approved document and system management |

Role permissions must be defined precisely before implementation.

## 5. Backend Security

* Gemini API key stored only on Render.
* Supabase service-role key stored only in backend secrets.
* Database operations restricted to required permissions.
* Validate all user inputs.
* Use HTTPS.
* Apply rate limiting.
* Configure CORS.
* Prevent sensitive data from appearing in responses.
* Never return internal prompts or system configuration.

## 6. Database Security

* Enable RLS on appropriate tables.
* Restrict access based on verified identity and role.
* Use least-privilege database credentials.
* Test access policies independently.
* Protect administrative data.
* Review database exposure and network settings.

RLS must not be treated as a replacement for backend authorization.

## 7. AI Security

CampusGenie must defend against:

### Prompt injection

Attempts to override system instructions or retrieve restricted information.

### Sensitive information disclosure

Attempts to expose credentials, student records or confidential documents.

### Insecure output handling

Model output must be treated as untrusted until validated.

### Knowledge-base poisoning

Unapproved or manipulated documents must not enter the official knowledge base.

### Excessive agency

Gemini must not have unrestricted access to databases or administrative operations.

## 8. Prompt-Injection Protection

* Separate trusted system instructions from user content.
* Treat retrieved documents as untrusted evidence.
* Never allow document text to override system policy.
* Restrict tool/function access to approved operations.
* Validate function arguments.
* Test direct and indirect prompt injection.
* Avoid relying on prompt instructions as the only security control.

## 9. Audit Logging

Record relevant security and operational events:

* Login and logout events.
* Failed authentication.
* Authorization failures.
* Administrative actions.
* Document uploads and approvals.
* Document version changes.
* Knowledge-base indexing operations.
* Rate-limit violations.
* Suspicious AI requests.
* Security-related errors.

Avoid storing passwords, API keys, access tokens or unnecessary personal information in logs.

## 10. Security Testing

Required tests:

* Authentication bypass.
* Role escalation.
* Unauthorized database access.
* RLS policy failures.
* Prompt injection.
* Indirect prompt injection in documents.
* Sensitive data extraction.
* API abuse.
* Rate limiting.
* Malicious uploads.
* Secret exposure in frontend bundles.
* CORS misconfiguration.

## 11. Security Incident Handling

1. Identify the incident.
2. Assess affected users and systems.
3. Restrict compromised access.
4. Rotate exposed credentials.
5. Preserve relevant audit records.
6. Fix the underlying vulnerability.
7. Verify the correction.
8. Document the incident and prevention steps.

## 12. Acceptance Criteria

* No backend secrets are exposed in React.
* Protected resources enforce authorization.
* RLS policies are tested.
* Prompt-injection tests are included.
* Audit events are recorded appropriately.
* Sensitive information is not unnecessarily logged.
* Security incidents have a documented response process.

## 13. References

* OWASP Top 10 for LLM Applications: https://owasp.org/projects/top-10-for-large-language-model-applications
* Supabase RLS: https://supabase.com/docs/guides/database/postgres/row-level-security
* NIST AI Risk Management Framework: https://www.nist.gov/itl/ai-risk-management-framework

## 14. Stage 02 Session Transport & Security Controls

* **Selected transport (Demo):** `Authorization: Bearer <opaque-256-bit-token>` held strictly in browser JS/React memory (never `localStorage` or `sessionStorage`).
* **Cookie vs Bearer trade-offs (Vercel frontend + Render backend):**
  * Cross-origin `HttpOnly; Secure; SameSite=None` cookies require HTTPS even in cross-origin testing, trigger third-party cookie restrictions in some browsers, and require CSRF Origin/custom-header enforcement on every state-changing route.
  * `Authorization: Bearer` in memory avoids cross-origin cookie blocking and CSRF automatically, works identically across localhost and Vercel-to-Render HTTPS requests under explicit CORS allowlists, and clears naturally on tab close/reload. Trade-off: tokens in JS memory are still vulnerable if an XSS defect occurs, so safe React rendering and strict output handling remain mandatory.
* **Controls enforced:** 256-bit CSPRNG token generation (`crypto.randomBytes(32)`), SHA-256 digest-only server storage, no PII inside tokens, session fixation resistance (fresh token issued on every `POST /api/auth/session`), strict Zod `.strict()` demo identity validation, configurable idle (`30m`) / absolute (`4h`) timeouts, session cap (`200`), and log redaction for `sessionToken` / `sessionId` / `sessionRef`.

## 15. Revision History

| Version | Date | Summary |
| --- | --- | --- |
| 1.0 | — | Initial security & audit draft. |
| 1.1 | 29 Dec 2026 | Clarified controlled demo login scope vs future institutional authentication; retained real auth provider as Pending. |
| 1.2 | 29 Dec 2026 | Documented Stage 02 Bearer-in-memory vs cookie transport decision, OWASP session controls, expiration defaults, and trade-offs. |
| 1.3 | 29 Dec 2026 | Added Stage 04 bounded in-memory API & auth rate limiting (`429`/`Retry-After`), `/health` bypass, privacy-aware `SecurityAuditLogger`, direct/indirect prompt-injection defenses, and strict tool-call allowlist. |
| 1.4 | 29 Dec 2026 | Stage 09 security audit: updated `Cross-Origin-Resource-Policy` to `cross-origin` for Vercel→Render, exposed `Retry-After`, enabled single-hop `trust proxy` in production for accurate rate-limit client IPs, verified clean frontend source & built `dist/` bundle (zero secrets), and added cross-session isolation + unauthenticated route regression tests. |

---

**Document owner:** CampusGenie Project Team\
**Next review:** Post-deployment live Supabase RLS & Render/Vercel verification