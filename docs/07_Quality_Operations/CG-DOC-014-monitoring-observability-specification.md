# 14. Monitoring & Observability Specification

**Project:** CampusGenie\
**Document ID:** CG-DOC-014\
**Version:** 1.0\
**Status:** Draft — Pending Monitoring Design\
**Priority:** High

## 1. Purpose

Define how CampusGenie monitors application health, retrieval behaviour, AI performance, errors, security events and resource consumption.

## 2. Monitoring Objectives

* Detect service failures.
* Identify slow responses.
* Diagnose poor retrieval.
* Track Gemini API failures.
* Monitor database performance.
* Detect unusual request patterns.
* Track API usage and costs.
* Identify citation and grounding failures.

## 3. Monitoring Layers

### Frontend

Monitor:

* Application loading failures.
* API connection failures.
* UI errors.
* User feedback.
* Client-side performance.

### Backend

Monitor:

* Request volume.
* Response latency.
* HTTP errors.
* Authentication failures.
* Rate-limit events.
* Gemini API errors.
* Processing failures.

### Database

Monitor:

* Connection failures.
* Query latency.
* Vector search performance.
* Database resource usage.
* Failed transactions.
* Storage usage.

### AI and RAG

Monitor:

* Retrieval latency.
* Retrieved chunk count.
* Retrieval relevance metrics from evaluation.
* Evidence insufficiency.
* Citation validation failures.
* Token usage.
* Model response latency.

## 4. Request Traceability

Assign a request ID to each request.

Use it to correlate:

* Frontend request.
* Backend processing.
* Database retrieval.
* Gemini request.
* Response validation.
* Final result.

Do not use sensitive personal information as trace identifiers.

## 5. Important Metrics

| Metric | Purpose |
| --- | --- |
| Request count | Usage |
| Error rate | Reliability |
| P95 latency | User experience |
| Database latency | Retrieval performance |
| Gemini latency | AI performance |
| Token usage | Cost control |
| Retrieval failure rate | RAG quality |
| Citation failure rate | Answer trustworthiness |
| Rate-limit events | Abuse monitoring |

## 6. Logging Requirements

Logs should capture:

* Timestamp.
* Request ID.
* Processing stage.
* Status.
* Error category.
* Latency.
* Non-sensitive diagnostic information.

Never log:

* API keys.
* Passwords.
* Authentication tokens.
* Unnecessary PII.
* Full confidential document content.

## 7. Alerting

Define alerts for:

* Backend unavailable.
* Database connection failure.
* High error rates.
* Unusual request volume.
* Excessive Gemini usage.
* Repeated authorization failures.
* Elevated response latency.
* Repeated retrieval or citation failures.

Thresholds must be configured after establishing a baseline.

## 8. Incident Diagnosis Workflow

Issue Detected\
↓\
Identify Request or Service\
↓\
Check Backend Logs\
↓\
Check Database and Retrieval\
↓\
Check Gemini Status and Errors\
↓\
Identify Root Cause\
↓\
Apply Correction\
↓\
Verify Recovery

## 9. Monitoring Tools

Initial options:

* Render service logs and metrics.
* Supabase dashboard and database monitoring.
* Vercel deployment and runtime information.
* Gemini usage and API monitoring.

Additional observability services may be introduced when justified by usage.

## 10. Privacy Requirements

* Redact sensitive information.
* Restrict log access.
* Define retention periods.
* Avoid logging raw uploaded documents unnecessarily.
* Review monitoring providers' data processing practices.

## 11. Acceptance Criteria

* Backend health can be monitored.
* Failures are traceable.
* Gemini usage is measurable.
* Database latency is observable.
* Sensitive information is not unnecessarily logged.
* Critical service failures generate alerts.

---

**Document owner:** CampusGenie Project Team\
**Next review:** Before public deployment