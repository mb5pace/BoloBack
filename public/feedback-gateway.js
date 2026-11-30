import { languages, merchants } from './feedback-core.js';

function validOrigin(value) {
  try {
    const url = new URL(value);
    if (['https:', 'http:'].includes(url.protocol) && url.origin === value) return value;
  } catch {}
  return '';
}

export function widgetConfig(params = new URLSearchParams()) {
  const merchantId = params.get('merchant') || 'orange-room';
  if (!Object.hasOwn(merchants, merchantId)) throw new Error('Choose a configured feedback merchant.');
  const defaults = merchants[merchantId];
  const short = (name, max) => (params.get(name) || '').trim().slice(0, max);
  const accent = short('accent', 7);
  const language = short('language', 20);
  return {
    merchantId,
    name: short('name', 80) || defaults.name,
    accent: /^#[0-9a-f]{6}$/i.test(accent) ? accent : defaults.accent,
    language: Object.hasOwn(languages, language) ? language : defaults.language,
    invitation: short('invitation', 240) || defaults.invitation,
    sessionId: short('session', 120),
    parentOrigin: validOrigin(params.get('parentOrigin')),
  };
}

const merchantOptions = Object.entries(merchants).map(([id, config]) => '<option value="' + id + '">' + config.name + '</option>').join('');
const categoryOptions = ['Product quality', 'Delivery', 'Packaging', 'Service', 'Waiting time', 'Pricing', 'Suggestions', 'Other'];
const sentiments = ['positive', 'negative', 'mixed', 'neutral', 'unknown'];

export function renderPlayground(main, heading) {
  main.innerHTML = heading('DEVELOPER PLAYGROUND', 'Embed <em>voice feedback.</em>', 'Choose a merchant and try the same feedback widget your customers will use.') + `
    <div class="playground-grid">
      <section class="panel integration">
        <h2>Embed code</h2>
        <label>Merchant <select id="embed-merchant">${merchantOptions}</select></label>
        <label>Session or order reference <input id="embed-session" maxlength="120" placeholder="Optional"></label>
        <pre><code id="snippet"></code></pre>
        <button class="secondary" id="copy" type="button">Copy embed code</button>
        <p id="copy-status" role="status"></p>
      </section>
      <section class="panel integration">
        <h2>Submission event</h2><p>Submit feedback in the preview to inspect the event.</p>
        <pre id="event-output" aria-live="polite">Waiting for feedback…</pre>
      </section>
    </div>
    <section class="panel widget-preview">
      <div class="section-head"><h2>Feedback widget preview</h2><a id="direct-widget" target="_blank" rel="noopener">Open widget directly</a></div>
      <iframe title="BoloBack feedback preview" allow="microphone" id="preview"></iframe>
    </section>`;
  const get = id => document.getElementById(id);
  const frame = get('preview');
  let widget;
  let snippet;
  function update() {
    widget = new URL('/widget', location.origin);
    const id = get('embed-merchant').value;
    const config = merchants[id];
    widget.search = new URLSearchParams({ merchant: id, name: config.name, accent: config.accent,
      language: config.language, invitation: config.invitation, session: get('embed-session').value,
      parentOrigin: location.origin }).toString();
    snippet = '<iframe\n  title="BoloBack feedback"\n  src="' + widget.href.replaceAll('&', '&amp;') +
      '"\n  allow="microphone"\n  width="100%"\n  height="900"\n></iframe>';
    get('snippet').textContent = snippet;
    get('direct-widget').href = widget.href;
    get('event-output').textContent = 'Waiting for feedback…';
    frame.src = widget.href;
  }
  get('embed-merchant').addEventListener('change', update);
  get('embed-session').addEventListener('change', update);
  window.addEventListener('message', event => {
    if (event.origin !== widget.origin || event.source !== frame.contentWindow ||
        event.data?.type !== 'boloback:feedback-submitted' || event.data.merchantId !== widget.searchParams.get('merchant')) return;
    get('event-output').textContent = JSON.stringify(event.data, null, 2);
  });
  get('copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(snippet);
      get('copy-status').textContent = 'Embed code copied.';
    } catch {
      get('copy-status').textContent = 'Clipboard unavailable. Select and copy the code above.';
    }
  });
  update();
}

function block(label, value) {
  const row = document.createElement('p');
  const title = document.createElement('strong');
  const text = document.createElement('span');
  title.textContent = label;
  text.textContent = value;
  row.append(title, text);
  return row;
}

