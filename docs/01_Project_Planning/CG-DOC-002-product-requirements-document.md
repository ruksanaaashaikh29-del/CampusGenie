# CampusGenie — Product Requirements Document (PRD)

**Document ID:** CG-DOC-002\
**Version:** 0.2\
**Status:** Under Review — Aligned with Frozen Stage 01 Decisions\
**Project:** CampusGenie (Northstar Institute of Technology — Fictional Demo Institution)\
**Document Owner:** CampusGenie Project Team\
**Last Updated:** 29 December 2026

---

# 1. Product Overview

## 1.1 Product Name

CampusGenie — AI-Powered Campus Assistant.

## 1.2 Product Description

CampusGenie is a Hybrid Retrieval-Augmented Generation (RAG) based AI Campus Assistant designed to help students access institutional information through a conversational interface.

It retrieves relevant information from an approved institutional knowledge base and generates context-grounded responses using the Gemini API.

The application combines:

* Semantic vector search.
* Keyword-based full-text search.
* Structured database retrieval.
* AI-powered response generation.
* Multilingual communication.
* Secure access to institutional information.

CampusGenie will also provide additional capabilities such as an AI Study Planner, live campus-event retrieval, voice input and image-based notice explanation.

## 1.3 Product Vision

To provide students with a reliable, accessible and intelligent campus information assistant that simplifies access to institutional knowledge.

## 1.4 Primary Objective

Build a secure, maintainable and scalable campus chatbot that:

1. Answers college-related questions using approved institutional information.
2. Provides relevant source references.
3. Rejects unrelated questions.
4. Protects sensitive institutional and student information.
5. Supports multiple Indian languages.
6. Provides useful academic assistance through structured AI features.

---

# 2. Technology Stack

The following technologies form the selected architectural baseline.

| Component | Technology | Responsibility |
| --- | --- | --- |
| Frontend | React | Chat interface and user interactions |
| Backend | Express.js | Business logic, APIs and security |
| AI Provider | Gemini API | AI generation and supported multimodal processing |
| Database | Supabase PostgreSQL | Institutional and application data |
| Vector Search | pgvector | Semantic retrieval |
| Keyword Search | PostgreSQL Full-Text Search | Exact keyword retrieval |
| Backend Hosting | Render | Express application hosting |
| Frontend Hosting | Vercel | React application hosting |
| Version Control | GitHub | Source and documentation management |

## 2.1 Mandatory Security Principle

All sensitive operations must remain on the backend.

* React must never contain:

* Gemini API keys.

* Supabase service-role keys.

* Database passwords.

* Private authentication secrets.

* Administrative credentials.

The frontend communicates with Express through authenticated HTTPS APIs.

Express performs authorization, retrieval and Gemini requests before returning validated responses.

---

# 3. Target Users

The following user categories are proposed.

## 3.1 Guest

* Access permitted public campus information.
* Ask general questions about available institutional information.
* Cannot access restricted student or faculty records.

## 3.2 Student

* Ask academic and campus-related questions.
* Access authorized timetables.
* View campus events.
* Use the AI Study Planner.
* Submit voice and image inputs.
* Access information permitted for their account.

## 3.3 Faculty

* Access permitted academic information.
* Retrieve relevant department information.
* Use authorized faculty functions if introduced.

## 3.4 Administrator

* Manage institutional knowledge-base documents.
* Approve, update or remove documents.
* Manage access permissions.
* Maintain campus events.
* Review relevant audit records.

**Pending:** Exact faculty permissions, administrative responsibilities and account-management workflows must be finalized in the Security & Audit document.

---

# 4. Product Scope

## 4.1 Core Features

The following features form the complete CampusGenie product scope.

| Feature | Description |
| --- | --- |
| AI Campus Chatbot | Conversational campus information assistant |
| Hybrid RAG | Combines semantic and keyword retrieval |
| Source Citations | Identifies supporting documents and sections |
| Campus-only Guardrails | Rejects unrelated questions |
| Authentication | Identifies users and controls access |
| Timetable Retrieval | Retrieves department-specific timetable information |
| Multilingual Support | Supports English and selected Indian languages |
| Live Events | Retrieves current campus events from the database |
| AI Study Planner | Generates structured study schedules |
| Voice Input | Converts speech into text for chatbot queries |
| Image Upload | Extracts information from uploaded campus notices |
| Privacy & Security | Protects institutional and personal information |

