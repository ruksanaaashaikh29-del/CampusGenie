# 11. Knowledge Base & Data Source Registry

**Project:** CampusGenie\
**Document ID:** CG-DOC-011\
**Version:** 1.1\
**Status:** Updated — Stage 03 Fictional Demo Registry Active\
**Priority:** Critical

## 1. Purpose

Maintain a central registry of all institutional knowledge sources used by CampusGenie.

This document ensures that only approved, relevant, current and correctly classified documents enter the knowledge base.

## 2. Initial Knowledge Base

| No. | Document ID | File | Category | Classification | Chunks (Stage 03) | RAG Status |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `NIT-HBK-2026-01` | `Student-Handbook.txt` | Institutional Policies | Public | 4 | Active (Demo) |
| 2 | `NIT-CSE-SYL-2026-01` | `Computer-Science-Syllabus.txt` | Academic | Public | 4 | Active (Demo) |
| 3 | `NIT-EVT-2026-01` | `Campus-Events.txt` | Events | Public | 3 | Active (Demo) |
| 4 | `NIT-LANG-TEST-2026-01` | `Multilingual-Test-Queries.txt` | Evaluation | Internal | 0 | Excluded (Eval Only — 15 EN/KN/HI queries) |
| 5 | `NIT-EXAM-RULES-2026-01` | `Exam-Attendance-Rules.txt` | Examination | Public | 5 | Active (Demo — contains `PENDING CONFIRMATION` items) |
| 6 | `CG-BCA-TT-001` | `BCA-Timetable.txt` | Timetable | Internal | 7 | Active (Demo — citation ID aligned to `CG-BCA-TT-001`) |
| 7 | `NIT-CAL-2026-27-01` | `Academic-Calendar-Holidays.txt` | Academic Calendar | Public | 3 | Active (Demo — 3 holidays `PENDING CONFIRMATION`) |
| 8 | `CG-BCA-SYL-001` | `BCA-Syllabus-Subject-Directory.txt` | Academic | Public | 10 | Active (Demo) |
| 9 | `CG-BBA-SYL-001` | `BBA-Syllabus-Subject-Directory.txt` | Academic | Public | 10 | Active (Demo) |

All 9 files live strictly under `backend/knowledge-base/source/` (outside `public/`). Total indexed chunks: **46** across 8 active authoritative demo documents. Embedded `RAG RETRIEVAL METADATA`, `RETRIEVAL INSTRUCTIONS`, `RAG RETRIEVAL NOTES`, `END OF DOCUMENT`, `SOURCE CITATION`, and `DEMO DATA WARNING` footers are stripped during Stage 03 ingestion.

## 3. Source Registry Fields

Each document should have:

* Document ID.
* Document title.
* Document category.
* Source owner.
* Department.
* Authority level.
* Confidentiality classification.
* Version.
* Creation date.
* Last updated date.
* Effective date.
* Expiry or review date.
* Approval status.
* Indexing status.
* Storage location.
* Content hash.

## 4. Document Classification

### Public

Information approved for general student access.

Examples:

* Public campus events.
* Published academic calendar.
* General institutional information.

### Internal

Information intended for authenticated institutional users.

Examples:

* Internal departmental instructions.
* Non-public operational information.

### Confidential

Information restricted to specifically authorized users.

Examples:

* Private institutional records.
* Restricted administrative information.

### Restricted Personal Data

Information that identifies or relates to individuals and requires strict access controls.

Examples:

* Student personal records.
* Individual academic records.

Classification must be inherited by indexed chunks.

## 5. Document Approval Workflow

 1. Document is submitted.
 2. Source owner is identified.
 3. Document authenticity is checked.
 4. Confidentiality is classified.
 5. Version and effective date are verified.
 6. Content is reviewed.
 7. Authorized reviewer approves or rejects it.
 8. Approved document enters ingestion.
 9. Retrieval is tested.
10. Document is published to the active knowledge base.

## 6. Document Lifecycle

Proposed statuses:

* Draft
* Submitted
* Under Review
* Approved
* Processing
* Indexed
* Published
* Superseded
* Rejected
* Archived

Only approved and published documents should be available for normal retrieval.

## 7. Duplicate and Outdated Document Prevention

* Use unique document IDs.
* Calculate content hashes.
* Track versions.
* Compare new documents against existing records.
* Identify conflicting institutional policies.
* Deactivate superseded versions.
* Preserve historical records where required.

Do not assume that the newest uploaded file is automatically the most authoritative.

## 8. Authority Rules

When sources conflict:

1. Identify the document owners.
2. Check approval status.
3. Check effective dates.
4. Check authority level.
5. Refer the conflict to an authorized institutional reviewer.
6. Do not allow Gemini to independently decide institutional policy.

## 9. Knowledge Base Update Workflow

Document Change\
↓\
Validation\
↓\
Approval\
↓\
Extraction and Cleaning\
↓\
Chunking and Embedding\
↓\
Indexing\
↓\
Retrieval Testing\
↓\
Publication

## 10. Uploaded Student Notices — Later Phase

Student-uploaded notices are not official knowledge sources.

They must:

* Remain separate from the authoritative registry.
* Be treated as untrusted input.
* Not override existing policies.
* Require institutional approval before becoming official knowledge.

## 11. Review Schedule

Review documents:

* When a policy changes.
* When a new academic session begins.
* When a document expires.
* When a conflict is reported.
* During scheduled knowledge-base audits.

Exact review intervals must be agreed with the institution.

## 12. Acceptance Criteria

* All initial sources have registry entries.
* Each source has an owner and classification.
* Approval status is tracked.
* Duplicate and outdated versions can be identified.
* Confidential content cannot enter public retrieval.
* Document updates are traceable.

## 13. Revision History

| Version | Date | Summary |
| --- | --- | --- |
| 1.0 | — | Initial knowledge-base registry draft. |
| 1.1 | 29 Dec 2026 | Populated Stage 03 registry for all 9 fictional Northstar TXT sources, aligned `CG-BCA-TT-001` citation label, marked `NIT-LANG-TEST-2026-01` evaluation-only (0 chunks), and recorded `PENDING CONFIRMATION` markers. |

---

**Document owner:** CampusGenie Project Team\
**Next review:** Before Stage 04 guardrails & Stage 08 Supabase ingestion