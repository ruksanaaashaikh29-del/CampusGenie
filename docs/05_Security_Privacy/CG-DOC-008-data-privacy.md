# 08. Data Privacy

**Project:** CampusGenie\
**Document ID:** CG-DOC-008\
**Version:** 1.1\
**Status:** Stage 09 Privacy Audit Completed (Pending Legal Review Before Real Student Data)\
**Priority:** Critical

## 1. Purpose

Define how CampusGenie collects, processes, stores, protects, retains and deletes user information.

## 2. Privacy Principles

* Collect only necessary information.
* Explain why information is collected.
* Restrict access to personal information.
* Protect information during transmission and storage.
* Define retention periods.
* Support appropriate deletion requests.
* Avoid unnecessary sharing with third-party services.

## 3. Types of Information

| Data Category | Examples |
| --- | --- |
| Public institutional data | Syllabus, public events, academic calendar |
| User profile data | Name, institutional email, department |
| Conversation data | Questions and answers |
| Uploaded data | Notice photographs and documents |
| Study planner data | Subjects and availability |
| Technical data | Request IDs, timestamps and error logs |

The application should avoid collecting sensitive personal information unless it is essential and properly authorized.

## 4. PII Protection

Personally identifiable information may include:

* Student name.
* Email address.
* Phone number.
* Student identifier.
* Personal academic records.

Requirements:

* Do not expose PII in public responses.
* Apply resource-level authorization.
* Avoid sending unnecessary PII to Gemini.
* Mask sensitive values in logs.
* Restrict administrative access.
* Prevent one student's information from appearing in another student's conversation.

## 5. Gemini Data Processing

Gemini is an external AI service.

Before implementation:

* Review the applicable Google Gemini API data-use terms.
* Understand retention and processing conditions.
* Avoid transmitting unnecessary personal data.
* Review applicable contractual and institutional requirements.
* Do not assume that all API usage has identical privacy terms.

## 6. Data Retention

Define separate retention periods for:

* User profiles.
* Conversation history.
* Uploaded images.
* Extracted notice text.
* Study plans.
* Audit logs.
* Temporary processing files.

Uploaded images should not be retained indefinitely by default.

Actual retention periods must be approved before launch.

## 7. Consent and Transparency

Users should be informed about:

* Information collected.
* Purpose of processing.
* Third-party AI processing where applicable.
* Retention and deletion practices.
* Available privacy controls.
* Contact point for privacy requests.

Consent must not be assumed merely because a user accesses the application.

## 8. Data Deletion

The system should define processes for:

* Account deletion.
* Conversation deletion.
* Uploaded file deletion.
* Study-plan deletion.
* Applicable backup expiration.
* Retention required for legitimate legal or security reasons.

Deletion workflows must consider database records, storage files, logs and backups.

## 9. Privacy in Logging

Never log:

* API secrets.
* Passwords.
* Authentication tokens.
* Full sensitive student records.
* Unnecessary personal information.

Use request IDs and limited diagnostic metadata where possible.

## 10. Applicable Regulatory Considerations

CampusGenie is intended for use in India.

The project team must review applicable requirements, including:

* Digital Personal Data Protection Act, 2023.
* Applicable rules and notifications.
* Institutional privacy policies.
* Contractual obligations with third-party providers.

Legal compliance must be verified against the rules in force at the time of launch. This document is an engineering privacy specification, not legal advice.

## 11. Privacy Risk Assessment

| Risk | Mitigation |
| --- | --- |
| Student data leakage | Authorization and RLS |
| Excessive collection | Data minimization |
| Unnecessary AI transmission | Input filtering |
| Long-term image retention | Defined deletion policy |
| Sensitive logs | Redaction |
| Unauthorized conversation access | User ownership checks |

## 12. Testing Requirements

* PII leakage tests.
* Cross-user data isolation.
* Deletion verification.
* Consent flow review.
* Log redaction tests.
* Third-party data transmission review.
* Uploaded file retention tests.
* Backup deletion policy review.

## 13. Information to Finalize Later

* Authentication provider.
* Exact data collection fields.
* Conversation retention period.
* Uploaded image retention period.
* Consent wording.
* Data deletion workflow.
* Privacy contact.
* Applicable institutional and legal requirements.

## 14. Acceptance Criteria

* Data categories are documented.
* Personal information is protected.
* Retention periods are approved.
* Deletion procedures are defined.
* Third-party processing is reviewed.
* Privacy tests are included before release.

## 15. Stage 09 Privacy Audit Verification

* **Temporary conversation state:** No permanent `conversations` or `messages` tables exist in Supabase SQL migrations; conversation history lives solely in ephemeral server memory and clears on logout or idle/absolute expiry.
* **No browser token storage:** Bearer tokens reside strictly in React memory (`localStorage`/`sessionStorage` scan clean).
* **Transient media processing:** Notice images and voice audio are validated in memory (size + magic bytes) and forwarded without disk persistence.
* **Log redaction:** Structured logger masks API keys, service-role keys, authorization headers, and session tokens/refs.
* **Cross-session isolation:** Verified automated test blocking Session B from reading or deleting Session A's conversations or study plans.

## 16. Revision History

| Version | Date | Summary |
| --- | --- | --- |
| 1.0 | — | Initial data privacy specification draft. |
| 1.1 | 29 Dec 2026 | Recorded Stage 09 technical privacy audit results (ephemeral sessions, no browser storage, transient media, log redaction, cross-session isolation). Legal review remains required before real student data. |

---

**Document owner:** CampusGenie Project Team **Next review:** Before collecting real student data