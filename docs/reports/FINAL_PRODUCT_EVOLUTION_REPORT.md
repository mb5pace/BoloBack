# Final product evolution report

**Status: published, with physical voice acceptance outstanding.** Revision 1 extended the existing widget, deterministic rules, dashboard and integration playground. Revision 2 covered validation, corrections and the release. The previous gateway knew a merchant and optional session. The evolved gateway carries the transaction touchpoint and opaque references from invitation through confirmed storage and inbox filtering.

## Release and inventory

Implementation commit a893c6868d34a2e9ecae02a6a7ad4061ea6a3a2c on main. Local checkpoint checkpoint-product-evolution at dc2aaf7. Remote main verified at the implementation commit after push. Repository https://github.com/mb5pace/BoloBack. Production https://boloback.vercel.app. Public preview https://boloback.vercel.app/og-image.png.

- server.mjs and turso.mjs implement context validation and idempotency, inbox filters, additive schema initialization and restricted hosted reads. Existing feedback retains its original schema and structured JSON metadata. New structured submissions carry validated context, evidence, positive observations and initial resolution status.
- public/feedback-core.js, public/feedback.js and public/feedback-gateway.js handle context, rules, review, receipts, integrations, inbox filters and synthetic lifecycle. public/style.css sizes QR output. public/qr.js adapts the vendored Kazuhiko Arase QR encoder from qrcode-terminal for browser modules. No new package install.
- public/index.html, public/og-image.svg, public/og-image.png, public/favicon.svg and public/apple-touch-icon.png provide initial HTML metadata and original brand assets.
- README.md documents integration and privacy. docs/research/PRODUCT_RESEARCH_IMPLEMENTATION.md connects pilot assumptions to implementation. test/app.test.mjs adds context and lifecycle regression coverage. BUILD_STATUS.md and this report record release evidence. docs/screenshots/evolution contains landing.jpg, widget.jpg, inbox.jpg, playground.jpg and mobile.jpg. No files deleted.

## Product and API

Example direct link: /widget?merchantId=jaipur-cart&touchpoint=post-delivery&orderRef=QA-42. The playground generates a link, QR, iframe, feedback launcher and JavaScript checkout callback. The embedded receipt emits boloback:feedback-submitted with merchant and feedback ID. Set parentOrigin to the embedding site's exact origin. Receipt access depends on this value.

Confirmed customer text uses the existing merchant POST endpoint. Hosted merchant feedback GET returns 403. Public dashboard GET reads only demo_feedback, a separate table. POST /api/demo-feedback inserts a fixed synthetic example after confirmation. POST /api/demo-feedback/status accepts four lifecycle values and can change only that fixture. Hosted analytics use stored synthetic records. The local loopback inbox remains a trusted operator view across merchants. Authenticated production merchant administration is deferred.

## Verification

- PASS: node --test and docker compose exec -T app node --test, nine tests each. Legacy migration, restart persistence, confirmation, duplicate submissions, merchant filtering, context conflict detection and synthetic lifecycle are covered.
- PASS: docker compose up -d --build --wait rebuilt the service and reported healthy. Launch with docker compose up at http://localhost:3000.
- PASS: production root, widget, playground, dashboard and health returned HTTP 200. Initial page HTML contained canonical production URL and summary_large_image. Public preview returned HTTP 200 image/png, 1200 by 630. Apple icon measured 180 by 180 locally.
- PASS: production synthetic fixture confirmation and retrieval from the filtered hosted inbox. Production refused public merchant feedback reads. A separate fictional customer submission returned HTTP 201. Headless Edge confirmed that clicking the embedded confirmation control produced a visible receipt and the parent received its submission event.
- PASS: production browser displayed the iframe, direct link and QR canvas. Typed clarification and summary correction worked. At 390 and 1440 pixels the measured page widths fit their viewports. Screenshots captured in Edge.
- INCONCLUSIVE: automated Enter-key activation inside the iframe timed out waiting for its receipt. A button-click run passed. Full keyboard traversal and independent camera decoding of the displayed QR remain manually unverified.
- MANUALLY UNVERIFIED: physical English, Hindi, Hinglish recognition, speech synthesis, microphone permission prompts on real devices, spoken correction, spoken confirmation and voice-channel receipts. Harness tests cover controller behavior. Recognition accuracy and cross-origin microphone support remain unmeasured.
- MANUALLY UNVERIFIED: WhatsApp/X crawler rendering. For GitHub's repository preview, open repository Settings, General, Social preview, Edit, Upload an image and select public/og-image.png.

## Manual acceptance

Open /widget in a microphone-enabled browser. Select each language and speak about a late delivery, answer the follow-up, correct the summary, use Read latest reply and confirm by voice. Check the receipt and, locally, the voice channel in /dashboard. Repeat with microphone permission denied and finish by typing. Test an HTTPS merchant iframe with microphone delegation and the exact parent origin. Scan the printed QR on another device using a publicly reachable link.

The release preserves browser-native speech and textual storage. Paid speech providers, authenticated merchant operations and measured field outcomes are deferred. The next acceptance activity is physical device testing.