## 4.2 Out of Scope

The following are not part of the initial product requirements unless approved later:

* General-purpose internet search chatbot.
* Unrestricted personal AI assistant.
* Automatic modification of official college records.
* Automatic approval of uploaded institutional notices.
* Autonomous multi-agent system.
* Direct execution of sensitive administrative operations by the AI.

---

# 5. Functional Requirements

## FR-01: Conversational Chat Interface

CampusGenie must provide a conversational interface inspired by ChatGPT.

### Requirements

* Display the product identity as "Ask CampusGenie".
* Provide a message input area.
* Display user and assistant messages distinctly.
* Support loading and error states.
* Allow users to start a new conversation.
* Display source references with relevant answers.
* Support responsive desktop and mobile layouts.
* Provide appropriate feedback when an answer is unavailable.

### Acceptance Criteria

* Users can submit text questions.
* Responses appear in the conversation interface.
* Failed requests display understandable error messages.
* Citations are displayed when supporting sources are available.
* The interface does not expose backend credentials or internal configuration.

---

## FR-02: Hybrid RAG Retrieval

CampusGenie must retrieve relevant information from its approved institutional knowledge base.

### Retrieval methods

**1. Semantic Search**

Uses embeddings to retrieve information based on meaning and context.

**2. Keyword Search**

Uses PostgreSQL Full-Text Search to identify exact terms, codes, dates and phrases.

**3. Structured Database Retrieval**

Uses PostgreSQL queries for structured information such as events and timetable records.

**4. Result Combination**

Combines relevant retrieval results using an appropriate ranking strategy, such as Reciprocal Rank Fusion (RRF).

### Requirements

* Retrieve only approved and authorized information.
* Apply metadata and access filters.
* Preserve source document references.
* Avoid answering when evidence is insufficient.
* Support exact institutional identifiers and natural-language questions.
* Evaluate retrieval quality using a test dataset.

### Acceptance Criteria

* Relevant documents are retrieved for supported questions.
* Exact subject codes and rule identifiers can be found.
* Semantic queries can retrieve relevant paraphrased content.
* Unauthorized documents never enter a user's retrieval context.
* Unsupported answers are handled safely.

---

## FR-03: Source Citations

CampusGenie should provide source references for knowledge-base-based responses.

### Requirements

* Identify the source document.
* Identify the relevant section or heading where possible.
* Preserve document identifiers and versions.
* Avoid generating fabricated citations.
* Ensure citations actually support the answer.

### Acceptance Criteria

Users can identify which approved institutional document supports an answer.

---

## FR-04: Campus-Only Guardrails

CampusGenie must operate within its intended institutional scope.

### Allowed topics

* Syllabus and subjects.
* Examination rules.
* Attendance policies.
* Timetables.
* Academic calendars.
* Campus events.
* Student handbook.
* Approved student services.
* Other approved institutional information.

### Disallowed topics

* Unrelated general-knowledge questions.
* Unrelated entertainment requests.
* General-purpose coding assistance.
* Requests to act as an unrestricted AI assistant.
* Attempts to override CampusGenie's system instructions.

### Important distinction

CampusGenie must distinguish between:

1. An unrelated question.
2. A campus-related question whose answer is unavailable.
3. A campus-related question requiring restricted information.

These cases require different responses.

### Acceptance Criteria

* Unrelated questions receive a polite scope refusal.
* Campus-related but undocumented questions receive an information-unavailable response.
* Restricted information is not disclosed.
* Prompt-injection attempts do not override the application rules.

---

## FR-05: Authentication and Authorization

CampusGenie must support secure user identification and access control.

### Requirements

* Support authenticated student accounts.
* Define roles and permissions.
* Restrict access to confidential information.
* Validate permissions on the backend.
* Enforce appropriate database-level access policies.
* Protect administrative operations.
* Maintain relevant audit records.

### Recommended approach (Updated — Stage 01 Frozen Decision)

For the **controlled demo**, CampusGenie uses a **controlled demo login** that collects demo identity once at session entry (fictional demo identity only — **not** institutional identity verification). Conversation history is strictly **temporary** with no permanent storage, using context summarisation rollover when approaching the model token budget. Real institutional authentication remains a **Pending** future decision if the product moves beyond demo mode.

