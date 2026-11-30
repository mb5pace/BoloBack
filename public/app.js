import { bindMicrophone } from './speech.js';
import { renderFeedback, renderFeedbackRecords } from './feedback.js';
import { parseCommand, applyChanges } from './checkout.js';

const main = document.querySelector('#main');
const route = location.pathname;
const merchantId = 'orange-room';
const api = '/api/merchants/' + merchantId;
const iconPaths = {
  mic: '<rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v1a7 7 0 0 0 14 0v-1m-7 8v4m-4 0h8"/>',
  bag: '<path d="M4 8h16l1 13H3L4 8Z"/><path d="M8 10V6a4 4 0 0 1 8 0v4"/>',
  arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
  send: '<path d="M12 19V5m-6 6 6-6 6 6"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  coffee: '<path d="M5 7h12l-2 14H7L5 7ZM4 7h14M6 4h10m-5-2 2 2M6 12h10"/>',
  tea: '<path d="M4 9h13v4a6 6 0 0 1-6 6h-1a6 6 0 0 1-6-6V9Zm13 1h2a2 2 0 0 1 0 4h-2M3 22h16M8 6c-2-2 2-2 0-4m5 4c-2-2 2-2 0-4"/>',
  croissant: '<path d="M3 17 5 9l4-3 3 1 3-1 4 3 2 8-4-3-3 1h-4l-3-1-4 3Zm6-11 1 9m5-9-1 9M5 9l2 5m12-5-2 5"/>',
  sandwich: '<path d="M3 12 11 4l10 8H3Zm0 3h18v4H3zM8 9h1m5 0h1"/>',
  code: '<path d="m7 6-6 6 6 6m10-12 6 6-6 6M14 4l-4 16"/>',
};
const icon = name => '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + iconPaths[name] + '</svg>';
const waveform = '<span class="waveform" aria-hidden="true">' + '<i></i>'.repeat(31) + '</span>';
const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const money = value => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value / 100);
async function request(path, options) {
  const response = await fetch(path, options);
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || 'BoloBack could not reach the service.');
  return body;
}
const heading = (label, title, description) => `
  <section class="page-intro"><p class="eyebrow"><span></span>${label}</p><h1>${title}</h1><p>${description}</p></section>`;
const current = document.querySelector('[data-route="' + (route === '/widget' ? '/' : route) + '"]');
current?.setAttribute('aria-current', 'page');

