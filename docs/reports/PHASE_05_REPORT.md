# Phase 05 — Editable submission materials

**Status: Completed for source delivery. Final export, recording and form submission remain pending.**

## Delivered

- docs/submission/README.md indexes the offline preview, evidence, notes and submission files.
- docs/submission/RESEARCH.md records the research findings, URLs, publication information when available and access date. Sources include Census of India, the Ministry of MSME annual report, SurveyMonkey's original survey analysis, VideoAsk, Qualtrics, MDN, Vercel and Turso.
- docs/submission/pitch-deck/index.html, styles.css, print.css and navigation.js provide 15 editable 16:9 slides with keyboard and button navigation and print pagination. The assets README identifies the original four QA screenshots and two licensed fonts referenced from the repository. SPEAKER_NOTES.md provides cues for all slides.
- docs/submission/demo-video/SCRIPT.md, STORYBOARD.md and RECORDING_CHECKLIST.md cover a 2:45 product demonstration, including actual transcript and receipt handling and a typed fallback.
- docs/submission/SUBMISSION_DETAILS.md, FINAL_CHECKLIST.md and exports/README.md document form entries, outstanding acceptance tasks and final export steps.
- AGENTS.md now records the permanent source-first policy. BUILD_STATUS.md records Phase 05. This report is new. No files were deleted and no runtime dependencies, API endpoints or database definitions were modified.

## Validation

Opened the deck as a local file in headless Chrome. The preview loaded 15 sections, four screenshots and both fonts. Click navigation advanced from slide 1 to 2. End went to slide 15 and ArrowLeft went to slide 14. An initial print layout check detected screenshot overlaps on slides 7 and 8. The revised stylesheet passed the geometry check for all slides. Chromium printed 15 landscape pages to memory at 737,650 bytes with embedded text mappings. No export file was saved. Run node --check on pitch-deck/navigation.js and git diff --check for source checks.

Open docs/submission/pitch-deck/index.html in Chrome or Edge. Follow docs/submission/exports/README.md after copy approval. Review the final browser preview for exact page count, no clipping, and selectable text before uploading.

## Product evidence and next step

The final application audit verified eight automated tests, healthy Docker startup, and typed cloud receipts and dashboard reads for both fictional merchants across separate requests. Phase 05 used that audit as its application baseline. The evaluation command remains docker compose up at http://localhost:3000. The hosted demo is https://boloback.vercel.app. The primary product routes are /, /widget, /dashboard and /playground.

English, Hindi, Hinglish, audible playback and spoken correction and confirmation remain manually unverified. Hosted persistence across redeployments remains unverified. The 90-day pilot figures are targets. Market size, completion lift, recognition accuracy, willingness to pay and unit economics require measurement.

Git checkpoints started with 75a32f1 for the source policy and structure, then c429df4 for the pitch deck and research. The final checkpoint adds the demo script, form materials and this report. The next work is human copy approval, physical mic rehearsal, final export, recording, upload and form submission.