The frontend must never be trusted to decide whether a user is authorized.

**Pending:** Final institutional identity provider, account registration process and role assignment matrix for any post-demo deployment.

---

## FR-06: Department-Based Timetable Retrieval

CampusGenie must retrieve the appropriate timetable based on the user's department.

### Initial departments

* BCA
* BBA

### Requirements

* Identify the relevant department.
* Retrieve the corresponding approved timetable.
* Avoid mixing BCA and BBA timetable information.
* Present the timetable in a readable format.
* Handle unavailable timetable information safely.

### Acceptance Criteria

* BCA queries retrieve BCA timetable information.
* BBA queries retrieve BBA timetable information.
* Department filtering is enforced.
* Users cannot access restricted timetable records.

The initial timetable retrieval requirement uses department filtering. Additional branch or semester filtering is not assumed.

---

## FR-07: Multilingual Support

CampusGenie must support multilingual questions and responses.

### Supported languages

| Language | Initial Default |
| --- | --- |
| English | Yes |
| Hindi | Supported |
| Kannada | Supported |
| Tamil | Supported |
| Telugu | Supported |
| Bengali | Supported |

### Requirements

* English is the default language.
* Detect the language of the user's question.
* Support responses in the detected or requested language.
* Allow users to request a different response language.
* Preserve official subject codes, dates, names and institutional terminology.
* Avoid changing the meaning of examination and attendance rules during translation.
* Provide a safe fallback when language detection is uncertain.

### Acceptance Criteria

* English questions receive English responses by default.
* Supported Indian-language questions can be understood and answered.
* Translated answers remain grounded in approved institutional sources.
* Important institutional terms remain accurate.

---

## FR-08: Live Campus Events

CampusGenie must retrieve live campus-event information from the database.

### Requirements

* Store structured campus-event records.
* Retrieve events through backend-controlled database operations.
* Use Gemini function calling when an event-related question requires a database lookup.
* Validate function arguments.
* Restrict the function to permitted read operations.
* Return relevant event details.

### Example event information

* Event name.
* Description.
* Date.
* Start and end time.
* Venue.
* Department.
* Registration information.
* Event status.

### Acceptance Criteria

* Users can ask about upcoming campus events.
* Event information comes from the database.
* Updated records are reflected in subsequent retrievals.
* The AI cannot directly execute arbitrary database queries.

---

## FR-09: AI Study Planner

CampusGenie must provide an AI-powered study planner that generates a structured weekly timetable.

### Inputs

The planner may collect:

* Subjects.
* Available study hours.
* Preferred study times.
* Examination dates.
* Study priorities.
* Topics requiring additional revision.
* Break preferences.

### Processing

1. Collect student preferences.
2. Retrieve relevant syllabus information.
3. Consider examination dates where available.
4. Generate a structured study plan.
5. Validate the generated structure.
6. Check scheduling conflicts and constraints.
7. Display the weekly timetable.

### Output requirements

* Structured JSON.
* Day-wise schedule.
* Subject and topic.
* Start and end time.
* Activity type.
* Duration.
* Break periods where applicable.

### Important technical requirement

Gemini structured output can constrain generated responses to a defined JSON schema. However, the backend must still validate the schedule, including time conflicts, invalid durations and missing fields.

The AI must not invent official examination dates or syllabus content.

### Acceptance Criteria

* Valid study preferences produce a structured weekly plan.
* The output follows the approved JSON schema.
* Conflicting time slots are detected.
* Missing academic information is not fabricated.
* The React frontend renders the schedule as a weekly timetable.

---

## FR-10: Voice Input

CampusGenie must support voice-based questions.

### Requirements

* Allow users to activate microphone input.
* Capture speech with user permission.
* Convert speech into text.
* Allow users to review the transcript.
* Send the transcript through the existing chatbot API.
* Reuse existing authentication and guardrails.
* Handle microphone permission denial and transcription errors.

### Acceptance Criteria

* Users can submit spoken campus-related questions.
* Transcribed text enters the same RAG workflow as typed text.
* Unsupported or unclear speech is handled gracefully.
* Voice input does not bypass security controls.

