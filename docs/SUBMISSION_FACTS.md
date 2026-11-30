# BoloBack submission facts

## Product and users

BoloBack helps customers describe an experience in their own words and gives merchant teams a structured feedback record. Rigid forms can lose the context behind a complaint or suggestion. The demo is aimed at Indian retail, hospitality and e-commerce teams that want feedback accessible through English, Hindi, and a Hinglish profile.

## Implemented

- Voice-first browser UI with a typed fallback, contextual follow-up, correction, explicit confirmation and a receipt.
- One iframe widget for The Orange Room Café and Jaipur Cart, with configurable language, display name, invitation and session reference.
- Local dashboard with merchant, category, sentiment and search filters. It shows the original input, confirmed summary, extracted evidence, and suggested actions.
- A Node.js 24 HTTP server, browser-native speech recognition and synthesis, SQLite in a named Docker volume, and deterministic local rules. Fonts are served locally under their included licenses.
- No mandatory application API key, LLM, model download or npm dependencies. Browser speech may use a browser-operated online service. Application API usage has no configured per-request charge.

## Verified evidence

The no-cache Compose build started and passed health checks. Eight automated tests passed. Browser QA created one explicitly confirmed typed record for each merchant in an isolated database. The records matched the receipts, remained correctly scoped, and survived restart. The separate-origin merchant page rendered the iframe, sent typed feedback, and received the scoped confirmation event. Phase 03 supplied ten desktop and mobile screenshots. Screenshots and reports use fictional examples.

Physical desktop microphone recognition, spoken correction and submission, synthesis playback, and cross-origin microphone capture remain manually unverified. Microphone-controller harnesses do not demonstrate speech accuracy. The dashboard is an unauthenticated localhost demo. Production tenant isolation, authentication, retention, or commercial adoption have not been validated.

## Proposed, beyond the demo

A merchant SaaS subscription could be based on locations or feedback volume, with paid dashboard and integration features. Pricing, customer demand and unit economics are unvalidated. Potential next steps after live-device acceptance include merchant authentication, retention controls, improved multilingual evaluation, and tracking whether teams act on recurring issues.
Local Phase 04 revalidation on the Vercel-ready baseline passed all eight tests in Docker. The local application uses no paid API or Turso credential. Physical desktop Chrome recognition and audible playback remain manually unverified.
