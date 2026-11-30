import { bindMicrophone, checkMicrophone } from './speech.js';
import { analyzeFeedback, followUp, languages } from './feedback-core.js';
export { followUp } from './feedback-core.js';

const prompts = {
  'en-IN': {
    review: 'Review your summary. Say “confirm feedback” or choose Confirm and send.',
    edit: 'Give your corrected summary.',
    detail: 'Give your corrected follow-up answer.',
    incomplete: 'Review your feedback before confirming.',
    cancelled: 'Draft cancelled. You can start again.',
    saved: 'Thank you. Your feedback was sent.',
    clarify: 'Say “edit summary”, “edit follow-up”, “cancel feedback”, or “confirm feedback”.',
  },
  'hi-IN': {
    review: 'सारांश जाँचें। भेजने के लिए “फीडबैक भेजें” कहें या पुष्टि बटन चुनें।',
    edit: 'कृपया सही सारांश बताएँ।',
    detail: 'कृपया सही जवाब बताएँ।',
    incomplete: 'भेजने से पहले फीडबैक जाँचें।',
    cancelled: 'ड्राफ़्ट रद्द हुआ। आप फिर शुरू कर सकते हैं।',
    saved: 'धन्यवाद। आपका फीडबैक भेज दिया गया है।',
    clarify: '“सारांश बदलें”, “जवाब बदलें”, “फीडबैक रद्द करें” या “फीडबैक भेजें” कहें।',
  },
  hinglish: {
    review: 'Summary check करें। भेजने के लिए “confirm feedback” कहें या पुष्टि बटन चुनें।',
    edit: 'Corrected summary बताइए।',
    detail: 'Follow-up का सही जवाब बताइए।',
    incomplete: 'Confirm करने से पहले feedback review करें।',
    cancelled: 'Draft cancel हो गया। आप फिर शुरू कर सकते हैं।',
    saved: 'शुक्रिया। आपका feedback भेज दिया गया है।',
    clarify: '“edit summary”, “edit follow-up”, “cancel feedback” या “confirm feedback” कहें।',
  },
};
const commands = new Map([
  ['confirm feedback', 'confirm'], ['confirm and send', 'confirm'], ['submit feedback', 'confirm'], ['send feedback', 'confirm'],
  ['फीडबैक भेजें', 'confirm'], ['फीडबैक भेजो', 'confirm'], ['फीडबैक की पुष्टि करें', 'confirm'], ['फीडबैक कन्फर्म करो', 'confirm'],
  ['edit summary', 'summary'], ['correct summary', 'summary'], ['edit experience', 'summary'], ['सारांश बदलें', 'summary'],
  ['edit follow-up', 'detail'], ['edit follow up', 'detail'], ['correct follow-up', 'detail'], ['जवाब बदलें', 'detail'],
  ['cancel feedback', 'cancel'], ['फीडबैक रद्द करें', 'cancel'], ['फीडबैक कैंसल करो', 'cancel'],
]);
export const feedbackCommand = value => commands.get(value.trim().toLowerCase().replace(/[.!?।]+$/u, '').trim());

