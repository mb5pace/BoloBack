import { bindMicrophone } from './speech.js';

export function followUp(summary) {
  if (/\b(wait\w*|queue|slow|delay\w*|minutes?|took|quick|fast)\b/i.test(summary)) return 'About how long did you wait?';
  if (/\b(latte|chai|coffee|food|drink|croissant|sandwich|taste|meal)\b/i.test(summary)) return 'What stood out about the food or drink?';
  if (/\b(staff|service|server|employee)\b/i.test(summary)) return 'What did the staff do that shaped your experience?';
  return 'What is one detail that would help the café understand what happened?';
}

export function renderFeedback(main, { heading, icon, waveform, request, api }) {
  main.innerHTML = heading('THE ORANGE ROOM CAFÉ', 'Tell us how<br><em>it went.</em>', 'Speak or type your feedback, answer a follow-up, and review what the café will receive.') + `
    <div class="checkout-grid feedback-grid">
      <section class="voice panel" aria-labelledby="voice-title">
        <div class="panel-title"><span class="tile">${icon('mic')}</span><div><h2 id="voice-title">Voice feedback</h2><p>English (India)</p></div></div>
        <div class="voice-stage">${waveform}<button id="feedback-mic" class="mic-button" type="button" aria-label="Start microphone" aria-pressed="false">${icon('mic')}</button>${waveform}</div>
        <p id="feedback-status" class="mic-status" role="status">Tap to speak</p>
        <p class="speech-note">Your browser may use an online speech service. The café receives the text you confirm.</p>
        <div id="feedback-log" class="conversation" role="log" aria-label="Feedback conversation"></div>
        <form class="command-form" id="feedback-form">
          <label class="sr-only" for="feedback-input">Type feedback or a correction</label>
          <input id="feedback-input" maxlength="1000" autocomplete="off" placeholder="Or type your feedback…">
          <button aria-label="Send message">${icon('send')}</button>
        </form>
      </section>
      <aside class="cart panel" aria-labelledby="review-title">
        <div class="panel-title"><span class="tile">${icon('check')}</span><div><h2 id="review-title">Review feedback</h2><p>Send when both answers look right</p></div></div>
        <div class="feedback-review">
          <div><strong>Experience</strong><p id="summary-text">Waiting for your feedback</p><button class="secondary" id="edit-summary" type="button" disabled>Edit experience</button></div>
          <div><strong>Follow-up</strong><p id="detail-text">Waiting for your answer</p><button class="secondary" id="edit-detail" type="button" disabled>Edit follow-up</button></div>
        </div>
        <button class="primary" id="confirm-feedback" type="button" disabled>Confirm and send</button>
        <p class="cart-note" id="feedback-receipt" role="status"></p>
      </aside>
    </div>`;

  const get = id => document.getElementById(id);
  const input = get('feedback-input');
  const confirm = get('confirm-feedback');
  const fields = { summary: '', detail: '' };
  let step = 'summary';
  let channel = 'text';
  let requestId = crypto.randomUUID();
  let busy = false;
  let receipt;
  const speech = bindMicrophone(get('feedback-mic'), get('feedback-status'), () => 'en-IN', value => accept(value, 'voice'));

  function say(speaker, message) {
    const log = get('feedback-log');
    const row = document.createElement('p');
    row.className = speaker === 'BoloBack' ? 'assistant' : 'customer';
    const name = document.createElement('strong');
    const text = document.createElement('span');
    name.textContent = speaker;
    text.textContent = message;
    row.append(name, text);
    log.append(row);
    log.scrollTop = log.scrollHeight;
  }

  function update() {
    get('summary-text').textContent = fields.summary || 'Waiting for your feedback';
    get('detail-text').textContent = fields.detail || 'Waiting for your answer';
    get('edit-summary').disabled = busy || !fields.summary || Boolean(receipt);
    get('edit-detail').disabled = busy || !fields.detail || Boolean(receipt);
    confirm.disabled = busy || step !== 'review';
    input.disabled = busy;
    get('feedback-form').querySelector('button').disabled = busy;
    confirm.textContent = busy ? 'Sending…' : 'Confirm and send';
    speech.setBusy(busy);
  }

  function edit(field) {
    if (busy || receipt || !fields[field]) return;
    step = field;
    say('BoloBack', field === 'summary' ? 'Please give the corrected experience. I’ll ask a new follow-up.' : 'Please give the corrected follow-up answer.');
    update();
  }

  function accept(value, source) {
    const text = value.trim();
    if (busy || !text || text.length > 1000) return;
    say(source === 'voice' ? 'You · voice' : 'You', text);
    const command = text.toLowerCase().replace(/[.!?]+$/, '');
    if (/^(?:confirm|confirm feedback|send feedback|confirm and send)$/.test(command)) {
      if (step === 'review') void submit();
      else say('BoloBack', 'Complete both answers before confirming.');
      return;
    }
    if (/^(?:edit|correct) (?:the )?(?:experience|feedback|follow-up|follow up)$/.test(command)) {
      edit(/follow/.test(command) ? 'detail' : 'summary');
      return;
    }
    if (step === 'review') {
      say('BoloBack', 'Say “edit experience” or “edit follow-up” to make a correction, or say “confirm feedback” to send.');
      return;
    }
    if (receipt) {
      receipt = undefined;
      channel = 'text';
      get('feedback-receipt').textContent = '';
    }
    if (source === 'voice') channel = 'voice';
    fields[step] = text;
    requestId = crypto.randomUUID();
    if (step === 'summary') {
      fields.detail = '';
      step = 'detail';
      say('BoloBack', followUp(text));
    } else {
      step = 'review';
      say('BoloBack', 'Please review both answers. Say “confirm feedback” or select Confirm and send to submit.');
    }
    update();
  }

  async function submit() {
    if (busy || step !== 'review') return;
    speech.cancel();
    busy = true;
    update();
    try {
      receipt = await request(api + '/feedback', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...fields, channel, requestId, confirmed: true }),
      });
      fields.summary = '';
      fields.detail = '';
      step = 'summary';
      get('feedback-receipt').textContent = 'Saved as #' + receipt.id.slice(0, 8).toUpperCase();
      say('BoloBack', 'Thanks. Your feedback was sent to the café.');
    } catch (error) {
      say('BoloBack', 'Couldn’t save your feedback. ' + error.message + ' You can confirm again to retry.');
    } finally {
      busy = false;
      update();
    }
  }

  get('feedback-form').addEventListener('submit', event => {
    event.preventDefault();
    accept(input.value, 'text');
    input.value = '';
  });
  get('edit-summary').addEventListener('click', () => { edit('summary'); input.focus(); });
  get('edit-detail').addEventListener('click', () => { edit('detail'); input.focus(); });
  confirm.addEventListener('click', submit);
  say('BoloBack', 'How was your visit to The Orange Room?');
  update();
}

