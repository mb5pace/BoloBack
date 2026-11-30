# Phase 04 — Final voice acceptance, QA, and submission readiness

**Status: Partially completed.** The repository, Docker startup, typed end-to-end flow and submission materials are ready for local evaluation. Physical voice acceptance and audible playback remain mandatory verification gaps.

## Phase scope and changes

- Retained the Phase 03 UI, shared widget, server, and database shape. No additional product scope, runtime dependencies, API changes, or migrations.
- Fixed stale copy confirmation when configuration changes in the integration playground. A late clipboard operation now reports success only for the snippet currently shown.
- Restricted the Docker build context further by excluding environment variants, database files, keys, logs, generated output and documentation.
- Created a clean QA instance from the Phase 03 Git archive plus the two Phase 04 runtime changes. Different Compose project and database volume. The temporary merchant host and app were stopped after verification. Existing volumes were retained.
- Prepared evaluator documentation and a short recording sequence with an honest fallback plan.

## Git and files

Phase 03 checkpoint is 9a5eb81. Phase 04 changes four existing files and adds three documents. Nothing was deleted or pushed. Git history and a credential-pattern scan of tracked text found no matching tokens, private keys or user-home paths. No database, log or secret files are tracked. This was an audit of the repository and its local demo boundary.

| Action | Path | Purpose |
| --- | --- | --- |
| Modified | .dockerignore | Excluded additional sensitive, QA and generated files from the Docker context |
| Modified | public/feedback-gateway.js | Kept clipboard status tied to the current embed configuration |
| Modified | README.md | Evaluator startup, integrations, privacy, screenshots and exact live-voice scenarios |
| Modified | BUILD_STATUS.md | Cumulative acceptance status |
| Added | docs/SUBMISSION_FACTS.md | Verified pitch facts, limits and proposed business model |
| Added | docs/DEMO_WALKTHROUGH.md | Under-three-minute walkthrough with a typed fallback if needed |
| Added | docs/reports/PHASE_04_REPORT.md | QA evidence, limitations and next actions |

Original application code is 1,755 physical lines across nine files, of which 1,695 are nonblank. The count covers server.mjs and the public JavaScript, HTML and CSS. It excludes tests, docs, screenshots, configuration and third-party fonts. The included Space Grotesk and Inter licenses remain in public/fonts. There are no npm dependencies or lockfile.

## Validation matrix

| Test | Result | Evidence |
| --- | --- | --- |
| 1. Docker startup | PASS | docker compose config --quiet, build --no-cache, and up -d --wait succeeded. Independently repeated startup with a fresh isolated volume. Node.js v24.22.3 |
| 2. Application health | PASS | /api/health returned ok on port 3000. Isolated app health passed on port 3002 |
| 3. Landing page | PASS | Main page rendered the live widget in the browser and returned HTTP 200 |
| 4. Feedback widget | PASS | Standalone and iframe surfaces rendered; both fictional merchants submitted typed feedback |
| 5. Physical speech recognition | MANUALLY UNVERIFIED | Desktop test requested. Earlier in-app raw-input and recognition startup timed out before live transcription. No physical outcome was supplied |
| 6. English transcription | MANUALLY UNVERIFIED | en-IN setting is implemented and tested with a harness |
| 7. Hindi transcription | MANUALLY UNVERIFIED | hi-IN setting and a typed Hindi confirmation command were exercised |
| 8. Hinglish transcription | MANUALLY UNVERIFIED | Profile uses hi-IN. Mixed-language recognition still needs a real sample |
| 9. Contextual follow-up | PASS | Typed café QA prompted the wait-time question. Jaipur Cart showed the localized follow-up |
| 10. Feedback correction | PASS | Café follow-up corrected from twenty to twelve minutes and persisted |
| 11. Explicit confirmation | PASS | Cancel reset the earlier draft and Yes did not submit. An explicit command submitted. Spoken confirmation remains manually unverified |
| 12. Speech synthesis playback | MANUALLY UNVERIFIED | Desktop audible playback requested separately |
| 13. Duplicate submission prevention | PASS | Automated concurrent retry uses the same receipt. Each browser QA session had exactly one stored record |
| 14. Database persistence | PASS | Both isolated browser receipt IDs survived a Compose app restart. Existing working volume retained |
| 15. Both merchant integrations | PASS | Same-origin café widget and separate-origin Jaipur Cart widget each emitted a scoped event with a matching stored receipt |
| 16. Dashboard filtering | PASS | Merchant + Packaging + negative + session search selected one Jaipur Cart record with the expected detail |
| 17. Analytics accuracy | PASS | Isolated dashboard returned two typed submissions, one mixed café record and one negative Jaipur Cart record. Merchant filters returned one each |
| 18. Embed code | PASS | Merchant options updated the live iframe and snippet. Clipboard readback matched markup; new configuration reset stale copy status |
| 19. Cross-origin functionality | PASS | Rendering, typed submission and receipt event passed from localhost port 3001 to 3002. Physical microphone delegation and capture are MANUALLY UNVERIFIED |
| 20. Mobile responsiveness | PASS | Checked the four core routes at 390 CSS px with no horizontal overflow; Phase 03 supplied the desktop and mobile screenshots |
| 21. Security and privacy | PASS | Local-demo scope. Parameterized SQL, server-side input bounds and explicit confirmation. User text is rendered through textContent or escaped, no audio upload or persistence, and the host verifies receipt origin, source and type. No production authentication |
| 22. Repository submission readiness | PASS | Source, configs, tests, reports, licensed fonts, screenshots and submission docs are present locally. Public submission remains a user action. Voice acceptance is still a demo blocker |