---

## FR-11: Image Upload — Snap a Notice

CampusGenie must allow students to upload campus-related images and notices.

### Requirements

* Accept supported image formats.
* Validate file type and size.
* Extract readable text through an appropriate OCR or vision-processing approach.
* Allow users to ask questions about the uploaded notice.
* Explain the notice using extracted content.
* Identify unclear or unreadable text.
* Apply privacy and file-retention controls.

### Security requirements

* Treat uploaded images as untrusted input.
* Detect and defend against prompt injection contained in image text.
* Do not automatically add uploaded notices to the authoritative knowledge base.
* Require administrative review before an uploaded notice becomes an official source.
* Prevent uploaded content from exposing restricted records.

### Acceptance Criteria

* Supported campus notices can be processed.
* Extracted information can be explained.
* Unreadable content is reported rather than invented.
* Uploaded content cannot override system instructions.
* Temporary uploads follow the defined retention policy.

---

# 6. Knowledge Base Requirements

## 6.1 Initial Knowledge Base

The approved initial document inventory includes:

1. Student Handbook.
2. Computer Science Syllabus.
3. Campus Events.
4. Multilingual Test Queries.
5. Exam & Attendance Rules.
6. BCA Timetable.
7. Academic Calendar & Holidays.
8. BCA Syllabus & Subject Directory.
9. BBA Syllabus & Subject Directory.

## 6.2 Document Management

Each document should have appropriate metadata:

* Document ID.
* Document title.
* Document category.
* Department.
* Version.
* Last updated date.
* Source authority.
* Access classification.
* Approval status.

## 6.3 Knowledge Base Rules

* Only approved documents may be used for authoritative answers.
* Outdated documents must be identifiable.
* Duplicate documents must be managed.
* Confidential documents must have access restrictions.
* Updates must trigger appropriate re-indexing.
* Source references must remain traceable.

---

# 7. Non-Functional Requirements

## NFR-01: Security

* Protect all sensitive credentials.
* Use HTTPS.
* Apply backend authorization.
* Enforce least-privilege access.
* Implement rate limiting.
* Validate user inputs and uploaded files.
* Protect against prompt injection.
* Prevent sensitive information disclosure.
* Maintain security audit records.

## NFR-02: Privacy

* Minimize collection of personal information.
* Define retention and deletion policies.
* Avoid logging unnecessary PII.
* Inform users about relevant data processing.
* Restrict access to personal records.
* Review applicable Indian data-protection requirements.

## NFR-03: Reliability

* Handle database and Gemini API failures.
* Provide understandable error messages.
* Avoid fabricated answers when retrieval fails.
* Prevent duplicate or inconsistent ingestion.
* Support recovery from failed operations.

## NFR-04: Performance

* Optimize database queries.
* Limit unnecessary Gemini API calls.
* Control retrieved context size.
* Use appropriate retrieval limits.
* Monitor response latency.
* Avoid unnecessary reranking or multi-stage model calls.

Numerical performance targets will be established after initial benchmarking.

## NFR-05: Scalability

* Use modular backend components.
* Separate ingestion from query processing.
* Keep structured data separate from unstructured document retrieval where appropriate.
* Design for future document growth.
* Introduce background processing when ingestion or media workloads justify it.

## NFR-06: Maintainability

* Maintain clear document and API boundaries.
* Version prompts and model configurations.
* Maintain architecture decision records.
* Use automated tests.
* Keep development, preview and production environments separate.

## NFR-07: Accessibility and Usability

* Responsive mobile and desktop interface.
* Readable typography.
* Clear input and error states.
* Keyboard-accessible interactions.
* Appropriate language handling.
* Accessible controls for voice and image uploads.

---

# 8. User Interface Requirements

## 8.1 Design Direction

Use a ChatGPT-inspired interface under the identity:

**Ask CampusGenie**

The interface should be familiar, minimal and easy for students to use.

## 8.2 Main Interface Components

* Application header.
* CampusGenie identity.
* New conversation option.
* Conversation area.
* Message input.
* Send button.
* Voice input control.
* Image upload control.
* Source citation display.
* Loading indicator.
* Error and refusal messages.
* Study Planner entry point.
* Responsive mobile layout.

