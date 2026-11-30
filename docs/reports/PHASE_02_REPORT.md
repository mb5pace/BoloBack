# Phase 02 — Product alignment, voice reliability, and reusable feedback gateway

**Status: Partially completed.** Feedback, both merchant embeds, migrations and dashboard analytics are implemented and tested. Real microphone recognition, spoken flow, synthesis playback and cross-origin embedding remain manually unverified.

## Implementation and architecture

- Feedback is the primary product in navigation, messaging, the dashboard, and integrations. The existing checkout and order metrics remain secondary routes.
- Both fictional merchants use the same hosted iframe, with configurable merchant ID, display name, accent, language, invitation, and session reference. Only registered merchant IDs can save feedback. The confirmation event exposes receipt and merchant IDs.
- The conversation preserves the first input while customers edit the summary or follow-up. It asks at most one optional follow-up and accepts exact confirmation, correction and cancellation commands. Casual agreement does not submit.
- bindMicrophone uses native SpeechRecognition or webkitSpeechRecognition, checks context and iframe policy, and manages capture, interim text, one final turn, timeout, cancellation and retry. Read latest reply uses optional browser synthesis with visible text.
- analyzeFeedback and followUp use local rules. Structured results retain original text and evidence excerpts, keep suggested business actions separate, and use unknown sentiment where rules lack reliable evidence. This avoids paid services and keeps the processor replaceable.
- The dashboard calculates counts from matching stored rows and caps the recent list at 50. It exposes merchant, category and sentiment filters, plus search. UI styling uses the requested orange, ivory, carbon, white, stone and secondary-text colors.

## Git and file inventory

Local baseline: a5c0998. The initial file inventory and a credential-pattern scan showed no detected credential matches. The baseline expanded .gitignore rules for secret files, databases, logs, generated output and dependencies. Nothing was pushed. The Phase 02 working diff has nine modified paths and three added paths relative to that baseline. No files were deleted. No dependencies were added, removed or upgraded.

| Action | Path | Purpose |
| --- | --- | --- |
| Added | public/feedback-core.js | Merchant defaults, locale profiles, sentiment and feedback rules |
| Added | public/feedback-gateway.js | Widget config, embed playground, dashboard filters and records |
| Added | docs/reports/PHASE_02_REPORT.md | Phase acceptance evidence and limitations |
| Modified | public/feedback.js | Feedback review, commands, localized prompts, optional synthesis and save event |
| Modified | public/speech.js | Recognition lifecycle, capture diagnostics, deduplication and cleanup |
| Modified | public/app.js | Feedback-first routes and secondary checkout routes |
| Modified | public/index.html | Feedback-first navigation and footer links |
| Modified | public/style.css | Approved palette and feedback layouts |
| Modified | server.mjs | Additive SQLite migration, merchant feedback API and filtered analytics |
| Modified | test/app.test.mjs | Regression coverage for migration, locale wiring, rules and idempotency |
| Modified | README.md | Product positioning, embed contract, API and manual speech instructions |
| Modified | BUILD_STATUS.md | Updated cumulative implementation and validation |

## Database and API

An additive transaction creates merchant_id, metadata and a merchant/date index if needed. Prior records retain their summary, detail, channel and receipt ID. Legacy records default to the café and display language as unrecorded. Structured rows include the original transcript, session reference, selected language, sentiment, categories, issue excerpts, suggestions, suggested actions, processing mode and explicit confirmation method. The existing timestamp marks persistence after confirmation. No volume reset or order table migration was used.

GET and POST /api/merchants/:merchant/feedback list and save confirmed records using validated inputs, parameterized queries and unique request IDs. GET /api/feedback-dashboard returns filtered analytics and recent records. Earlier checkout endpoints remain compatible.

## Tests and Docker

| Verification | Actual result |
| --- | --- |
| docker compose up --build -d --wait | Final build succeeded. Container healthy at 127.0.0.1:3000 with no .env or API keys |
| docker compose exec -T app npm test | 7 of 7 passed. Includes prior checkout regression, legacy schema migration, concurrent idempotency, scoped filtering, exact commands and speech controller wiring |
| Same-origin browser iframe | Café and Jaipur Cart submitted through one shared widget. Both emitted the expected event with their merchant ID |
| Browser feedback review | Café correction changed twenty to twelve minutes. A typed Yes at review did not submit. Jaipur Cart used typed Hindi, changed from Hindi to Hinglish without losing original text, then used the exact Hindi confirmation command |
| Dashboard | Filtered Jaipur Cart by merchant, Packaging and negative sentiment. Saw one matching submission, its original and confirmed text, follow-up, categories, issue and suggested actions |
| Persistence | Both Phase 02 browser rows and the Phase 01 browser row were present after the final Compose replacement |
| Speech controller | Harness verified en-IN, hi-IN and hi-IN for English, Hindi and Hinglish respectively, repeat-final suppression, permission-error retry and page cleanup |
| Physical speech | The in-app browser exposed recognition but both top-level and iframe startup timed out before audio capture. Diagnostics and reset were observed. Device permission and browser speech-service availability remain possible causes. The iframe alone does not explain the result |

## Routes and launch

Run `docker compose up --build` and open http://localhost:3000/.

| Route | Function |
| --- | --- |
| / | Customer feedback |
| /widget | Hosted merchant feedback iframe |
| /playground | Merchant preview, embed snippet and submission event |
| /dashboard | Filtered feedback and analytics |
| /checkout, /orders, /checkout-widget | Secondary café demo |
| /api/health | SQLite readiness |

## Limits and recommended Phase 03

Run the README desktop Chrome acceptance steps for English, Hindi and Hinglish, including spoken correction and confirmation, playback, and the same-origin iframe. Hinglish uses hi-IN and its code-switching accuracy is unverified. Test cross-origin delegation separately. The tokenizer is heuristic, and analytics requests scan stored feedback in the local unauthenticated demo. Prioritize fixing any issues found by the real-device tests before broader visual refinement. Stop at the Phase 02 boundary.
