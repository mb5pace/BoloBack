import { languages, merchants, invitations, transactionContext } from './feedback-core.js';

import QRCode from './qr.js';
const touchpoints = Object.keys(invitations).map(key => '<option>' + key + '</option>').join('');

function validOrigin(value) {
  try {
    const url = new URL(value);
    if (['https:', 'http:'].includes(url.protocol) && url.origin === value) return value;
  } catch {}
  return '';
}

export function widgetConfig(params = new URLSearchParams()) {
  const merchantId = params.get('merchantId') || params.get('merchant') || 'orange-room';
  if (!Object.hasOwn(merchants, merchantId)) throw new Error('Choose a configured feedback merchant.');
  const defaults = merchants[merchantId];
  const short = (name, max) => (params.get(name) || '').trim().slice(0, max);
  const accent = short('accent', 7);
  const language = short('language', 20);
  const context = transactionContext({
    ...Object.fromEntries(['touchpoint','orderRef','locationRef'].filter(key => params.has(key)).map(key => [key, params.get(key)])),
    ...(params.has('productRefs') ? { productRefs: params.get('productRefs').split(',') } : {}),
    ...(params.has('metadata') ? { metadata: JSON.parse(params.get('metadata')) } : {}),
  });
  return {
    context, merchantId,
    name: short('name', 80) || defaults.name,
    accent: /^#[0-9a-f]{6}$/i.test(accent) ? accent : defaults.accent,
    language: Object.hasOwn(languages, language) ? language : defaults.language,
    invitation: short('invitation', 240) || (context.touchpoint === 'general' ? defaults.invitation : invitations[context.touchpoint]),
    sessionId: short('sessionRef', 120) || short('session', 120),
    parentOrigin: validOrigin(params.get('parentOrigin')),
  };
}

const merchantOptions = Object.entries(merchants).map(([id, config]) => '<option value="' + id + '">' + config.name + '</option>').join('');
const categoryOptions = ['Product quality', 'Delivery', 'Packaging', 'Service', 'Waiting time', 'Pricing', 'Suggestions', 'Other'];
const sentiments = ['positive', 'negative', 'mixed', 'neutral', 'unknown'];