function renderCheckout(catalog, embedded) {
  const products = new Map(catalog.items.map(item => [item.id, item]));
  const prompts = {
    'en-IN': ['Two iced lattes and a croissant', 'Make that three iced lattes', 'Remove the croissant'],
    'hi-IN': ['दो मसाला चाय और एक सैंडविच', 'एक मसाला चाय हटाओ'],
  };
  const state = { cart: new Map(), channel: 'manual', requestId: crypto.randomUUID(), pending: false, receipt: null };
  if (embedded) {
    document.body.classList.add('embedded');
    document.querySelector('#topbar').hidden = true;
    document.querySelector('#footer').hidden = true;
  }
  main.innerHTML = heading('THE ORANGE ROOM CAFÉ', 'Order with<br><em>your voice.</em>',
    'Say what you’d like, make changes, and confirm when your order looks right.') + `
    <div class="checkout-grid">
        <section class="voice panel" aria-labelledby="voice-title">
          <div class="panel-head">
            <div class="panel-title"><span class="tile">${icon('mic')}</span><div><h2 id="voice-title">Voice assistant</h2><p>Order, edit or confirm</p></div></div>
            <label class="language"><span class="sr-only">Recognition language</span><select id="language"><option value="en-IN">English · IN</option><option value="hi-IN">हिन्दी · IN</option></select></label>
          </div>
          <div class="voice-stage">
            ${waveform}
            <button class="mic-button" id="mic" type="button" aria-label="Start microphone" aria-pressed="false">${icon('mic')}</button>
            ${waveform}
          </div>
          <p id="mic-status" class="mic-status" role="status">Tap to speak</p>
          <p class="speech-note">Your browser may use an online service to transcribe speech.</p>
          <div id="conversation" class="conversation" role="log" aria-label="Order conversation">
            <p class="assistant"><strong>BoloBack</strong><span>Hi! What can I get for you?</span></p>
          </div>
          <form id="command-form" class="command-form">
            <label class="sr-only" for="command">Type an order or change</label><input id="command" maxlength="250" autocomplete="off" placeholder="Or type your order here…"><button id="send" aria-label="Send message">${icon('send')}</button>
          </form>
          <div id="prompts" class="prompts" aria-label="Example commands"></div>
        </section>
      <aside class="cart panel" aria-labelledby="cart-title">
        <div class="panel-head"><div class="panel-title"><span class="tile">${icon('bag')}</span><div><h2 id="cart-title">Your order</h2><p>Review before confirming</p></div></div><span class="cart-count" id="cart-count"></span></div>
        <div id="cart-contents"></div>
        <div class="cart-total"><span>Total</span><strong id="total"></strong></div>
        <button class="primary" id="confirm" type="button">Confirm order ${icon('arrow')}</button>
        <p class="cart-note">Demo checkout · No payment collected</p>
      </aside>
        <section class="menu" aria-labelledby="menu-title">
          <div class="section-head"><h2 id="menu-title">Café menu</h2><p>Tap + to add items</p></div>
          <div class="menu-grid">${catalog.items.map(item => `
            <article class="menu-item panel"><span class="tile">${icon(item.icon)}</span>
              <div><h3>${escape(item.name)}</h3><p>${escape(item.detail)}</p><strong>${money(item.price)}</strong></div>
              <button class="small-button" type="button" data-add="${item.id}" aria-label="Add ${escape(item.name)}">${icon('plus')}</button>
            </article>`).join('')}</div>
        </section>
    </div>`;

  const get = id => document.getElementById(id);
  const mic = get('mic');
  const status = get('mic-status');
  const language = get('language');
  const command = get('command');
  const confirm = get('confirm');
  const conversation = get('conversation');
  const speech = bindMicrophone(mic, status, () => language.value, value => handleCommand(value, 'voice'));

  function say(speaker, text) {
    const line = document.createElement('p');
    line.className = speaker === 'BoloBack' ? 'assistant' : 'customer';
    const label = document.createElement('strong');
    label.textContent = speaker;
    const message = document.createElement('span');
    message.textContent = text;
    line.append(label, message);
    conversation.append(line);
    if (conversation.children.length > 30) conversation.firstElementChild.remove();
    conversation.scrollTop = conversation.scrollHeight;
  }

  function addPrompts() {
    get('prompts').innerHTML = prompts[language.value].map(prompt =>
      '<button type="button" data-example="' + escape(prompt) + '">' + escape(prompt) + '</button>').join('');
  }

  function updateCart() {
    let count = 0;
    let total = 0;
    const rows = [...state.cart].map(([id, quantity]) => {
      const item = products.get(id);
      count += quantity;
      total += item.price * quantity;
      return `<div class="cart-row"><div><strong>${escape(item.name)}</strong><p>${money(item.price * quantity)}</p></div>
        <div class="stepper"><button type="button" data-reduce="${id}" aria-label="Remove one ${escape(item.name)}" ${state.pending ? 'disabled' : ''}>${icon('minus')}</button>
        <span>${quantity}</span><button type="button" data-add="${id}" aria-label="Add one ${escape(item.name)}" ${state.pending || quantity >= 20 ? 'disabled' : ''}>${icon('plus')}</button></div></div>`;
    });
    get('cart-count').textContent = count + (count === 1 ? ' item' : ' items');
    get('total').textContent = money(state.receipt?.total ?? total);
    get('cart-contents').innerHTML = state.receipt
      ? '<div class="cart-empty receipt" role="status"><span class="tile">' + icon('check') + '</span><strong>Order confirmed</strong><p>Order #' + escape(state.receipt.id.slice(0, 8).toUpperCase()) + ' · ' + money(state.receipt.total) + '</p></div>'
      : rows.join('') || '<div class="cart-empty"><span class="tile">' + icon('bag') + '</span><strong>Your cart is empty</strong><p>Speak, type, or add from the menu.</p></div>';
    confirm.disabled = state.pending || !state.cart.size;
    confirm.innerHTML = state.pending ? 'Confirming…' : 'Confirm order ' + icon('arrow');
    command.disabled = state.pending;
    get('send').disabled = state.pending;
    speech.setBusy(state.pending);
    for (const button of main.querySelectorAll('.menu [data-add]')) {
      button.disabled = state.pending || (state.cart.get(button.dataset.add) ?? 0) >= 20;
    }
  }

  function changeCart(next, channel) {
    state.cart = next;
    state.channel = channel === 'voice' || state.channel === 'voice' ? 'voice' : channel === 'text' || state.channel === 'text' ? 'text' : 'manual';
    state.requestId = crypto.randomUUID();
    state.receipt = null;
    if (!next.size) state.channel = 'manual';
    updateCart();
  }

  async function placeOrder() {
    if (state.pending) return;
    if (!state.cart.size) {
      say('BoloBack', 'Add an item before confirming.');
      return;
    }
    speech.cancel();
    state.pending = true;
    updateCart();
    try {
      const order = await request(api + '/orders', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          channel: state.channel,
          requestId: state.requestId,
          items: [...state.cart].map(([id, quantity]) => ({ id, quantity })),
        }),
      });
      state.cart = new Map();
      state.channel = 'manual';
      state.receipt = order;
      state.requestId = crypto.randomUUID();
      say('BoloBack', 'Order confirmed. Your total was ' + money(order.total) + '.');
      if (embedded && window.parent !== window && hostOrigin) {
        window.parent.postMessage({ type: 'boloback:order-confirmed', order }, hostOrigin);
      }
    } catch (error) {
      say('BoloBack', 'We couldn’t confirm your order. ' + error.message + ' You can try again.');
    } finally {
      state.pending = false;
      updateCart();
    }
  }

  function handleCommand(value, channel) {
    if (!value.trim() || state.pending) return;
    say(channel === 'voice' ? 'You · voice' : 'You', value);
    const result = parseCommand(value, catalog.items);
    if (result.type === 'confirm') return void placeOrder();
    if (result.type === 'clear') {
      changeCart(new Map(), channel);
      return say('BoloBack', 'I cleared your cart. What would you like instead?');
    }
    if (result.type === 'unknown') {
      return say('BoloBack', 'I couldn’t match that to the menu. Try “two iced lattes”, “make that three iced lattes”, or “remove croissant”.');
    }
    const next = applyChanges(state.cart, result.changes);
    if (!next) return say('BoloBack', 'Each item is limited to 20 per order. Try a smaller quantity.');
    const summary = [...next].map(([id, quantity]) => quantity + ' × ' + products.get(id).name).join(', ');
    changeCart(next, channel);
    say('BoloBack', summary ? 'Your cart has ' + summary + '. Confirm when it looks right.' : 'Your cart is empty.');
  }

  language.addEventListener('change', addPrompts);
  get('command-form').addEventListener('submit', event => {
    event.preventDefault();
    handleCommand(command.value, 'text');
    command.value = '';
  });
  confirm.addEventListener('click', () => void placeOrder());
  main.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || state.pending) return;
    if (button.dataset.example) {
      command.value = button.dataset.example;
      command.focus();
    }
    const id = button.dataset.add || button.dataset.reduce;
    if (!id) return;
    const next = applyChanges(state.cart, [{ id, operation: button.dataset.add ? 'add' : 'remove', quantity: 1 }]);
    if (next) changeCart(next, 'manual');
    const replacement = main.querySelector('[data-reduce="' + id + '"]') || main.querySelector('[data-add="' + id + '"]');
    if (button.dataset.reduce || button.closest('.stepper')) replacement?.focus();
  });
  const hostParam = new URLSearchParams(location.search).get('parentOrigin');
  let hostOrigin;
  try {
    const host = new URL(hostParam);
    if (['http:', 'https:'].includes(host.protocol) && host.origin === hostParam) hostOrigin = host.origin;
  } catch {}
  addPrompts();
  updateCart();
}

