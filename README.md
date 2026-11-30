# boloback. — Speak your experience. Be heard.

BoloBack is a voice-first customer feedback gateway for India. A rigid form can lose the context behind a complaint, compliment, or suggestion. BoloBack lets customers explain what happened, correct the wording, and decide what to share. Businesses see the original wording alongside the confirmed summary and themes.

The local demo supports English (India), Hindi (India), and a Hinglish profile that uses the Hindi recognition locale. Recognition and playback depend on the browser, available voices, and microphone settings. The typed alternative is available throughout.

![BoloBack landing page](docs/screenshots/landing-1440.jpg)

[Mobile feedback review](docs/screenshots/review-390.jpg) · [Business dashboard](docs/screenshots/dashboard-1440.jpg) · [Integration playground](docs/screenshots/playground-1440.jpg)

## Quick start

Install Docker with Docker Compose. The root configuration is `docker-compose.yml`. SQLite initializes automatically.

```powershell
git clone https://github.com/mb5pace/BoloBack.git
cd BoloBack
docker compose up
```

Optional hosted demonstration: [boloback.vercel.app](https://boloback.vercel.app). Local and hosted databases are independent.

Open [BoloBack](http://localhost:3000/). The base image must be available to Docker, which may require network access on the first build. No API key, .env file, host Node.js, or host npm is required. Use `docker compose up --build` when rebuilding the image after a source change.

| Route | Purpose |
| --- | --- |
| / | Landing page and live feedback widget |
| /widget | Hosted merchant widget |
| /dashboard | Local business dashboard and record details |
| /playground | Merchant configuration, live iframe, code and event preview |
| /api/health | SQLite readiness |
| /checkout, /orders, /checkout-widget | Secondary fictional café demo |

## Customer journey

1. Open the widget for The Orange Room Café or Jaipur Cart. Choose a language and tap the mic, or type your feedback.
2. Answer or skip one contextual follow-up. Review the first input and summary, and correct either the summary or follow-up if needed.
3. Confirm and send. Match the receipt ID to the persisted record in the merchant dashboard. Review its categories, sentiment, excerpts, suggested actions and input channel.

## Merchant integration

Open the [playground](http://localhost:3000/playground), select a merchant, adjust its options, apply changes, and copy the iframe. Supported options include merchant ID, display name, accent, language, invitation, an opaque session reference, and parent origin. Only the two registered demo merchant IDs accept feedback.

```html
<iframe
  id="boloback"
  title="Customer feedback"
  src="http://localhost:3000/widget?merchant=jaipur-cart&amp;language=hi-IN&amp;session=demo&amp;parentOrigin=http%3A%2F%2Flocalhost%3A3001"
  allow="microphone"
  width="100%"
  height="900">
</iframe>
```

Use HTTPS or localhost on both origins. Set parentOrigin to the exact storefront origin, including port, and allow the widget origin in the host microphone policy if one is configured. Validate event.origin, event.source and event.data.type before accepting boloback:feedback-submitted. The receipt event carries the record and merchant IDs. Typed submission and the receipt event were verified between separate localhost origins. Physical microphone capture in the cross-origin iframe remains unverified.

## Physical voice acceptance in regular desktop Chrome

1. Open http://localhost:3000/ in regular desktop Chrome. In Windows **Settings → System → Sound → Input**, select a microphone and verify its input meter responds. Check Windows microphone access for desktop apps and allow localhost access when Chrome prompts.
2. Expand **Microphone help → Check microphone**. An opened input means the browser returned a live audio track, which BoloBack immediately stops. If this check fails, note the exact diagnostic. If it succeeds and recognition fails, note the recognition error separately. The diagnostic does not record or transcribe.
3. Tap the microphone for each turn. Run the following three drafts separately:

   | Profile | Say |
   | --- | --- |
   | English (India) | The coffee was excellent, but the service was slow and I waited twenty minutes. |
   | Hindi (India) | खाना बहुत अच्छा था लेकिन सर्विस में काफी समय लगा। |
   | Hinglish | Product toh accha tha, but delivery late hui aur packaging bhi damaged thi. |

4. Inspect the real transcript, answer or skip the follow-up, correct one detail, and explicitly confirm. Use **Confirm and send**, “Confirm feedback”, or “फीडबैक भेजें” as appropriate. Match the receipt to the dashboard entry and check that the input channel is voice.
5. Separately use **Read latest reply** and check whether audio is audible. To isolate iframe effects, try both the direct widget and the playground. Share browser version, exact diagnostic/error, language results, whether audio played, and test receipt IDs. Use fictional text only.

The in-app browser timed out before audio capture during earlier phases. The cause remains unverified. Start physical testing in desktop Chrome. Other browser behavior depends on support for native SpeechRecognition or webkitSpeechRecognition and speech synthesis. Hinglish requests hi-IN and mixed-language accuracy is unverified.

## Architecture, data and privacy

The client is plain HTML, CSS and JavaScript. A Node.js 24 HTTP server serves the client and JSON APIs. Built-in SQLite stores confirmed feedback and the secondary demo orders in a named Compose volume. Regular restarts and container replacement retain that volume. Use `docker compose stop` to stop the app and retain records. Avoid deleting the volume when preserving previous sessions.

The app derives categories, sentiment, issue excerpts, and suggested actions using deterministic local rules. Browser speech recognition may use a browser-operated online speech service. The BoloBack server has no paid API or mandatory model dependency, and it does not receive or store raw audio. It stores confirmed text, metadata and submission receipts. It does not require an LLM. No application-side per-request API cost is configured. Browser speech connectivity and availability depend on the browser provider.

The dashboard and API are a localhost hackathon demonstration without production authentication. Use clearly identified fictional feedback during demos. Earlier browser QA records contain samples from previous test runs. A clean volume starts empty. Future work could include authenticated merchant access, evidence-based multilingual improvements, retention controls, and operational monitoring.

| API | Behavior |
| --- | --- |
| GET /api/merchants/:merchant/feedback | Latest 50 submissions for one configured merchant |
| POST /api/merchants/:merchant/feedback | Explicitly confirmed feedback with idempotency |
| GET /api/feedback-dashboard | Filtered totals, breakdown and latest 50 matching records |
| GET /api/merchants/orange-room/catalog | Café checkout catalog |
| POST /api/merchants/orange-room/orders | Café demo order |
| GET /api/merchants/orange-room/dashboard | Café order metrics |

For structured submission send requestId, originalTranscript, summary, detail, channel, language, confirmed, confirmationMethod and optional sessionId. Set detail to an empty string when skipped. Send confirmed as true only after the review is confirmed. The dashboard accepts merchant, category, sentiment and q filters.

## Validation and source

```powershell
docker compose config
docker compose build --no-cache
docker compose up -d --wait
docker compose exec -T app npm test
```

Check [health](http://localhost:3000/api/health). The tests exercise API validation, migration, idempotency, locale selection, and microphone-control behavior using harnesses. Audio acceptance requires a physical test. There are no npm package dependencies, so there is no dependency lockfile. Space Grotesk and Inter are served locally with their [Space Grotesk](public/fonts/space-grotesk-OFL.txt) and [Inter](public/fonts/inter-OFL.txt) licenses. Docker uses the official Node.js 24 Debian slim image.

[Phase 04 QA report](docs/reports/PHASE_04_REPORT.md) · [Submission facts](docs/SUBMISSION_FACTS.md) · [Demo walkthrough](docs/DEMO_WALKTHROUGH.md)

## Vercel deployment

The Vercel function uses a separate hosted Turso database for the public demo. Use a fresh database. In the Vercel project settings, set `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` for Preview and Production. Use the Other framework preset and Node.js 24. Link the project to this GitHub repository and verify `/api/health` returns `{"status":"ok"}` before sharing the deployment.

The hosted Feedback Inbox reads only a separate synthetic example table. Ordinary customer submissions are private on the hosted deployment. Local Docker exposes the development inbox on loopback. Do not expose the local service to a public network.

### Diagnose physical voice in desktop Chrome

1. In Windows Sound → Input, select the microphone and speak until the input meter moves. In Privacy & security → Microphone, allow microphone access and desktop apps.
2. Open the merchant widget directly in Chrome. Allow localhost microphone access and run **Check microphone**. Record the exact result. An open audio input confirms capture access. Recognition requires a separate test.
3. Start recognition and note whether it reaches **Listening**, shows text, or reports an error. If the direct widget works and the merchant iframe fails, check the iframe's microphone delegation and host permissions policy.
4. In review, tap the mic for each spoken turn. Say “edit summary”, dictate the replacement in a new turn, then return to review and say “confirm feedback”. Record the receipt ID and check the dashboard for the confirmed text and voice metadata. Check playback by listening to a reply.

Local analytics read local SQLite. Hosted inbox analytics read the separate synthetic example table.

## Transaction-aware integrations

Run `docker compose up --build` and open http://localhost:3000/playground. Select a merchant and touchpoint to generate a direct link, QR code, iframe, feedback button or post-checkout callback. QR generation stays in the browser. A minimal example is `/widget?merchantId=jaipur-cart&touchpoint=post-delivery&orderRef=QA-42`.

Supported context includes sessionRef (legacy session), touchpoint, orderRef, locationRef, comma-separated productRefs, language and URL-encoded JSON metadata. Metadata accepts department, campaign and channel tags. Use opaque identifiers only. Reference tags allow ASCII letters, digits, underscores and hyphens up to 64 characters. Limit products to eight. For iframe receipts, set parentOrigin to the exact embedding origin and delegate microphone access. On receipt of boloback:feedback-submitted check event.origin, event.source, merchantId and UUID id. The example in public/feedback-gateway.js performs these checks. Browser speech providers may process audio remotely. BoloBack stores confirmed text.

On the hosted dashboard, choose **Confirm and save synthetic delivery example** to create a fixed sample. Change its status in the expanded record. Real merchant status editing requires authenticated merchant access and is deferred. Local filters use UTC dates.