## 8.3 Interaction Principles

* Keep the main chat interface uncluttered.
* Make advanced features easy to discover.
* Clearly distinguish generated answers from source references.
* Show useful feedback during processing.
* Never expose internal prompts, API credentials or database configuration.

Detailed screens and component specifications belong in Document 09 — Frontend Reference / UI.

---

# 9. Development Phases

All approved product features remain part of the intended complete product vision. Per **Stage 01 Frozen Decisions** and `CG-DOC-018`, **mock-backed implementation precedes Supabase PostgreSQL + pgvector integration**, which occurs in a later stage after core functionality is verified.

## Stage Sequence (Authoritative — aligned with CG-DOC-018)

* **Foundation & Core Platform (Stages 01–06):** Architecture lock, repository interfaces & ephemeral session manager, manual knowledge base & mock-backed Hybrid RAG, guardrails & security, Gemini provider & RAG orchestration, React UI (`Ask CampusGenie`).
* **Academic Intelligence & Multimodal Features (Post-Core, Preserved):** Live campus-event retrieval with function calling, Multilingual Support (English default; Hindi, Kannada, Tamil, Telugu, Bengali), Notice Image Upload (`Snap a Notice`), Voice Input, and AI Study Planner (structured JSON + conflict validation + weekly timetable UI).
* **Database Integration:** Supabase PostgreSQL + pgvector replaces mock repository adapters via the same repository interfaces, with Full-Text Search and RLS policies.
* **Production Readiness:** Comprehensive security/privacy/retrieval/performance evaluation, observability, deployment verification (Vercel + Render), and release checklist.

**Important:** Phases describe implementation order, not whether a feature belongs to the final product.

---

# 10. Testing and Acceptance Strategy

Testing must occur throughout development.

| Testing Category | Required Validation |
| --- | --- |
| Unit Testing | Individual services and business logic |
| Integration Testing | React, Express, Gemini and Supabase interactions |
| Retrieval Testing | Relevant document retrieval |
| Answer Quality | Grounded and accurate responses |
| Citation Testing | Correct source references |
| Prompt Injection | Malicious user and document instructions |
| Domain Guardrails | Unrelated question rejection |
| Authorization | Unauthorized record access prevention |
| Privacy Testing | Sensitive data leakage |
| Rate Limiting | Excessive request handling |
| Multilingual Testing | Language detection and response quality |
| Planner Testing | JSON schema and schedule conflicts |
| Voice Testing | Transcription accuracy and error handling |
| Image Testing | OCR quality and malicious embedded instructions |
| Performance Testing | Latency and concurrent requests |

## 10.1 Minimum Release Acceptance Conditions

A release must not be approved unless:

* Core campus questions retrieve relevant information.
* Unsupported answers are handled safely.
* Unauthorized information cannot be retrieved.
* Sensitive credentials are not exposed in frontend assets.
* Prompt-injection tests are performed.
* Rate limiting is verified.
* Privacy checks are completed.
* Unit and integration tests pass.
* Known limitations are documented.

---

# 11. Risks and Constraints

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Poor knowledge-base quality | Incorrect answers | Source validation and document review |
| Outdated documents | Misleading information | Versioning and update tracking |
| Prompt injection | Unsafe AI behaviour | Input, retrieval and output controls |
| Credential exposure | Unauthorized API/database access | Backend-only secret management |
| Gemini API failure | Chatbot unavailable | Error handling and controlled fallback |
| Retrieval mismatch | Incorrect responses | Hybrid retrieval evaluation |
| Excessive token usage | Higher API costs | Context and token management |
| Render cold starts | Slow initial responses | Measure latency and consider hosting upgrade |
| Image processing abuse | Security and cost risks | File validation, limits and rate controls |
| Poor multilingual accuracy | Misleading translations | Language-specific evaluation |
| Planner conflicts | Unusable schedules | Deterministic backend validation |

---

# 12. Cost and Resource Considerations

The project should initially target a low-cost deployment.

Potential costs include:

* Gemini API usage.
* Supabase database and storage usage.
* Render hosting.
* Vercel hosting.
* Image and voice processing.
* Logging and monitoring.

### Cost-control requirements