Final regression command: `docker compose exec -T app npm test` passed eight of eight. Direct HTTP checks returned 200 for the landing, widget, dashboard, playground, café demo routes, and both font assets. Phase 04 QA receipts are synthetic, in the isolated volume. Phase 01–03 QA examples remain identified in their reports. The working volume was not used for new automated browser submissions.

## Launch, root-cause limits and next action

Run `docker compose up` and open http://localhost:3000/. Main routes are /, /widget, /dashboard, /playground and /api/health. Secondary routes are /checkout, /checkout-widget and /orders. Docker is healthy on 127.0.0.1:3000.

The historical in-app timeout does not identify an embedded browser, Windows driver, permission, or speech-service fault. The cross-origin typed result verifies framing and message delivery. It does not establish an audio stream. The input probe releases late tracks in automated tests, and the browser controller cancels recognition and reply playback before starting the other. No evidence warranted replacing the speech stack.

Use the README samples in regular desktop Chrome. Report exact input-probe or recognition diagnostics, browser version, language outcomes, playback audibility and any test receipt IDs. Verify that a real voice receipt shows the voice input channel. Treat cross-origin audio, authenticated deployment and broader browser testing as separate work. The next action is to close the physical voice gap before recording or making a voice-first acceptance claim. Phase 04 stops here.

## Local revalidation after Vercel preparation

Phase 04 remains partially completed. Baseline ed43aa4. Updated public/speech.js so late interim recognition results cannot replace the processing status. Updated README.md with capture and recognition diagnostics, docs/DEMO_WALKTHROUGH.md with a Hinglish rehearsal, and BUILD_STATUS.md and this report with the acceptance status. No files were created or deleted. No dependency, endpoint, or schema change was required.

| Check | Result |
| --- | --- |
| Local startup and Docker Compose | PASS. docker compose up --build -d --wait reported healthy. Health returned status ok. |
| Feedback submission, SQLite persistence, dashboard analytics, both merchant integrations | PASS in the existing automated suite. All eight tests passed after rebuild with docker compose exec -T app node --test. |
| Direct routes | PASS. Landing, health, dashboard, playground, both merchant widget URLs, checkout, checkout widget, orders, both fonts, and dashboard API returned HTTP 200. |
| Physical microphone, English, Hindi, Hinglish, spoken correction, spoken confirmation and synthesis | MANUALLY UNVERIFIED. A desktop Chrome hardware run was requested. |
| Responsive layout | PASS in prior recorded viewport checks. Fresh visual acceptance was not performed in this follow-up. |
| Security and privacy | PASS for the scoped change review. Only source and documentation are staged. Local credentials and databases remain excluded. |
| GitHub readiness | Local changes reviewed with git diff --check. Synchronization uses a regular fast-forward push to main. |
| Vercel compatibility | Adapter and configuration preserved. Hosted runtime verification is paused. |

Restarting the container retained its existing named SQLite volume. No new customer or QA feedback was written to it during revalidation. Next acceptance step is the physical desktop Chrome run and a matching voice receipt in the dashboard.
