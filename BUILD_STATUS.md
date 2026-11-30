# BoloBack build status

## First milestone

- Docker Compose built and started a healthy Node.js 24 container without a .env file or API keys. The host URL is http://localhost:3000/.
- Customer feedback is the home page. It shares native browser speech recognition with the existing checkout. Feedback supports typed input, contextual follow-up, corrections, review, and explicit confirmation.
- Feedback has its own SQLite table and dashboard list. Checkout remains at /checkout and the widget and playground remain available.
- All four suites passed in Docker. Feedback checks covered confirmation, validation, duplicate retries and persistence after database reopen.
- The browser test entered feedback about a slow chai order and received a wait-time question. It corrected the follow-up from twenty minutes to twelve minutes and confirmed submission. The business dashboard displayed that corrected answer under record #132950DC with the text input channel.
- The in-app browser microphone timed out and the control reset. Live transcription and spoken confirmation still need a physical microphone test in a supported desktop browser.

## Limits

Feedback recognition uses English (India), contextual prompts use rules, and the dashboard is a single-merchant localhost demo without authentication. See README.md for the physical microphone test.
The corrected browser QA record also survived a Compose service restart.

## Phase 01 retrospective

Phase 01 is partially completed pending physical microphone acceptance. During the retrospective, Compose reported healthy, the localhost health endpoint returned ok, and all four Docker test suites passed again. The permanent reporting protocol is in AGENTS.md. The detailed report is in docs/reports/PHASE_01_REPORT.md.

Launch with `docker compose up --build` and open http://localhost:3000/. Pending manual acceptance covers live transcription, spoken correction and confirmation, and a matching dashboard row marked voice.

## Phase 02 — Feedback gateway and multilingual voice

Partially completed pending live desktop microphone and speech playback acceptance. BoloBack now centers feedback across the home page, merchant dashboard, widget and integration playground. The same widget serves The Orange Room Café and Jaipur Cart. The café checkout is a secondary demo.

The local rule processor extracts categories, sentiment, issue excerpts and suggestions. The backend records the original input separately from the confirmed summary and migrates the existing SQLite volume in place. The dashboard shows persisted analytics and supports merchant, category and sentiment filters plus search.

The final Docker build ran healthy on localhost:3000 without a .env file or keys. Seven automated suites passed. Both same-origin iframes submitted browser QA records, and those records plus the prior Phase 01 record survived container replacement. In the in-app browser, both the home page and widget timed out before audio capture and offered recovery. English (India), Hindi (India) and Hinglish locale assignments passed controller tests. Live recognition, synthesis audio and cross-origin behavior remain manually unverified.

Run `docker compose up --build` and visit http://localhost:3000/. See README.md for the physical microphone steps and docs/reports/PHASE_02_REPORT.md for the diff and verification evidence.

## Phase 03 — Product experience and voice diagnostics

Partially completed. The landing page now includes the live feedback interface and a three-step workflow. The compact widget has a progressive review, consent and diagnostics. The dashboard has persisted distributions and record details. Integrations has editable merchant settings, a live iframe, copy and receipt events.

Node.js 24 Compose built successfully, reported healthy on localhost:3000 and passed eight automated suites. Both Phase 03 typed iframe submissions remained present exactly once after restart. The browser checked the landing page, widget, dashboard and playground at 1440, 1024, 768 and 390 CSS pixels without document overflow. Ten JPEGs are saved in docs/screenshots.

In-app audio-input probing and recognition startup each timed out. Retry and typing remained available. Physical transcription, spoken interaction and playback in desktop Chrome remain the primary acceptance gap. Cross-origin microphone behavior is unverified. Run `docker compose up --build` and open http://localhost:3000/.

## Phase 04 — Voice acceptance, QA, and submission readiness

Partially completed. The final no-cache Compose build is healthy on port 3000 with Node.js 24.22.3, no .env file and no API keys. Eight automated tests passed. In a separate clean Compose project, typed feedback for both merchants matched its receipt, remained scoped, and survived restart. The Jaipur Cart test verified cross-origin iframe rendering and receipt delivery between localhost ports 3001 and 3002. Physical audio in that frame was not verified.

The playground now clears stale copy confirmation when its embed changes. Docker excludes additional sensitive and generated files from its build context. The evaluator README, submission facts, and short demo walkthrough are ready locally. No public push or submission was performed. Existing app and QA volumes were retained.

Mandatory pending check: desktop Chrome physical voice acceptance in English, Hindi and Hinglish, including spoken correction or confirmation, a stored voice receipt, and separate playback. The previous in-app timeout cannot identify the root cause. See docs/reports/PHASE_04_REPORT.md and use `docker compose up` at http://localhost:3000/.

## Vercel deployment preparation

Added a Node.js function and a Turso adapter for a separate public demo database. The local launcher uses SQLite. Vercel login, Turso credentials, live HTTPS checks and physical voice acceptance are pending. See docs/reports/VERCEL_DEPLOYMENT_REPORT.md.

## Phase 04 local verification follow-up

Docker and the eight regression tests passed on the Vercel-ready baseline. Local development remains the active phase. Physical speech is still an acceptance gate. The audio probe opens and releases an input stream, while the recognition status reports whether the service started and whether audio capture began. A timeout alone does not assign a cause.

## Final codebase audit

Docker startup and all eight automated tests passed. Public Vercel health and typed feedback persistence across requests passed for both merchants on the existing deployment. The audit fixes merchant filtering before the cloud analytics cap and error handling for non-JSON service responses. Physical desktop Chrome speech and persistence across a Vercel redeploy remain unverified. See docs/reports/FINAL_CODEBASE_AUDIT.md.

## Phase 05 — Editable submission materials

Completed for source delivery. The 15-slide offline HTML deck, evidence notes, 2:45 recording script and form checklist are under docs/submission. Chromium printed 15 landscape pages in memory after the layout fixes. No presentation export was saved. Final copy approval, physical voice rehearsal, PDF export, recording, upload and submission remain pending. See docs/reports/PHASE_05_REPORT.md.

## Final product evolution

Published a893c68 on main and verified the updated Vercel production site. Nine tests passed locally and in Docker. The hosted Feedback Inbox now returns only a separate synthetic fixture. Context-aware customer submissions remain private on the hosted service. Production iframe click confirmation and receipt delivery passed. Physical voice, QR camera scanning, keyboard-only completion and external social crawlers need manual acceptance. See docs/reports/FINAL_PRODUCT_EVOLUTION_REPORT.md for routes, screenshot inventory and evidence.

## Final Docker and submission release

Implementation 7bca2f3 passed clean checkout, no-cache Docker build, original-volume verification, restart/rebuild persistence, independent QR decoding and iframe keyboard confirmation. Nine automated tests passed on host and in both Docker environments. Hosted privacy, retry and live asset checks passed. Approved pitch exports are included. The qualifying YouTube demo is the remaining mandatory blocker. See docs/reports/FINAL_SUBMISSION_AUDIT.md.