async function renderDashboard() {
  main.innerHTML = heading('MERCHANT DASHBOARD', 'The Orange <em>Room.</em>', 'Track confirmed demo orders and see how customers built their carts.') + `
    <p id="dashboard-status" role="status"></p>
    <section id="metrics" class="metrics" aria-label="Order metrics"></section>
    <section class="panel dashboard-orders" aria-labelledby="orders-title">
      <div class="section-head"><div><h2 id="orders-title">Recent orders</h2><p>Latest 50 confirmations</p></div><button class="secondary" id="refresh" type="button">Refresh</button></div>
      <div id="orders"></div>
    </section>`;
  renderFeedbackRecords(main, request, api);
  const status = document.getElementById('dashboard-status');
  const refresh = document.getElementById('refresh');
  const date = new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' });
  async function refreshOrders() {
    refresh.disabled = true;
    status.textContent = 'Loading orders…';
    try {
      const data = await request(api + '/dashboard');
      const figures = [
        ['Confirmed orders', data.count],
        ['Order value', money(data.total)],
        ['Voice-assisted orders', data.voice],
      ];
      document.getElementById('metrics').innerHTML = figures.map(([label, value]) => `
        <div class="panel metric"><p>${label}</p><strong>${value}</strong></div>`).join('');
      document.getElementById('orders').innerHTML = data.orders.length ? `
        <div class="table-scroll"><table><thead><tr><th>Order</th><th>Confirmed (IST)</th><th>Items</th><th>Cart input</th><th>Total</th></tr></thead>
        <tbody>${data.orders.map(order => `<tr><td>#${escape(order.id.slice(0, 8).toUpperCase())}</td>
          <td>${escape(date.format(new Date(order.createdAt)))}</td>
          <td>${order.items.map(item => escape(item.quantity + ' × ' + item.name)).join(', ')}</td>
          <td><span class="channel">${escape(order.channel)}</span></td><td>${money(order.total)}</td></tr>`).join('')}</tbody></table></div>`
        : '<div class="cart-empty"><span class="tile">' + icon('bag') + '</span><strong>No confirmed orders yet</strong><p>Confirm a checkout to see it here.</p><a href="/checkout">Open voice checkout</a></div>';
      status.textContent = '';
    } catch (error) {
      status.textContent = 'Couldn’t load orders. ' + error.message;
    } finally {
      refresh.disabled = false;
    }
  }
  refresh.addEventListener('click', refreshOrders);
  await refreshOrders();
}

