# 09. Frontend Reference / UI

**Project:** CampusGenie (Northstar Institute of Technology — Fictional Demo Institution)\
**Document ID:** CG-DOC-009\
**Version:** 1.2\
**Status:** Updated — Stage 06 React Frontend Implemented (Pending Approval)\
**Priority:** High

## 1. Purpose

Define the frontend structure, visual direction, user experience and interaction requirements for CampusGenie.

## 2. Technology

* React frontend.
* Vercel hosting.
* Express backend communication.
* Responsive web interface.

## 3. UI Direction

**Design reference:** ChatGPT-inspired conversational interface.

**Product identity:** Ask CampusGenie.

The design should take inspiration from the simplicity and usability of ChatGPT without copying its branding, logo or proprietary visual identity.

## 4. Main Design Principles

* Minimal and clean.
* Conversation-first layout.
* Mobile responsive.
* Easy-to-read typography.
* Clear source citations.
* Accessible controls.
* Consistent loading and error states.
* Simple navigation.

## 5. Main Screens

### 5.1 Welcome / Chat Screen

Elements:

* Ask CampusGenie branding.
* Welcome message.
* Chat input.
* Send button.
* Suggested campus questions.
* New conversation option.

### 5.2 Chat Interface

Elements:

* User messages.
* Assistant responses.
* Loading indicator.
* Source citations.
* Copy response action.
* Positive/negative feedback.
* Error messages.

### 5.3 Sidebar

Potential elements:

* New chat / Clear temporary session.
* Current temporary session indicator *(persistent "Recent conversations" history is superseded per frozen Stage 01 decision — no permanent conversation storage)*.
* Study Planner.
* Campus Events.
* Settings.
* Help and privacy information.

The final sidebar contents require UI approval.

### 5.4 Study Planner — Later Phase

Elements:

* Subject selection.
* Available study hours.
* Exam dates.
* Study preferences.
* Generate plan action.
* Weekly timetable.
* Edit or regenerate options.

### 5.5 Notice Upload — Later Phase

Elements:

* Image upload.
* Image preview.
* Extracted notice text.
* Explanation.
* Upload error and validation messages.

### 5.6 Voice Input — Later Phase

Elements:

* Microphone control.
* Recording status.
* Transcript preview.
* Edit transcript.
* Send transcript.

## 6. Main Chat Interaction

1. Student opens Ask CampusGenie.
2. Student enters a campus-related question.
3. Frontend validates basic input.
4. Request is sent to Express.
5. Backend processes the request.
6. Frontend displays the answer.
7. Source references are shown.
8. Student may submit feedback.

## 7. Citation Display

Answers should show:

* Document title.
* Relevant section.
* Page number where available.
* Source reference.

Citations must open only valid, authorized source material.

## 8. Loading and Error States

Design for:

* Waiting for a response.
* Backend unavailable.
* Gemini API failure.
* No relevant information found.
* Network interruption.
* Invalid upload.
* Session expiration.
* Rate-limit exceeded.

## 9. Accessibility

Follow applicable WCAG 2.2 accessibility guidance.

Consider:

* Keyboard navigation.
* Screen-reader labels.
* Adequate contrast.
* Visible focus indicators.
* Accessible form controls.
* Clear error messages.
* Responsive text sizing.

## 10. Frontend Security

* Never store Gemini API keys in frontend configuration.
* Never expose Supabase service-role credentials.
* Do not embed private backend credentials in browser code.
* Treat API responses as untrusted input.
* Sanitize rendered content.
* Restrict upload types and sizes through backend validation as well.

## 11. Language Support

Initial default language: English.

Later phase:

* Multilingual query input.
* Multilingual answers.
* Language selector.
* Appropriate Unicode and font support.

## 12. UI Testing

* Responsive design testing.
* Mobile and desktop layout testing.
* Keyboard navigation.
* Screen-reader checks.
* Chat interaction tests.
* Citation display tests.
* Loading and error state tests.
* Upload and voice interaction tests in later phases.

## 13. Information to Finalize Later

* Exact color palette.
* Logo and branding.
* Font selection.
* Sidebar layout.
* Authentication screens.
* Mobile navigation.
* Theme preferences.
* Conversation history behaviour.
* Final component library.

## 14. Acceptance Criteria

* Chat interface is intuitive.
* Design works on mobile and desktop.
* Citations are visible and usable.
* Errors are understandable.
* No secrets are exposed.
* Future features have documented UI requirements.

## 15. Stage 06 Implementation Notes

* **Typography & palette:** `Plus Jakarta Sans` (headings), `DM Sans` (body), and `IBM Plex Mono` (document IDs & tabular figures) on a cool-neutral canvas with deep teal accent (`#0F5C6E`).
* **Controlled demo entry:** `SessionEntryScreen` connects to `POST /api/auth/session` and keeps the opaque Bearer token strictly in React memory (zero `localStorage` or `sessionStorage` persistence).
* **Chat workspace:** Responsive desktop sidebar (`280px`) and mobile slide-over drawer (`h-14` mobile top bar), `New chat`, live temporary conversation list (`GET`/`DELETE /api/conversations`), functional `Department filter` (`All`, `BCA`, `BBA`, `CS`, `General`), clickable suggested questions, auto-growing composer (`Enter` sends, `Shift+Enter` newline), and `Help and Privacy` dialog.
* **Safe rendering & grounding cues:** `SafeFormattedText` renders untrusted API text strictly as React nodes (zero raw HTML injection); `CitationPanel` expands authoritative backend source references; `PENDING CONFIRMATION` warnings and stripped-citation counts are clearly displayed; `Copy` works with clipboard feedback; thumbs feedback toggles are clearly noted as local view state (backend feedback persistence planned separately).
* **Error recovery:** Displays clear `role="alert"` banners for `401` session expiry (one-click restart), `429` rate limit, `503` unconfigured assistant, and network errors with `Retry` for transient failures.

## 16. Revision History

| Version | Date | Summary |
| --- | --- | --- |
| 1.0 | — | Initial frontend reference draft. |
| 1.1 | 29 Dec 2026 | Replaced persistent "Recent conversations" sidebar reference with temporary session controls; added Northstar Institute of Technology demo context. |
| 1.2 | 29 Dec 2026 | Documented Stage 06 `Ask CampusGenie` React UI implementation connected to Express `/api/*`. |

---

**Document owner:** CampusGenie Project Team\
**Next review:** Before Stage 06 approval gate / Stage 07 post-core features