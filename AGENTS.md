# BoloBack master requirements

Build in the shared Windows workspace for the hackathon deadline of 30 November 2026 at 11:59 PM IST. Prioritize functional implementation, run meaningful checks, fix failures, and keep BUILD_STATUS.md current.

1. Start the complete app with `docker compose up` using Node.js 24 LTS, with no secret keys or .env file.
2. Use real browser microphone input and browser speech recognition.
3. Provide conversational feedback, corrections, a cart review, and explicit confirmation.
4. Provide a backend API and persistent SQLite database.
5. Provide merchant integration and a business dashboard.
6. Provide a reusable widget and developer integration playground.
7. Refine the UI in orange, ivory, black, and white. This palette supersedes earlier blue and purple references.
8. Test the implementation and document startup, demo behavior, and integration.

Use Docker for Node.js 24 or npm execution as needed. The Windows npm.cmd wrapper is missing. Do not modify system security policies or reinstall software without permission. Do not fabricate recognized speech, AI responses, orders, or verification results.

For the first functional milestone, serve customer feedback at localhost:3000. Require contextual follow-up, correction, and confirmation before saving feedback in SQLite. Display saved feedback in the business dashboard and verify live speech separately from typed input.

## Permanent development and reporting protocol

### Development

- Inspect the existing codebase before each new phase.
- Preserve implemented and tested functionality. Reuse working components and avoid unnecessary rewrites.
- Follow the approved BoloBack architecture, product requirements, and orange, ivory, black, and white design system.
- Identify dependencies, technical risks, and potential conflicts before modifying existing functionality.
- Implement working features. Record placeholders or simulated behavior accurately wherever they already exist.
- Run relevant tests after each significant change. Report actual implementation and test outcomes.

### Phase completion

Use Git diff, Git status, and repository inspection to establish the changes. If a Git baseline is unavailable, disclose that limitation and use available repository and execution evidence. At the end of each requested development phase, run relevant validation, save the report at `docs/reports/PHASE_XX_REPORT.md` with a two-digit phase number, and update the cumulative `BUILD_STATUS.md`.

Every phase report must include:

1. Phase number and title.
2. Status as completed, partially completed, or blocked.
3. New features implemented.
4. Existing features modified or improved.
5. Files created, with paths and purposes.
6. Files modified, with paths and descriptions.
7. Files deleted, with reasons where applicable.
8. Important functions, components, API endpoints, and database changes.
9. Dependencies added, removed, or upgraded.
10. Architectural and design decisions and their reasoning.
11. Tests executed, actual outcomes, and verification commands.
12. Known bugs, limitations, and pending manual tests.
13. Current Docker build and runtime status.
14. Current application routes and working features.
15. Recommended next development phase.

Distinguish implemented, tested, manually unverified, and planned functionality. Exclude secrets, credentials, and sensitive information.

Post a standalone, approximately 300–600 word conversation summary under the exact heading **PHASE COMPLETION REPORT — SHARE WITH PRODUCT REVIEWER**. Include the current application launch command and URL. Stop at the phase boundary unless explicitly instructed to continue.

## Editable submission and presentation sources

Maintain presentation decks, posters, reports, pitches, scripts, and supporting documents in editable, Git-friendly formats. Use HTML and CSS for designed decks and posters, Markdown for research, notes, scripts and documentation, and SVG or Mermaid for diagrams. Use JavaScript only where preview, navigation or export requires it.

The HTML deck is authoritative for slide copy and layout. Supporting Markdown carries evidence, speaker notes and scripts. Avoid duplicating slide copy. Reference existing assets from their original paths. Keep presentation dependencies out of the application runtime and preserve meaningful Git diffs and local checkpoints.

Export final PDF, PPTX, DOCX or image files only after content approval or explicit instruction. Keep revisions in source and avoid repeated binary exports.
