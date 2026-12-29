# 17. Performance, Scalability & Cost Plan

**Project:** CampusGenie\
**Document ID:** CG-DOC-017\
**Version:** 1.0\
**Status:** Draft — Usage Estimates Pending\
**Priority:** High

## 1. Purpose

Define how CampusGenie will manage response speed, resource consumption, API usage and infrastructure costs while supporting future growth.

## 2. Performance Objectives

CampusGenie should:

* Return responses within a reasonable time.
* Retrieve relevant evidence efficiently.
* Avoid unnecessary Gemini calls.
* Prevent excessive token usage.
* Handle expected concurrent requests.
* Remain responsive as the knowledge base grows.

## 3. Performance Measurement

Measure the following separately:

| Component | Measurement |
| --- | --- |
| Frontend | Initial load time |
| Backend | API processing time |
| Database | Query latency |
| Vector search | Retrieval latency |
| Keyword search | Search latency |
| Gemini | Model response time |
| Complete request | End-to-end latency |

Track P50, P95 and P99 latency where appropriate.

## 4. Main Performance Risks

### Slow backend startup

Render free services may spin down after inactivity.

Impact:

* Slow first request.
* Poor user experience.

Mitigation:

* Understand hosting limits.
* Use an appropriate paid plan if reliable availability is required.

### Expensive model calls

Large prompts and unnecessary context increase token consumption.

Mitigation:

* Retrieve only relevant chunks.
* Limit conversation history.
* Monitor token usage.
* Set output limits.

### Inefficient retrieval

Large result sets and poorly indexed queries increase latency.

Mitigation:

* Use appropriate PostgreSQL indexes.
* Tune vector retrieval.
* Evaluate metadata filtering.
* Monitor query performance.

### Excessive requests

Repeated or abusive requests can increase costs.

Mitigation:

* Apply rate limits.
* Validate input.
* Introduce request quotas where appropriate.

## 5. Cost Components

| Component | Cost Consideration |
| --- | --- |
| React hosting | Vercel plan and usage |
| Express hosting | Render plan and usage |
| Database | Supabase storage and compute limits |
| Vector search | Database resource consumption |
| Gemini | Input and output token usage |
| Embeddings | Embedding API usage |
| OCR / Vision | Image processing usage |
| Speech-to-text | Audio processing usage |
| Monitoring | Additional service costs |
| Storage | Uploaded files and retained data |

Actual costs depend on current provider pricing, selected plans, region and usage.

## 6. Gemini Cost Management

Monitor:

* Requests per user.
* Input tokens.
* Output tokens.
* Average tokens per response.
* Embedding usage.
* Model-specific pricing.
* Failed and retried requests.

Strategies:

* Use concise system prompts.
* Avoid sending entire documents.
* Limit unnecessary conversation history.
* Cache safe, non-personal, repeatable results when appropriate.
* Select models based on evaluated quality and cost.

## 7. Database Cost Management

* Monitor database size.
* Monitor vector index growth.
* Remove obsolete indexed chunks safely.
* Avoid unnecessary duplicate embeddings.
* Review query efficiency.
* Monitor storage and compute consumption.

## 8. Scalability Strategy

### Initial stage

* Single Express backend service.
* Supabase PostgreSQL.
* Hybrid retrieval.
* Limited initial knowledge base.
* Controlled user access.

### Growth stage

* Improve database indexing.
* Introduce caching where useful.
* Optimize retrieval and prompt context.
* Increase backend resources.
* Improve monitoring and alerting.

### Advanced stage

* Consider background ingestion workers.
* Introduce asynchronous processing for large uploads.
* Evaluate read replicas or other database scaling options if justified.
* Consider separate services only when measured bottlenecks require them.

Do not introduce distributed infrastructure before actual usage justifies it.

## 9. Caching Strategy

Potential caching candidates:

* Public campus events.
* Public academic calendar.
* Repeated non-personal institutional questions.
* Reusable retrieval results where document versions are tracked.

Do not cache private student responses across users.

Invalidate cached content when source documents change.

## 10. Capacity Planning

Before public release, estimate:

* Expected registered users.
* Daily active users.
* Peak concurrent users.
* Average questions per user.
* Average tokens per request.
* Knowledge-base size.
* Average upload volume.
* Expected event queries.
* Study planner usage.

These figures must be collected or agreed rather than invented.

## 11. Budget Controls

* Set provider usage alerts where available.
* Monitor daily and monthly spending.
* Restrict expensive operations.
* Apply upload limits.
* Apply per-user rate limits.
* Review unusual usage.
* Keep development and production usage separate.

## 12. Trade-offs

| Strategy | Benefit | Trade-off |
| --- | --- | --- |
| Free hosting | Low initial cost | Availability and resource limitations |
| Larger models | Potentially stronger answers | Higher cost and latency |
| Reranking | Better retrieval relevance | Additional processing |
| Caching | Lower repeated-query cost | Invalidation complexity |
| More infrastructure | Greater scaling options | Operational complexity |

## 13. Acceptance Criteria

* Infrastructure usage is measurable.
* Gemini consumption is monitored.
* Database performance is measured.
* Rate limits are enforced.
* Cost estimates are based on actual provider pricing.
* Scaling decisions are evidence-based.
* No unexpected expensive feature is enabled without review.

---

**Document owner:** CampusGenie Project Team\
**Next review:** Before public launch and after initial usage measurements