# BoloBack

BoloBack is a voice-first customer feedback gateway. Customers can speak or type an experience, answer or skip a contextual follow-up, correct the review, and explicitly confirm it. The business dashboard shows saved feedback for The Orange Room Café and Jaipur Cart, two fictional merchants.

## Run locally

From the project root:

```powershell
docker compose up --build
```

Open [feedback](http://localhost:3000/), the [feedback dashboard](http://localhost:3000/dashboard), or the [integration playground](http://localhost:3000/playground). Node.js 24 and SQLite run inside Docker. Startup needs no API keys, .env file, or host npm. The named volume retains data across container restarts and replacement. The earlier café demo is available at [checkout](http://localhost:3000/checkout), [order metrics](http://localhost:3000/orders), and [checkout iframe](http://localhost:3000/checkout-widget).

## Physical microphone acceptance in desktop Chrome

1. Open http://localhost:3000/ in regular desktop Chrome. Connect and select a working microphone in Windows **Settings → System → Sound → Input**. Check Windows microphone access for desktop apps and allow this localhost site to use the microphone when Chrome prompts.
2. Choose **English (India)**. Tap the mic for each utterance: “The chai was good, but service was slow”, “Twenty minutes”, “Edit follow-up”, “Twelve minutes”, and “Confirm feedback”. Check the transcript, corrected answer, receipt, and matching dashboard row marked voice.
3. Choose **Hindi (India)**. In a fresh draft say “पैकेजिंग खराब थी।” Answer the follow-up, review the result, then say “फीडबैक भेजें।”. Check the Hindi language label.
4. Choose **Hinglish**. In a fresh draft say “Delivery late थी, लेकिन product अच्छा था।” Answer or skip the follow-up. Review the recognized wording before saying “Confirm feedback” or clicking Confirm and send. Check the Hinglish label. This profile requests hi-IN and has no guarantee of mixed-language recognition.
5. Try **Read latest reply** in each profile to check the available synthesis voice against the visible reply. Then repeat in the playground iframe. If the iframe cannot start, use **Open widget directly** and compare the result. If both fail, check the site permission, Windows input settings, and browser speech-service connectivity. You can retry without losing an accepted draft.

BoloBack asks for microphone input only when you tap the mic. Browser permissions, speech service availability, and installed voices affect speech input and playback. Some browsers send audio to their own speech service. BoloBack stores the text you explicitly confirm. The in-app browser timed out before audio capture in both the home page and iframe. Live recognition, real code-switching accuracy, and synthesis audio remain unverified in desktop Chrome. [Web Speech API documentation](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API)

## Embed the feedback gateway

Select a merchant in the [playground](http://localhost:3000/playground), optionally enter an opaque session/order reference, and copy the generated iframe. Supported query fields are merchant, name, accent (six-digit hex), language (en-IN, hi-IN or hinglish), invitation, session, and parentOrigin. Only the registered demo IDs orange-room and jaipur-cart can receive submissions. Encode query values, including any # in the accent, and HTML-escape the ampersands in an iframe attribute.

```html
<iframe id="boloback" title="Customer feedback"
  src="http://localhost:3000/widget?merchant=jaipur-cart&amp;language=hinglish&amp;session=order-demo&amp;parentOrigin=http%3A%2F%2Flocalhost%3A3000"
  allow="microphone" width="100%" height="900"></iframe>
```

Set parentOrigin to the exact storefront origin, including its port. If handling the confirmation event, check event.origin against the widget origin, event.source against the iframe contentWindow, and event.data.type against boloback:feedback-submitted. The event contains the receipt ID and merchant ID. It omits feedback text. Use HTTPS or localhost and delegate microphone access in the iframe and any relevant parent Permissions-Policy. The playground integration was verified same-origin. Cross-origin embedding and iframe audio still require testing. [Microphone Permissions-Policy documentation](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Permissions-Policy/microphone)

## API and data

| Route | Behavior |
| --- | --- |
| GET /api/health | SQLite readiness |
| GET /api/merchants/:merchant/feedback | Latest 50 submissions for one configured merchant |
| POST /api/merchants/:merchant/feedback | Explicitly confirmed, idempotent feedback |
| GET /api/feedback-dashboard | Filtered totals, breakdowns, and latest 50 matching records |
| GET /api/merchants/orange-room/catalog | Café checkout catalog |
| POST /api/merchants/orange-room/orders | Café demo order |
| GET /api/merchants/orange-room/dashboard | Café order metrics |

For structured feedback, POST JSON with a fresh requestId, originalTranscript, summary, detail (empty string when omitted), channel (voice or text), language, confirmed (true), confirmationMethod (voice or text), and optional sessionId. Identical retries return the original receipt. Dashboard query fields are merchant, category, sentiment, and q. Counts are computed across matching records, while the list shows up to 50.

The server derives categories, sentiment, issue excerpts, suggestions and suggested business actions using local rules. Inference is limited by keywords and phrasing. The original input and reviewed text are stored separately. Legacy records keep their original wording and show their language as unrecorded. The demo dashboard is local and unauthenticated.

## Tests

```powershell
docker compose exec -T app npm test
```

The automated speech test verifies locale assignment and event handling using a test harness. It does not validate audio transcription. See [Phase 02 report](docs/reports/PHASE_02_REPORT.md) for browser and persistence checks.

### Phase 03 microphone diagnosis

On the homepage or open widget, expand **Microphone help** and choose **Check microphone**. This requests an audio input and immediately stops any returned tracks. It does not record or transcribe audio. An opened input confirms that the browser supplied a live track. If recognition still fails, investigate the recognition service, browser support, or locale. A timeout alone does not distinguish a pending permission prompt from unavailable input.

Run that check in regular desktop Chrome before the spoken acceptance steps above. If it times out, check Chrome site permissions for localhost, the selected Windows input device, the desktop-app microphone permission, and the input meter in Windows Sound settings. Compare the top-level widget with the same-origin playground embed. Waveform motion indicates the listening state and is decorative rather than a measure of audio amplitude.

Phase 03 desktop and mobile screenshots are in [docs/screenshots](docs/screenshots). See the [Phase 03 report](docs/reports/PHASE_03_REPORT.md) for the recorded validation and open voice checks.
