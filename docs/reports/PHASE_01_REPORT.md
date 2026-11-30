# Phase 01 — First functional feedback milestone

**Status: Partially completed.** The typed feedback path passed end-to-end verification. Live microphone transcription and spoken confirmation are implemented but remain manually unverified.

## Implementation

- The home page collects an experience and a contextual follow-up. It supports corrections and requires explicit confirmation before saving. The dashboard displays saved feedback, its submission time, and input channel.
- The previous checkout moved to /checkout. Checkout and feedback share the browser microphone controller. The existing merchant orders view, order API, embedded checkout, and playground are still present.
- The browser UI uses the existing orange, ivory, black, and white palette and panel styles.

## File changes

Git status showed an entirely untracked worktree before the retrospective. Both staged and unstaged Git diffs were empty, and the repository has no commits. Phase attribution below comes from repository inspection and the observed implementation work. There is no commit-level baseline for an independent historical diff.

| Action | Path | Purpose |
| --- | --- | --- |
| Created | public/feedback.js | Feedback conversation, review, confirmation, and dashboard list |
| Created | public/speech.js | Shared native microphone and recognition controller |
| Modified | public/app.js | Routed feedback and checkout, shared speech, added the dashboard feedback list |
| Modified | public/index.html | Updated home title and navigation |
| Modified | public/style.css | Reused existing styles with feedback layouts and responsive review styling |
| Modified | server.mjs | Added feedback routes, validation, persistence, and static assets |
| Modified | compose.yaml | Mapped localhost port 3000 to container port 8080 |
| Modified | test/app.test.mjs | Added feedback validation, idempotency, and database reopen tests |
| Modified | README.md, AGENTS.md, BUILD_STATUS.md | Recorded the local launch, manual speech test, requirements, and status |
| Created in retrospective | docs/reports/PHASE_01_REPORT.md | Recorded verification and remaining manual work |

No phase file deletions were identified. Dockerfile and package.json retain the existing Node.js 24 setup. No dependencies were added, removed, or upgraded.

## Architecture and data

- bindMicrophone uses the browser SpeechRecognition API and handles interim transcripts, startup timeout, and errors. Reusing it keeps feedback and checkout on the same browser integration.
- renderFeedback handles the draft and review. followUp selects a question using rules keyed to the experience text. renderFeedbackRecords renders SQLite-backed data from the API.
- GET and POST /api/merchants/orange-room/feedback read the latest 50 records and save explicitly confirmed feedback. The separate SQLite feedback table stores the record ID, request ID, timestamp, experience, follow-up, and input channel. A unique request ID supports safe retries. The existing orders table remains in the same named volume.
- Localhost binding and Node's built-in SQLite keep startup self-contained. Audio is handled by the browser's speech service where applicable. The backend stores the confirmed text fields.

## Verification and Docker status

| Check | Result |
| --- | --- |
| docker compose up --build -d --wait | Built and started successfully during the milestone without API keys or a .env file |
| docker compose ps | Retrospective recheck showed a healthy container and localhost port 3000 mapped to container port 8080 |
| docker compose exec -T app npm test | Retrospective rerun passed all four suites. Coverage includes checkout commands, order validation and persistence, route availability, feedback confirmation, retry handling, and database reopen |
| Invoke-RestMethod http://localhost:3000/api/health | Returned ok |
| Browser feedback flow | Typed QA feedback received a wait-time question. The answer was corrected from twenty to twelve minutes, explicitly confirmed, and displayed as record #132950DC in the dashboard |
| docker compose restart app, followed by GET /api/merchants/orange-room/feedback | The same browser-created QA record and corrected answer remained after restart |
| Browser microphone startup | The in-app browser timed out, displayed the fallback message, and reset the mic control. No live transcript was produced |

## Routes and launch

Run `docker compose up --build` from the repository root, then open http://localhost:3000/.

| Route | Available feature |
| --- | --- |
| / | Feedback capture, follow-up, corrections, review, and confirmation |
| /checkout | Existing café order checkout |
| /dashboard | Submitted feedback and order metrics/history |
| /widget | Embeddable checkout |
| /playground | Checkout widget preview and confirmation event |
| /api/health | Database readiness |
| /api/merchants/orange-room/catalog | Café catalog |
| /api/merchants/orange-room/orders | Confirmed order creation |
| /api/merchants/orange-room/dashboard | Order metrics and history |
| /api/merchants/orange-room/feedback | Confirmed feedback submission and listing |

## Limitations and next phase

Feedback speech is configured for English (India). Follow-up prompts use rules. The dashboard is a single-merchant localhost demo without operator authentication.

Complete Phase 01 acceptance with a physical microphone in desktop Chrome. Speak the experience, answer, correction, and confirmation. Check the transcript and matching dashboard record with the voice input channel. Use that result to decide whether Phase 02 should address speech reliability or proceed to the next requested product scope.