export function renderFeedback(main, { icon, waveform, request, config, embedded }) {
  if (embedded) {
    document.body.classList.add('embedded');
    document.querySelector('#topbar').hidden = true;
    document.querySelector('#footer').hidden = true;
  }
  main.style.setProperty('--orange', config.accent);
  main.classList.add(embedded ? 'widget-page' : 'landing');
  const widget = `
    <div class="feedback-grid" id="try">
      <section class="voice panel" aria-labelledby="voice-title">
        <div class="panel-head">
          <div class="panel-title"><span class="tile">${icon('mic')}</span><div><h2 id="voice-title">Voice feedback</h2><p id="feedback-merchant"></p></div></div>
          <label class="language"><span class="sr-only">Recognition language</span><select id="feedback-language">${Object.entries(languages).map(([id, value]) => '<option value="' + id + '">' + value.label + '</option>').join('')}</select></label>
        </div>
        <p class="speech-note" id="language-note" hidden>Hinglish uses Hindi (India) recognition. Mixed-language accuracy depends on the browser.</p>
        <div class="voice-stage" id="feedback-stage">
          ${waveform}<button id="feedback-mic" class="mic-button" type="button" aria-label="Start microphone" aria-pressed="false" aria-describedby="voice-consent">${icon('mic')}</button>${waveform}
        </div>
        <p id="feedback-status" class="mic-status" role="status">Tap to speak</p>
        <p class="speech-note" id="voice-consent">Tap to allow microphone input. Your browser may send audio to its speech service. BoloBack saves the text you confirm.</p>
        <div id="feedback-log" class="conversation" role="log" aria-label="Feedback conversation"></div>
        <form class="command-form" id="feedback-form">
          <label class="sr-only" for="feedback-input">Type feedback or a correction</label>
          <input id="feedback-input" maxlength="1000" autocomplete="off" placeholder="Or type your feedback…">
          <button aria-label="Send message">${icon('send')}</button>
        </form>
        <div class="feedback-controls">
          <button class="secondary" id="skip-detail" type="button" hidden>Skip follow-up</button>
          <button class="secondary" id="read-reply" type="button" hidden>Read latest reply</button>
          <span id="reading-status" role="status"></span>
        </div>
        <details class="mic-help">
          <summary>Microphone help</summary>
          <p>Your browser provider may process speech. BoloBack stores confirmed text, including your original wording. It does not store audio.</p>
          <button class="secondary" id="diagnose-mic" type="button">Check microphone</button>
          <p id="mic-diagnostic" role="status"></p>
        </details>
        <p class="feedback-receipt" id="feedback-receipt" role="status"></p>
      </section>
      <aside class="cart panel" id="feedback-review-panel" aria-labelledby="review-title" hidden>
        <div class="panel-title"><span class="tile">${icon('check')}</span><div><h2 id="review-title">Review feedback</h2><p>Your original words, corrected summary and follow-up will be sent to the receiving business.</p></div></div>
        <div class="feedback-review">
          <div><strong>Original input</strong><p id="original-text">Waiting for your feedback</p></div>
          <div><strong>Customer summary</strong><p id="summary-text">Waiting for your feedback</p><button class="secondary" id="edit-summary" type="button" disabled>Edit summary</button></div>
          <div><strong>Follow-up answer</strong><p id="detail-text">Optional</p><button class="secondary" id="edit-detail" type="button" disabled>Edit follow-up</button></div>
          <div id="preview-categories" hidden><strong>Detected categories</strong><p></p></div>
        </div>
        <button class="primary" id="confirm-feedback" type="button" disabled>Confirm and send</button>
        <button class="secondary" id="cancel-feedback" type="button" hidden>Cancel draft</button>
      </aside>
    </div>`;
  main.innerHTML = embedded ? widget : `
    <div class="hero-layout">
      <section class="hero-copy">
        <p class="eyebrow"><span></span>The voice-first feedback gateway for India</p>
        <h1>Good feedback starts with a <em>conversation.</em></h1>
        <p class="hero-lead">Transaction-aware, voice-first feedback infrastructure.</p>
        <p class="hero-description">Invite customers to speak after a purchase, delivery or support conversation. Turn their words into actionable business insights.</p>
        <div class="hero-actions"><a class="primary action-link" href="#try">Try voice feedback ${icon('arrow')}</a><a class="text-link" href="/dashboard">Business dashboard</a></div>
      </section>
      ${widget}
    </div>
    <section class="landing-section transformation" aria-labelledby="transformation-title">
      <div><p class="eyebrow">From conversation to insight</p><h2 id="transformation-title">Keep the story.<br>Find the signal.</h2>
      <p>Forms often force people to pick a category before they’ve told you what went wrong. BoloBack starts with their words and suggests themes for your team.</p></div>
      <dl class="feedback-example"><div><dt>Example customer feedback</dt><dd>“The chai was good, but service was slow.”</dd></div><div><dt>Detected themes</dt><dd>Product quality · Service · Waiting time</dd></div><div><dt>Suggested action</dt><dd>Review service timing for the visit.</dd></div></dl>
    </section>
    <section class="landing-section workflow" aria-labelledby="workflow-title">
      <p class="eyebrow">How it fits</p><h2 id="workflow-title">A conversation in three steps.</h2>
      <ol><li><h3>Integrate</h3><p>Embed the same compact widget in a storefront or after a customer interaction.</p></li>
      <li><h3>Listen</h3><p>Customers can speak in English, Hindi, or try Hinglish, with typing always available.</p></li>
      <li><h3>Understand</h3><p>See confirmed summaries, original wording, and recurring themes in the business dashboard.</p></li></ol>
    </section>
    <section class="landing-section developer-band"><div><p class="eyebrow">For developers</p><h2>Put feedback where it happens.</h2><p>Embed the widget, share a link or QR code, or invite feedback after checkout.</p></div><a class="primary action-link" href="/playground">Open integrations ${icon('arrow')}</a></section>`;

  const get = id => document.getElementById(id);
  const input = get('feedback-input');
  const lang = get('feedback-language');
  const read = get('read-reply');
  const mic = get('feedback-mic');
  const fields = { originalTranscript: '', summary: '', detail: '' };
  let step = 'initial';
  let channel = 'text';
  let requestId = crypto.randomUUID();
  let busy = false;
  let checking = false;
  let latestReply = '';
  let utterance;
  let submitted;
  const speech = bindMicrophone(mic, get('feedback-status'), () => languages[lang.value].locale, value => accept(value, 'voice'));
  lang.value = config.language;
  get('feedback-merchant').textContent = config.name;
  const copy = () => prompts[lang.value];

  function say(speaker, message) {
    const log = get('feedback-log');
    const row = document.createElement('p');
    row.className = speaker === 'BoloBack' ? 'assistant' : 'customer';
    const label = document.createElement('strong');
    const text = document.createElement('span');
    label.textContent = speaker;
    text.textContent = message;
    row.append(label, text);
    log.append(row);
    if (log.children.length > 30) log.firstElementChild.remove();
    log.scrollTop = log.scrollHeight;
    if (speaker === 'BoloBack') latestReply = message;
  }

  function stopReading() {
    if (!utterance) return;
    utterance = undefined;
    window.speechSynthesis.cancel();
    read.textContent = 'Read latest reply';
    get('reading-status').textContent = '';
  }

  if (window.speechSynthesis && window.SpeechSynthesisUtterance) {
    read.hidden = false;
    read.addEventListener('click', () => {
      if (utterance) return stopReading();
      speech.cancel();
      const current = new SpeechSynthesisUtterance(latestReply);
      current.lang = /[\u0900-\u097f]/u.test(latestReply) ? 'hi-IN' : 'en-IN';
      const voices = window.speechSynthesis.getVoices();
      const prefix = current.lang.split('-')[0];
      current.voice = voices.find(voice => voice.lang === current.lang) ||
        voices.find(voice => voice.lang.toLowerCase().startsWith(prefix)) || null;
      if (voices.length && !current.voice) {
        get('reading-status').textContent = 'No matching voice available. The reply is shown above.';
        return;
      }
      utterance = current;
      current.onstart = () => {
        if (utterance === current) get('reading-status').textContent = 'Speaking…';
      };
      current.onend = current.onerror = event => {
        if (utterance !== current) return;
        utterance = undefined;
        read.textContent = 'Read latest reply';
        get('reading-status').textContent = event.type === 'error' ? 'Audio unavailable. The reply is shown above.' : '';
      };
      read.textContent = 'Stop reply';
      get('reading-status').textContent = 'Preparing audio…';
      window.speechSynthesis.speak(current);
    });
  }
  mic.addEventListener('click', stopReading, { capture: true });
  window.addEventListener('pagehide', stopReading);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stopReading(); });

  function update() {
    get('try').dataset.step = busy ? 'submitting' : step;
    get('feedback-review-panel').hidden = !fields.summary;
    get('original-text').textContent = fields.originalTranscript || 'Waiting for your feedback';
    get('summary-text').textContent = fields.summary || 'Waiting for your feedback';
    get('detail-text').textContent = fields.detail || 'Optional';
    get('edit-summary').disabled = busy || !fields.summary;
    get('edit-detail').disabled = busy || !fields.summary || step !== 'review';
    get('confirm-feedback').disabled = busy || step !== 'review';
    get('confirm-feedback').textContent = busy ? 'Sending…' : 'Confirm and send';
    get('cancel-feedback').hidden = !fields.summary || busy;
    get('skip-detail').hidden = step !== 'clarify' || busy;
    get('language-note').hidden = lang.value !== 'hinglish';
    lang.disabled = busy;
    input.disabled = busy;
    get('feedback-form').querySelector('button').disabled = busy;
    const preview = get('preview-categories');
    preview.hidden = !fields.summary;
    preview.querySelector('p').textContent = fields.summary ? analyzeFeedback(fields.summary, fields.detail).categories.join(', ') : '';
    speech.setBusy(busy || checking);
  }

  function review() {
    step = 'review';
    say('BoloBack', copy().review);
    update();
  }

  function edit(field) {
    if (busy || !fields.summary) return;
    step = field;
    say('BoloBack', field === 'summary' ? copy().edit : copy().detail);
    update();
  }

  function reset() {
    fields.originalTranscript = fields.summary = fields.detail = '';
    step = 'initial';
    channel = 'text';
    requestId = crypto.randomUUID();
    submitted = undefined;
  }

  function cancel() {
    if (busy) return;
    speech.cancel();
    stopReading();
    reset();
    input.value = '';
    get('feedback-receipt').textContent = '';
    say('BoloBack', copy().cancelled);
    update();
  }

  function accept(value, source) {
    const text = value.trim();
    if (busy || !text) return;
    if (text.length > 1000) return say('BoloBack', 'Please keep each answer to 1,000 characters.');
    say(source === 'voice' ? 'You · voice' : 'You', text);
    const command = feedbackCommand(text);
    if (command === 'cancel') return cancel();
    if (command === 'confirm') {
      if (step === 'review') void submit(source);
      else say('BoloBack', copy().incomplete);
      return;
    }
    if (command) return edit(command);
    if (step === 'review') return say('BoloBack', copy().clarify);
    if (source === 'voice') channel = 'voice';
    requestId = crypto.randomUUID();
    submitted = undefined;
    get('feedback-receipt').textContent = '';
    if (step === 'initial') {
      fields.originalTranscript = fields.summary = text;
      const question = followUp(text, lang.value);
      if (!question) return review();
      step = 'clarify';
      say('BoloBack', question);
      update();
    } else {
      fields[step === 'summary' ? 'summary' : 'detail'] = text;
      review();
    }
  }

  async function submit(source) {
    if (busy || step !== 'review') return;
    speech.cancel();
    stopReading();
    busy = true;
    update();
    try {
      submitted ??= { ...fields, channel, language: lang.value, context: config.context, sessionId: config.sessionId,
        requestId, confirmed: true, confirmationMethod: source };
      const record = await request('/api/merchants/' + config.merchantId + '/feedback', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(submitted),
      });
      reset();
      get('feedback-receipt').textContent = 'Saved as #' + record.id.slice(0, 8).toUpperCase();
      say('BoloBack', copy().saved);
      if (embedded && window.parent !== window && config.parentOrigin) {
        window.parent.postMessage({ type: 'boloback:feedback-submitted', id: record.id, merchantId: record.merchantId }, config.parentOrigin);
      }
    } catch (error) {
      say('BoloBack', 'Could not save your feedback. ' + error.message + ' Confirm again to retry.');
    } finally {
      busy = false;
      update();
    }
  }

  lang.addEventListener('change', () => {
    speech.cancel();
    stopReading();
    if (step === 'clarify') {
      const question = followUp(fields.summary, lang.value);
      if (question) say('BoloBack', question);
    }
    update();
  });
  get('diagnose-mic').addEventListener('click', async event => {
    if (checking) return;
    const control = event.currentTarget;
    checking = control.disabled = true;
    stopReading();
    speech.cancel();
    update();
    get('mic-diagnostic').textContent = 'Checking audio input access…';
    try {
      get('mic-diagnostic').textContent = await checkMicrophone(navigator.mediaDevices);
    } finally {
      checking = control.disabled = false;
      update();
    }
  });
  const heroAction = main.querySelector('.hero-actions .primary');
  heroAction?.addEventListener('click', () => {
    const target = mic.disabled ? input : mic;
    requestAnimationFrame(() => target.focus({ preventScroll: true }));
  });
  get('feedback-form').addEventListener('submit', event => {
    event.preventDefault();
    accept(input.value, 'text');
    input.value = '';
  });
  get('edit-summary').addEventListener('click', () => { edit('summary'); input.focus(); });
  get('edit-detail').addEventListener('click', () => { edit('detail'); input.focus(); });
  get('skip-detail').addEventListener('click', review);
  get('cancel-feedback').addEventListener('click', cancel);
  get('confirm-feedback').addEventListener('click', () => void submit('text'));
  say('BoloBack', config.invitation);
  update();
}