function renderPlayground() {
  const widget = new URL('/widget', location.origin);
  widget.searchParams.set('parentOrigin', location.origin);
  main.innerHTML = heading('DEVELOPER PLAYGROUND', 'Embed <em>BoloBack.</em>', 'Try the checkout in an iframe and inspect the event your storefront receives after confirmation.') + `
    <div class="playground-grid">
      <section class="panel integration" aria-labelledby="embed-title">
        <div class="panel-title"><span class="tile">${icon('code')}</span><div><h2 id="embed-title">Embed code</h2><p>Delegate microphone access to the widget.</p></div></div>
        <pre><code id="snippet"></code></pre>
        <button class="secondary" id="copy" type="button">Copy embed code</button>
        <p id="copy-status" role="status"></p>
      </section>
      <section class="panel integration" aria-labelledby="events-title">
        <h2 id="events-title">Live integration event</h2><p>Confirm an order in the preview.</p>
        <pre id="event-output" aria-live="polite">Waiting for an order…</pre>
      </section>
    </div>
    <section class="panel widget-preview" aria-labelledby="preview-title">
      <div class="section-head"><h2 id="preview-title">Widget preview</h2></div>
      <iframe title="BoloBack checkout preview" allow="microphone" id="preview"></iframe>
    </section>`;
  const snippet = '<iframe\n  title="BoloBack checkout"\n  src="' + widget.href + '"\n  allow="microphone"\n  width="100%"\n  height="860"\n></iframe>';
  document.getElementById('snippet').textContent = snippet;
  const frame = document.getElementById('preview');
  window.addEventListener('message', event => {
    if (event.origin !== widget.origin || event.source !== frame.contentWindow || event.data?.type !== 'boloback:order-confirmed') return;
    document.getElementById('event-output').textContent = JSON.stringify(event.data, null, 2);
  });
  frame.src = widget.href;
  document.getElementById('copy').addEventListener('click', async () => {
    const status = document.getElementById('copy-status');
    try {
      await navigator.clipboard.writeText(snippet);
      status.textContent = 'Embed code copied.';
    } catch {
      status.textContent = 'Clipboard unavailable. Select and copy the code above.';
    }
  });
}

try {
  if (route === '/') renderFeedback(main, { heading, icon, waveform, request, api });
  else if (route === '/dashboard') await renderDashboard();
  else if (route === '/playground') renderPlayground();
  else renderCheckout(await request(api + '/catalog'), route === '/widget');
} catch (error) {
  main.textContent = 'BoloBack couldn’t load. ' + error.message;
}