export function renderDashboard(main, heading, request) {
  main.innerHTML = heading('BUSINESS DASHBOARD', 'Customer <em>feedback.</em>', 'Review confirmed feedback and see which themes customers mention.') + `
    <section class="panel integration">
      <form id="feedback-filters" class="feedback-filters">
        <label>Search <input type="search" name="q" maxlength="200" placeholder="Text, record ID or reference"></label>
        <label>Merchant <select name="merchant"><option value="">All merchants</option>${merchantOptions}</select></label>
        <label>Category <select name="category"><option value="">All categories</option>${categoryOptions.map(value => '<option>' + value + '</option>').join('')}</select></label>
        <label>Sentiment <select name="sentiment"><option value="">All sentiments</option>${sentiments.map(value => '<option>' + value + '</option>').join('')}</select></label>
        <button class="secondary" type="submit">Apply filters / refresh</button>
      </form>
      <p id="records-status" role="status"></p>
    </section>
    <section class="metrics feedback-metrics" id="feedback-metrics" aria-label="Filtered counts"></section>
    <section class="panel integration feedback-records" id="feedback-breakdown" aria-label="Feedback breakdown" hidden></section>
    <section class="panel integration feedback-records">
      <div class="section-head"><div><h2>Recent feedback</h2><p>Latest 50 matching submissions</p></div></div>
      <div id="feedback-results"></div>
    </section>
    <p class="cart-note"><a href="/orders">Open café order metrics</a></p>`;

  const get = id => document.getElementById(id);
  const form = get('feedback-filters');
  const status = get('records-status');
  for (const [name, value] of new URLSearchParams(location.search)) {
    if (['merchant', 'category', 'sentiment', 'q'].includes(name)) form.elements.namedItem(name).value = value;
  }
  const date = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });
  const format = (values, names = {}) => Object.entries(values).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([label, count]) => (names[label]?.label || label) + ' (' + count + ')').join(' · ') || 'No matching data';

  async function load() {
    const refresh = form.querySelector('button');
    refresh.disabled = true;
    status.textContent = 'Loading feedback…';
    try {
      const query = new URLSearchParams(new FormData(form));
      const { records, analytics } = await request('/api/feedback-dashboard?' + query);
      const figures = [['Submissions', analytics.total], ['Positive', analytics.sentiments.positive || 0],
        ['Negative', analytics.sentiments.negative || 0], ['Mixed', analytics.sentiments.mixed || 0]];
      get('feedback-metrics').innerHTML = figures.map(([label, value]) => '<div class="panel metric"><p>' + label + '</p><strong>' + value + '</strong></div>').join('');
      const breakdown = get('feedback-breakdown');
      breakdown.hidden = !analytics.total;
      breakdown.replaceChildren(block('Input method', format(analytics.inputs)), block('Languages', format(analytics.languages, languages)),
        block('Feedback categories', format(analytics.categories)), block('Complaint categories', format(analytics.complaints)));
      const results = get('feedback-results');
      results.replaceChildren();
      for (const record of records) {
        const entry = document.createElement('details');
        entry.className = 'feedback-entry';
        const title = document.createElement('summary');
        title.textContent = (merchants[record.merchantId]?.name || record.merchantId) + ' · #' + record.id.slice(0, 8).toUpperCase() + ' · ' + record.sentiment;
        entry.append(title, block('Confirmed summary', record.summary), block('Original input', record.originalTranscript),
          block('Follow-up', record.detail || '—'), block('Categories', record.categories.join(', ')),
          block('Extracted customer issues', record.issues.join(' · ') || 'None detected'),
          block('Customer suggestions', record.suggestions.join(' · ') || 'None detected'),
          block('Suggested business actions', record.actions.join(' · ') || 'None suggested'),
          block('Submitted', date.format(new Date(record.createdAt)) + ' · ' + record.channel + ' · ' +
            (languages[record.language]?.label || 'Language unrecorded') + (record.sessionId ? ' · Reference ' + record.sessionId : '')));
        results.append(entry);
      }
      status.textContent = records.length ? 'Analysis uses local rules.' : 'No feedback matches these filters.';
    } catch (error) {
      status.textContent = 'Could not load feedback. ' + error.message;
    } finally {
      refresh.disabled = false;
    }
  }
  form.addEventListener('submit', event => { event.preventDefault(); void load(); });
  void load();
}