export function renderPlayground(main, heading) {
  main.classList.add('playground-page');
  main.innerHTML = heading('INTEGRATIONS', 'Voice feedback, <em>where it belongs.</em>', 'Configure the widget, try it in a merchant page, and copy the iframe when you’re ready.') + `
    <div class="playground-grid">
      <div class="integration-column">
      <form class="panel integration" id="embed-config">
        <h2>Widget configuration</h2>
        <label>Merchant <select id="embed-merchant">${merchantOptions}</select></label>
        <label>Business display name <input id="embed-name" maxlength="80"></label>
        <div class="integration-fields">
          <label>Brand accent <input id="embed-accent" type="color"></label>
          <label>Default language <select id="embed-language">${Object.entries(languages).map(([id, language]) => '<option value="' + id + '">' + language.label + '</option>').join('')}</select></label>
        </div>
        <label>Touchpoint <select id="touchpoint"><option value="">Merchant default</option>${touchpoints}</select></label>
        <label>Invitation <input id="embed-invitation" maxlength="240"></label>
        <label>Session or order reference <input id="embed-session" maxlength="120" placeholder="Optional"></label>
        <button class="secondary apply-config" type="submit">Apply to preview</button>
        <p id="preview-status" role="status"></p>
      </form>
      <section class="panel integration code-panel">
        <div class="section-head"><h2>Embed code</h2><button class="secondary" id="copy" type="button">Copy integration</button></div>
        <label>Integration method <select id="method"><option>Iframe</option><option>Direct link</option><option>Feedback button</option><option>After checkout</option></select></label>
        <canvas id="qr" aria-label="QR code for the direct feedback link"></canvas>
        <pre><code id="snippet"></code></pre>
        <p id="copy-status" role="status"></p>
        <p>Serve the host on HTTPS or localhost. Delegate microphone access with <code>allow="microphone"</code> and in the host permissions policy if it sets one.</p>
      </section>
      <section class="panel integration">
        <h2>Submission event</h2><p>Submit feedback in the preview to inspect the event.</p>
        <pre id="event-output" aria-live="polite">Waiting for feedback…</pre>
      </section>
      </div>
    <section class="panel widget-preview">
      <div class="section-head"><h2>Merchant preview</h2><a id="direct-widget" target="_blank" rel="noopener">Open widget directly</a></div>
      <div class="merchant-preview-band"><strong id="preview-name"></strong><span>Customer care</span></div>
      <iframe title="BoloBack feedback preview" allow="microphone" id="preview"></iframe>
    </section>
    </div>`;
  const get = id => document.getElementById(id);
  const frame = get('preview');
  let widget;
  let snippet;
  function defaults() {
    const config = merchants[get('embed-merchant').value];
    get('embed-name').value = config.name;
    get('embed-accent').value = config.accent;
    get('embed-language').value = config.language;
    get('embed-invitation').value = config.invitation;
  }
  function update() {
    widget = new URL('/widget', location.origin);
    const id = get('embed-merchant').value;
    const config = merchants[id];
    widget.search = new URLSearchParams({ merchant: id, name: get('embed-name').value.trim() || config.name, accent: get('embed-accent').value,
      language: get('embed-language').value, invitation: get('embed-invitation').value.trim() || config.invitation, session: get('embed-session').value.trim(),
      parentOrigin: location.origin }).toString();
    if (get('touchpoint').value) {
      widget.searchParams.set('touchpoint',get('touchpoint').value);
      if (widget.searchParams.get('invitation') === config.invitation) widget.searchParams.delete('invitation');
    }
    const direct = new URL(widget);
    for (const key of ['invitation','name','language','accent']) if (direct.searchParams.get(key) === config[key]) direct.searchParams.delete(key);
    direct.searchParams.delete('parentOrigin');
    const escapeURL = url => url.href.replaceAll('&','&amp;');
    const integration = get('method').value;
    if (integration === 'Iframe') snippet = '<iframe title="BoloBack feedback" allow="microphone" src="' + escapeURL(widget) + '" width="100%" height="900"></iframe>';
    if (integration === 'Direct link') snippet = direct.href;
    if (integration === 'Feedback button') snippet = '<a href="' + escapeURL(direct) + '" target="_blank" rel="noopener">Give feedback</a>';
    if (integration === 'After checkout') snippet = 'function onOrderComplete(orderRef) {\n  const link = new URL(' + JSON.stringify(direct.href) + ');\n  link.searchParams.set("touchpoint", "post-purchase");\n  link.searchParams.delete("invitation");\n  link.searchParams.set("orderRef", orderRef);\n  location.assign(link);\n}';
    const qr = new QRCode(0, 1);
    qr.addData(direct.href);
    const fits = direct.href.length <= 2900;
    if (fits) qr.make();
    const canvas = get('qr');
    const scale = 4;
    canvas.height = canvas.width = (qr.moduleCount + 8) * scale;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = 'white';
    ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.fillStyle = 'black';
    canvas.hidden = !fits;
    canvas.title = 'Scan to open the feedback link';
    if (fits) qr.modules.forEach((row,y) => row.forEach((dark,x) => { if (dark) ctx.fillRect((x+4)*scale,(y+4)*scale,scale,scale); }));
    get('snippet').textContent = snippet;
    get('copy').textContent = 'Copy integration';
    get('copy-status').textContent = fits ? '' : 'Shorten the invitation to generate a QR code.';
    get('preview-name').textContent = widget.searchParams.get('name');
    get('preview-name').closest('.merchant-preview-band').style.setProperty('--preview-accent', widget.searchParams.get('accent'));
    get('direct-widget').href = direct.href;
    get('event-output').textContent = 'Waiting for feedback…';
    frame.src = widget.href;
  }
  get('method').addEventListener('change', update);
  get('embed-merchant').addEventListener('change', () => {
    defaults();
    update();
    get('preview-status').textContent = 'Merchant preview updated.';
  });
  get('embed-config').addEventListener('submit', event => {
    event.preventDefault();
    update();
    get('preview-status').textContent = 'Configuration applied.';
  });
  window.addEventListener('message', event => {
    if (event.origin !== widget.origin || event.source !== frame.contentWindow ||
        typeof event.data?.id !== 'string' || !/^[a-f0-9-]{36}$/i.test(event.data.id) || event.data?.type !== 'boloback:feedback-submitted' || event.data.merchantId !== widget.searchParams.get('merchant')) return;
    get('event-output').textContent = JSON.stringify(event.data, null, 2);
  });
  get('copy').addEventListener('click', async () => {
    const copiedSnippet = snippet;
    try {
      await navigator.clipboard.writeText(copiedSnippet);
      if (copiedSnippet !== snippet) return;
      get('copy').textContent = 'Copied';
      get('copy-status').textContent = 'Integration copied.';
    } catch {
      if (copiedSnippet === snippet) get('copy-status').textContent = 'Clipboard unavailable. Select and copy the code above.';
    }
  });
  defaults();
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
  main.classList.add('business-page');
  main.innerHTML = heading('BUSINESS DASHBOARD', 'Feedback <em>Inbox.</em>', 'Review confirmed customer feedback and the themes it surfaces.') + `
    <nav aria-label="Dashboard sections" class="dashboard-nav"><a href="#feedback-metrics">Overview</a><a href="#feedback-inbox">Feedback inbox</a><a href="/orders">Café demo metrics</a></nav>
    <section class="panel integration">
      <form id="feedback-filters" class="feedback-filters">
        <label>Search <input type="search" name="q" maxlength="200" placeholder="Text, record ID or reference"></label>
        <label>Merchant <select name="merchant"><option value="">All merchants</option>${merchantOptions}</select></label>
        <label>Touchpoint <select name="touchpoint"><option value="">All touchpoints</option>${touchpoints}</select></label><label>Language <select name="language"><option value="">All languages</option><option>en-IN</option><option>hi-IN</option><option>hinglish</option></select></label><label>Submission date (UTC)<input type="date" name="date"></label><label><input type="checkbox" name="attention"> Reported problems only</label><label>Category <select name="category"><option value="">All categories</option>${categoryOptions.map(value => '<option>' + value + '</option>').join('')}</select></label>
        <label>Sentiment <select name="sentiment"><option value="">All sentiments</option>${sentiments.map(value => '<option>' + value + '</option>').join('')}</select></label>
        <button class="secondary" type="submit">Apply filters / refresh</button>
      </form>
      <button class="secondary" id="sample">Confirm and save synthetic delivery example</button><p id="records-status" role="status"></p>
    </section>
    <section class="metrics feedback-metrics" id="feedback-metrics" aria-label="Filtered counts"></section>
    <section class="panel integration feedback-records" id="feedback-breakdown" aria-label="Feedback breakdown" hidden></section>
    <section class="panel integration feedback-records" id="feedback-inbox">
      <div class="section-head"><div><h2>Recent feedback</h2><p>Latest 50 matching submissions</p></div></div>
      <div id="feedback-results"></div>
    </section>`;

  const get = id => document.getElementById(id);
  const form = get('feedback-filters');
  const status = get('records-status');
  for (const [name, value] of new URLSearchParams(location.search)) {
    if (['merchant', 'category', 'sentiment', 'q'].includes(name)) form.elements.namedItem(name).value = value;
  }
  const date = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });
  const format = (values, names = {}) => Object.entries(values).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([label, count]) => (names[label]?.label || label) + ' (' + count + ')').join(' · ') || 'No matching data';
  function distribution(title, values, total) {
    const group = document.createElement('section');
    const heading = document.createElement('h3');
    heading.textContent = title;
    group.append(heading);
    const entries = Object.entries(values).sort((a, b) => b[1] - a[1]);
    if (!entries.length) group.append(block('No matching data', ''));
    for (const [label, count] of entries) {
      const row = block(label, String(count));
      row.className = 'chart-row';
      const bar = document.createElement('meter');
      bar.min = 0;
      bar.max = total;
      bar.value = count;
      bar.setAttribute('aria-label', label + ' (' + count + ' of ' + total + ')');
      group.append(row, bar);
    }
    return group;
  }

  async function load() {
    const refresh = form.querySelector('button');
    if (refresh.disabled) return;
    refresh.disabled = true;
    get('feedback-results').setAttribute('aria-busy', 'true');
    status.textContent = 'Loading feedback…';
    try {
      const query = new URLSearchParams(new FormData(form));
      const { records, analytics } = await request('/api/feedback-dashboard?' + query);
      const figures = [['Submissions', analytics.total], ['Positive', analytics.sentiments.positive || 0],
        ['Neutral', analytics.sentiments.neutral || 0], ['Negative', analytics.sentiments.negative || 0], ['Mixed', analytics.sentiments.mixed || 0]];
      get('feedback-metrics').innerHTML = figures.map(([label, value]) => '<div class="panel metric"><p>' + label + '</p><strong>' + value + '</strong></div>').join('');
      const breakdown = get('feedback-breakdown');
      breakdown.hidden = !analytics.total;
      const breakdownText = document.createElement('section');
      breakdownText.append(block('Input method', format(analytics.inputs)), block('Languages', format(analytics.languages, languages)),
        block('Complaint categories', format(analytics.complaints)));
      breakdown.replaceChildren(distribution('Sentiment distribution', analytics.sentiments, analytics.total),
        distribution('Top feedback categories', analytics.categories, analytics.total), breakdownText);
      const results = get('feedback-results');
      results.replaceChildren();
      for (const record of records) {
        const entry = document.createElement('details');
        entry.className = 'feedback-entry';
        const title = document.createElement('summary');
        const name = document.createElement('strong');
        name.textContent = merchants[record.merchantId]?.name || record.merchantId;
        const reference = document.createElement('span');
        reference.textContent = '#' + record.id.slice(0, 8).toUpperCase() + ' · ' + date.format(new Date(record.createdAt));
        const sentiment = document.createElement('span');
        sentiment.className = 'record-sentiment';
        sentiment.dataset.sentiment = record.sentiment;
        sentiment.textContent = record.sentiment;
        title.append(name, reference, sentiment);
        entry.append(title, block('Confirmed summary', record.summary), block('Original input', record.originalTranscript),
          block('Follow-up', record.detail || '—'), block('Categories', record.categories.join(', ')),
          block('Extracted customer issues', record.issues.join(' · ') || 'None detected'),
          block('Customer suggestions', record.suggestions.join(' · ') || 'None detected'),
          block('Suggested business actions', record.actions.join(' · ') || 'None suggested'),
          block('Processing', (record.processingMode === 'local-rules' ? 'Local rules' : 'Unrecorded') +
            (record.confirmation?.method ? ' · Confirmed by ' + record.confirmation.method : ' · Method unrecorded')),
          block('Submitted', date.format(new Date(record.createdAt)) + ' · ' + record.channel + ' · ' +
            (languages[record.language]?.label || 'Language unrecorded') + (record.sessionId ? ' · Reference ' + record.sessionId : '')));
        entry.append(block('Touchpoint', record.context?.touchpoint || 'general'), block('Status',record.resolutionStatus || 'New'));
        if (record.synthetic) {
          const label = document.createElement('label');
          label.textContent = 'Synthetic example status ';
          const select = document.createElement('select');
          for (const value of ['New','Seen','In progress','Resolved']) select.add(new Option(value,value));
          select.value = record.resolutionStatus;
          select.onchange = async () => {
            try { await demoPost('/status',{status:select.value}); await load(); }
            catch (error) { status.textContent = error.message; select.value = record.resolutionStatus; }
          };
          label.append(select); entry.append(label);
        }
        results.append(entry);
      }
      status.textContent = records.length ? 'Analysis uses local rules.' : 'No feedback matches these filters.';
    } catch (error) {
      status.textContent = 'Could not load feedback. ' + error.message;
    } finally {
      get('feedback-results').setAttribute('aria-busy', 'false');
      refresh.disabled = false;
    }
  }
  const demoPost = (path, body) => request('/api/demo-feedback'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  get('sample').onclick = async () => {
    try { await demoPost('',{confirmed:true}); await load(); }
    catch (error) { status.textContent = error.message; }
  };
  form.addEventListener('submit', event => { event.preventDefault(); void load(); });
  void load();
}
