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
