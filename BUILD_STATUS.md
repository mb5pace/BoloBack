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