export function renderFeedbackRecords(main, request, api) {
  const panel = document.createElement('section');
  panel.className = 'panel dashboard-orders feedback-records';
  panel.innerHTML = '<div class="section-head"><h2>Submitted feedback</h2><button class="secondary" type="button">Refresh feedback</button></div><p role="status"></p><div class="table-scroll"></div>';
  main.prepend(panel);
  const intro = main.querySelector('.page-intro');
  intro.after(panel);
  const refresh = panel.querySelector('button');
  const status = panel.querySelector('[role="status"]');
  const results = panel.querySelector('.table-scroll');
  const date = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });

  async function load() {
    refresh.disabled = true;
    status.textContent = 'Loading feedback…';
    try {
      const { records } = await request(api + '/feedback');
      results.replaceChildren();
      status.textContent = records.length ? '' : 'No feedback submitted yet.';
      if (!records.length) return;
      const table = document.createElement('table');
      table.innerHTML = '<thead><tr><th>Record</th><th>Submitted (IST)</th><th>Experience</th><th>Follow-up</th><th>Input</th></tr></thead><tbody></tbody>';
      const rows = table.tBodies[0];
      for (const record of records) {
        const row = rows.insertRow();
        for (const value of ['#' + record.id.slice(0, 8).toUpperCase(), date.format(new Date(record.createdAt)), record.summary, record.detail, record.channel]) {
          row.insertCell().textContent = value;
        }
      }
      results.append(table);
    } catch (error) {
      status.textContent = 'Couldn’t load feedback. ' + error.message;
    } finally {
      refresh.disabled = false;
    }
  }
  refresh.addEventListener('click', load);
  void load();
}