* Monitor model token consumption.
* Set request limits.
* Limit upload size.
* Avoid unnecessary model calls.
* Use appropriate embedding and generation models.
* Evaluate free-tier limitations before production deployment.
* Establish usage alerts and budget thresholds where supported.

No claim of permanently free production hosting should be assumed.

---

# 13. Success Metrics

The following metrics should be measured after the initial implementation.

| Metric | What It Measures |
| --- | --- |
| Retrieval Precision | Relevance of retrieved documents |
| Retrieval Recall | Coverage of relevant information |
| Answer Groundedness | Whether answers are supported by evidence |
| Citation Accuracy | Whether citations support the answer |
| Domain Guardrail Accuracy | Correct handling of unrelated questions |
| Unauthorized Access Rate | Prevention of access violations |
| Response Latency | Time taken to answer |
| API Cost per Query | AI usage efficiency |
| Multilingual Quality | Accuracy across supported languages |
| Planner Validity | Validity of generated schedules |
| Voice Transcription Quality | Speech recognition performance |
| Image Extraction Quality | Accuracy of notice text extraction |

Numeric targets will be established using baseline evaluation results rather than arbitrary assumptions.

---

# 14. Dependencies

The PRD depends on the following supporting documents:

* CG-DOC-003: RAG Pipeline & Ingestion Specification.
* CG-DOC-004: Database & Vector Schema.
* CG-DOC-005: System Architecture.
* CG-DOC-006: API & Workflow Specification.
* CG-DOC-007: Security & Audit.
* CG-DOC-008: Data Privacy.
* CG-DOC-009: Frontend Reference / UI.
* CG-DOC-010: Evaluation & Testing.
* CG-DOC-011: Knowledge Base & Data Source Registry.
* CG-DOC-012: Guardrails & Responsible AI Specification.
* CG-DOC-013: Prompt & Model Management.

---

# 15. Pending Decisions

The following decisions require confirmation before implementation:

 1. Final authentication provider and account registration process.
 2. Exact permissions for Guest, Student, Faculty and Administrator.
 3. Gemini generation model and embedding model.
 4. Whether multilingual retrieval uses multilingual embeddings or an additional query-normalization strategy.
 5. Final voice transcription and image extraction services.
 6. File upload size, supported formats and retention periods.
 7. Study Planner scheduling constraints and user preferences.
 8. Initial concurrent-user and response-time targets.
 9. Hosting plan and operational budget.
10. Final institutional data ownership and approval workflow.

---

# 16. Reference Standards and Technical Documentation

The following references should guide implementation and future reviews:

* OWASP Application Security Verification Standard (ASVS): https://owasp.org/www-project-application-security-verification-standard/
* OWASP Top 10 for Large Language Model Applications: https://owasp.org/www-project-top-10-for-large-language-model-applications/
* NIST AI Risk Management Framework: https://www.nist.gov/itl/ai-risk-management-framework
* Supabase Hybrid Search: https://supabase.com/docs/guides/ai/hybrid-search
* Supabase Row Level Security: https://supabase.com/docs/guides/database/postgres/row-level-security
* Gemini Structured Output: https://ai.google.dev/gemini-api/docs/structured-output
* Vercel Environment Variables: https://vercel.com/docs/environment-variables
* Digital Personal Data Protection Act and Rules: https://www.meity.gov.in/

Applicable legal obligations and commencement provisions must be checked before production deployment.

---

# 17. Final Product Definition

CampusGenie is a secure, multilingual, Hybrid RAG-based AI Campus Assistant built using React, Express, Gemini API and Supabase PostgreSQL with pgvector.

It provides grounded campus information, academic assistance, live event retrieval, structured study planning, voice interaction and image-based notice explanation.

The system must maintain institutional scope restrictions, protect sensitive information and ensure that AI-generated responses are grounded in approved data.

All approved features must be implemented and tested according to the development roadmap.

## 18. Revision History

| Version | Date | Summary |
| --- | --- | --- |
| 0.1 | 29 Dec 2026 | Initial PRD draft. |
| 0.2 | 29 Dec 2026 | Aligned institution to Northstar Institute of Technology (fictional), updated FR-05 to controlled demo login + temporary session history, and synchronized phase ordering with CG-DOC-018 and frozen Stage 01 decisions. |

**End of Document — CG-DOC-002**