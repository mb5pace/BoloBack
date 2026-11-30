# Final codebase audit

**Status: Local submission build verified. Physical voice acceptance remains manually unverified.**

## Scope and changes

Reviewed frontend entry and templates, styles and responsive rules, feedback analysis and conversation, recognition and synthesis lifecycle, widget configuration and receipt messages, checkout, server routes, SQLite migration and persistence, Turso transport, Vercel entry and settings, Docker and Git ignore configuration, tests, licensed fonts and phase documentation.

- server.mjs applies the parameterized merchant filter before the hosted 500-record cap. Local SQLite retains all-history analytics.
- public/app.js shows the normal service error when a response cannot be decoded as JSON.
- README.md and BUILD_STATUS.md document analytics and verification. This report was added. No files were deleted and no dependencies or schema changes were introduced.

## Checks

| Area | Result |
| --- | --- |
| Syntax and patch | PASS. node --check on tracked JavaScript and git diff --check. |
| Docker | PASS. docker compose config --quiet, docker compose up --build -d --wait and docker compose exec -T app node --test. Eight tests passed. Existing volume retained. |
| Local HTTP | PASS. Health returned status ok. Landing, both widgets, dashboard, playground, checkout routes, CSS and fonts returned 200. |
| SQLite workflow | PASS in Docker tests. Confirmed corrections, duplicate retries, merchant isolation, dashboard analytics and persistence after reopen were exercised against test databases. |
| Public Vercel | PASS on the existing deployment. Health returned status ok, and widget, playground, dashboard API and font returned their expected content types. Each fictional merchant accepted one labeled synthetic QA submission, returned the same receipt on retry and returned it with a count of one in a separate filtered dashboard request. |
| Public parity limits | The hosted dashboard uses a 500-record analytics window. Cloud persistence across a redeploy and the deployment revision after this audit push were not checked. |
| Physical voice | MANUALLY UNVERIFIED. Automated coverage exercises lifecycle and locale behavior. Desktop Chrome still requires live English, Hindi and Hinglish input, spoken correction and confirmation, audible playback and a matching voice receipt. |
| Repository review | PASS for inspected scope. Common secret signatures and Windows user paths had no matches in the prior tracked history. Environment files, Vercel metadata and local SQLite data were confirmed ignored. The hosted dashboard is a shared demo. Use fictional details. |

Launch with docker compose up at http://localhost:3000. The public demo is https://boloback.vercel.app. Audit baseline 992fd76. The audit commit is recorded in the Git history of this report.
