import { strict as assert } from 'node:assert';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { createApp } from '../server.mjs';
import { parseCommand, applyChanges } from '../public/checkout.js';

const path = '/api/merchants/orange-room';
async function start(db) {
  const server = createApp(db).listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  return {
    request: (route, options) => fetch(base + route, options),
    close: () => new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve())),
  };
}

test('English and Hindi commands, corrections and strict confirmation', async () => {
  const app = await start(':memory:');
  try {
    const { items } = await (await app.request(path + '/catalog')).json();
    const result = parseCommand('Two iced lattes and a croissant.', items);
    const cart = applyChanges(new Map(), result.changes);
    assert.deepEqual([...cart], [['latte', 2], ['croissant', 1]]);
    const corrected = applyChanges(cart, parseCommand('Make that three iced lattes and remove the croissant', items).changes);
    assert.deepEqual([...corrected], [['latte', 3]]);
    const hindi = applyChanges(corrected, parseCommand('दो मसाला चाय और १ सैंडविच', items).changes);
    assert.deepEqual([...hindi], [['latte', 3], ['chai', 2], ['sandwich', 1]]);
    assert.equal(applyChanges(hindi, parseCommand('एक मसाला चाय हटाओ', items).changes).get('chai'), 1);
    assert.equal(parseCommand('Do not confirm', items).type, 'unknown');
    assert.equal(parseCommand('हाँ।', items).type, 'confirm');
    assert.equal(parseCommand('clear the cart', items).type, 'clear');
    assert.equal(parseCommand('two lattes and a bagel', items).type, 'unknown');
    assert.equal(parseCommand('zero lattes', items).type, 'unknown');
    assert.equal(applyChanges(cart, parseCommand('20 lattes', items).changes), null);
    assert.equal(cart.get('latte'), 2);
  } finally { await app.close(); }
});

test('API validates, reprices, deduplicates and preserves an order after restart', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'boloback-'));
  const database = join(directory, 'orders.sqlite');
  let app = await start(database);
  try {
    const post = body => app.request(path + '/orders', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    const payload = { requestId: 'test-unique-order-id', channel: 'text', items: [{ id: 'latte', quantity: 2, unitPrice: 1 }] };
    assert.equal((await app.request('/api/health')).status, 200);
    const original = await (await app.request(path + '/dashboard')).json();
    assert.deepEqual(original, { currency: 'INR', count: 0, total: 0, voice: 0, orders: [] });
    assert.equal((await post({ ...payload, items: [{ id: 'invalid', quantity: 1 }] })).status, 400);
    assert.equal((await post({ ...payload, items: [{ id: 'latte', quantity: 21 }] })).status, 400);
    assert.equal((await post({ ...payload, items: [...payload.items, ...payload.items] })).status, 400);
    assert.equal((await post({ ...payload, items: [] })).status, 400);
    const responses = await Promise.all([post(payload), post(payload)]);
    assert.deepEqual(responses.map(response => response.status).sort(), [200, 201]);
    const [order, duplicate] = await Promise.all(responses.map(response => response.json()));
    assert.equal(order.id, duplicate.id);
    assert.equal(order.total, 36000);
    assert.equal(order.items[0].unitPrice, 18000);
    assert.equal((await post({ ...payload, channel: 'manual' })).status, 409);
    await app.close();
    app = await start(database);
    const dashboard = await (await app.request(path + '/dashboard')).json();
    assert.equal(dashboard.count, 1);
    assert.equal(dashboard.total, 36000);
    assert.equal(dashboard.orders[0].id, order.id);
    assert.equal(dashboard.voice, 0);
  } finally {
    await app.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('shop, dashboard, developer playground and widget are accessible', async () => {
  const app = await start(':memory:');
  try {
    const results = await Promise.all(['/', '/dashboard', '/playground', '/widget', '/checkout', '/orders', '/checkout-widget'].map(route => app.request(route)));
    for (const result of results) {
      assert.equal(result.status, 200);
      assert.match(await result.text(), /Voice feedback/i);
    }
    assert.match(results[0].headers.get('content-security-policy'), /frame-ancestors 'none'/);
    assert.doesNotMatch(results[3].headers.get('content-security-policy'), /frame-ancestors/);
    assert.match(results[3].headers.get('permissions-policy'), /microphone=\*/);
    assert.equal((await app.request('/does-not-exist')).status, 404);
  } finally { await app.close(); }
});

test('feedback requires confirmation and persists the corrected text after restart', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'boloback-feedback-'));
  const database = join(directory, 'feedback.sqlite');
  let app = await start(database);
  try {
    const { followUp } = await import('../public/feedback.js');
    assert.match(followUp('My order was slow'), /how long/);
    assert.match(followUp('The chai was good'), /food or drink/);
    const endpoint = path + '/feedback';
    const payload = { requestId: 'feedback-test-request-id', summary: 'The service was courteous', detail: 'They replaced my drink', channel: 'text', confirmed: true };
    const send = fields => app.request(endpoint, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(fields),
    });
    assert.equal((await send({ ...payload, confirmed: false })).status, 400);
    assert.equal((await send({ ...payload, detail: ' ' })).status, 400);
    assert.deepEqual(await (await app.request(endpoint)).json(), { records: [] });
    const response = await send(payload);
    assert.equal(response.status, 201);
    const record = await response.json();
    assert.equal((await send(payload)).status, 200);
    assert.equal((await send({ ...payload, detail: 'Different detail' })).status, 409);
    await app.close();
    app = await start(database);
    const { records } = await (await app.request(endpoint)).json();
    assert.deepEqual(records, [record]);
    assert.equal(record.summary, payload.summary);
    assert.equal(record.detail, payload.detail);
  } finally {
    await app.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('Phase 01 rows migrate and Phase 02 merchant submissions are isolated and idempotent', async () => {
  const directory = mkdtempSync(join(tmpdir(), 'boloback-migrate-'));
  const database = join(directory, 'legacy.sqlite');
  const legacy = new DatabaseSync(database);
  legacy.exec(`
    CREATE TABLE feedback (
      id TEXT PRIMARY KEY, request_id TEXT UNIQUE NOT NULL, created_at TEXT NOT NULL,
      summary TEXT NOT NULL, detail TEXT NOT NULL, channel TEXT NOT NULL CHECK (channel IN ('voice', 'text'))
    ) STRICT;
    INSERT INTO feedback VALUES ('old-id', 'original-request-id', '2026-11-30T10:00:00.000Z', 'The chai was good.', '', 'text');
  `);
  legacy.close();
  let app = await start(database);
  const retail = '/api/merchants/jaipur-cart/feedback';
  const payload = {
    requestId: 'a-unique-test-request-id', originalTranscript: 'The product was good, but the delivery was late.',
    summary: 'The product was good, but the delivery was late.', detail: '', language: 'hinglish',
    sessionId: 'qa-order-reference', channel: 'text', confirmationMethod: 'text', confirmed: true,
  };
  const send = (endpoint, body) => app.request(endpoint, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  try {
    assert.equal((await send(retail, { ...payload, confirmed: false })).status, 400);
    assert.equal((await send(retail, { ...payload, language: 'invalid' })).status, 400);
    assert.equal((await send(retail, { ...payload, confirmationMethod: null })).status, 400);
    const responses = await Promise.all([send(retail, payload), send(retail, payload)]);
    assert.deepEqual(responses.map(response => response.status).sort(), [200, 201]);
    const [record, duplicate] = await Promise.all(responses.map(response => response.json()));
    assert.deepEqual(record, duplicate);
    assert.equal(record.sentiment, 'mixed');
    assert.ok(record.categories.includes('Delivery'));
    assert.ok(record.categories.includes('Product quality'));
    assert.deepEqual(record.confirmation, { method: 'text', explicit: true });
    assert.equal((await send(path + '/feedback', payload)).status, 409);
    await app.close();
    app = await start(database);
    const { records: orange } = await (await app.request(path + '/feedback')).json();
    assert.deepEqual(orange.map(row => row.id), ['old-id']);
    const { records, analytics } = await (await app.request('/api/feedback-dashboard?merchant=jaipur-cart&category=Delivery&sentiment=mixed&q=qa-order-reference')).json();
    assert.deepEqual(records, [record]);
    assert.equal(analytics.total, 1);
    assert.equal(analytics.inputs.text, 1);
    assert.equal(analytics.languages.hinglish, 1);
    assert.equal(analytics.complaints.Delivery, 1);
    const all = await (await app.request('/api/feedback-dashboard')).json();
    assert.equal(all.analytics.total, 2);
    assert.equal(all.analytics.languages.Unrecorded, 1);
  } finally {
    await app.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test('three language profiles, exact confirmation commands and conservative feedback rules', async () => {
  const { languages, analyzeFeedback, followUp } = await import('../public/feedback-core.js');
  const { feedbackCommand } = await import('../public/feedback.js');
  const { widgetConfig } = await import('../public/feedback-gateway.js');
  assert.deepEqual(['en-IN', 'hi-IN', 'hinglish'].map(id => languages[id].locale), ['en-IN', 'hi-IN', 'hi-IN']);
  assert.match(followUp('I waited', 'en-IN'), /how long/);
  assert.match(followUp('मुझे देर हुई', 'hi-IN'), /इंतज़ार/);
  assert.match(followUp('Delivery late thi', 'hinglish'), /wait/);
  assert.equal(followUp('I waited 12 minutes.'), null);
  assert.equal(feedbackCommand('Yes, the product was good.'), undefined);
  assert.equal(feedbackCommand('Confirm'), undefined);
  assert.equal(feedbackCommand('Confirm feedback!'), 'confirm');
  assert.equal(feedbackCommand('फीडबैक भेजें।'), 'confirm');
  assert.equal(feedbackCommand('Cancel feedback'), 'cancel');
  assert.equal(analyzeFeedback('It was not good.').sentiment, 'unknown');
  const hindi = analyzeFeedback('पैकेजिंग खराब थी। चाय अच्छी थी।');
  assert.equal(hindi.sentiment, 'mixed');
  assert.ok(hindi.categories.includes('Packaging'));
  assert.deepEqual(hindi.issues, ['पैकेजिंग खराब थी।']);
  const config = widgetConfig(new URLSearchParams('merchant=jaipur-cart&name=Merchant&accent=%23ABCDEF&session=demo&parentOrigin=https%3A%2F%2Fexample.org'));
  assert.equal(config.language, 'hinglish');
  assert.equal(config.sessionId, 'demo');
  assert.equal(config.name, 'Merchant');
  assert.equal(config.accent, '#ABCDEF');
  assert.equal(config.parentOrigin, 'https://example.org');
});

test('speech controller requests the selected locale and delivers a final turn once', async t => {
  const { bindMicrophone } = await import('../public/speech.js');
  const { languages } = await import('../public/feedback-core.js');
  const instances = [];
  class RecognitionHarness {
    constructor() { instances.push(this); }
    start() { this.onaudiostart(); }
    stop() { this.onend(); }
    abort() { this.onend(); }
  }
  const windowHarness = Object.assign(new EventTarget(), { isSecureContext: true, webkitSpeechRecognition: RecognitionHarness });
  t.mock.method(globalThis, 'setTimeout', () => 1);
  t.mock.method(globalThis, 'clearTimeout', () => {});
  const savedWindow = globalThis.window;
  const savedDocument = globalThis.document;
  globalThis.window = windowHarness;
  globalThis.document = new EventTarget();
  try {
    const mic = Object.assign(new EventTarget(), { setAttribute() {} });
    const status = { dataset: {}, textContent: '' };
    let selected = 'en-IN';
    const turns = [];
    bindMicrophone(mic, status, () => languages[selected].locale, text => turns.push(text));
    for (const key of ['en-IN', 'hi-IN', 'hinglish']) {
      selected = key;
      mic.dispatchEvent(new Event('click'));
      const recognition = instances.at(-1);
      assert.equal(recognition.lang, languages[key].locale);
      const interim = Object.assign([{ transcript: 'Fixture' }], { isFinal: false });
      recognition.onresult({ results: [interim] });
      assert.match(status.textContent, /Fixture/);
      const final = Object.assign([{ transcript: 'Fixture final' }], { isFinal: true });
      recognition.onresult({ results: [final] });
      recognition.onresult({ results: [final] });
      recognition.onend();
    }
    assert.deepEqual(turns, Array(3).fill('Fixture final'));
    mic.dispatchEvent(new Event('click'));
    instances.at(-1).onerror({ error: 'not-allowed' });
    assert.match(status.textContent, /permission was denied/);
    assert.equal(mic.disabled, false);
    mic.dispatchEvent(new Event('click'));
    windowHarness.dispatchEvent(new Event('pagehide'));
    assert.equal(status.dataset.state, 'idle');
  } finally {
    globalThis.window = savedWindow;
    globalThis.document = savedDocument;
  }
});

test('audio input diagnostic releases real stream tracks supplied by the harness and handles refusal', async () => {
  const { checkMicrophone } = await import('../public/speech.js');
  let stopped = 0;
  const track = { readyState: 'live', stop: () => stopped++ };
  const media = { getUserMedia: async options => {
    assert.deepEqual(options, { audio: true });
    return { getAudioTracks: () => [track], getTracks: () => [track] };
  } };
  assert.match(await checkMicrophone(media), /opened an audio input and released it/);
  assert.equal(stopped, 1);
  assert.match(await checkMicrophone({ getUserMedia: () => Promise.reject({ name: 'NotAllowedError' }) }), /access was blocked/);
  let release;
  assert.match(await checkMicrophone({ getUserMedia: () => new Promise(resolve => { release = resolve; }) }, 5), /No microphone permission/);
  release({ getAudioTracks: () => [track], getTracks: () => [track] });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(stopped, 2);
});

test('context links, metadata validation, filtered inbox and isolated synthetic lifecycle', async () => {
  const { widgetConfig } = await import('../public/feedback-gateway.js');
  const config = widgetConfig(new URLSearchParams('merchantId=jaipur-cart&sessionRef=test&touchpoint=post-delivery&orderRef=QA-42&productRefs=a,b'));
  assert.match(config.invitation,/arrive/);
  assert.deepEqual(config.context.productRefs,['a','b']);
  assert.throws(() => widgetConfig(new URLSearchParams('metadata={"email":"private"}')));
  const app = await start(':memory:');
  const post = (url, body) => app.request(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
  try {
    const body = { summary:'Late delivery',originalTranscript:'Late delivery',detail:'',language:'en-IN',channel:'text',confirmationMethod:'text',confirmed:true,requestId:'context-test-12345678',context:config.context };
    const url = '/api/merchants/jaipur-cart/feedback';
    assert.equal((await post(url,{...body,context:{orderRef:[]}})).status,400);
    assert.equal((await post(url,body)).status,201);
    assert.equal((await post(url,{...body,context:{touchpoint:'general'}})).status,409);
    const inbox = async query => (await (await app.request('/api/feedback-dashboard?'+query)).json()).records;
    assert.equal((await inbox('touchpoint=general')).length,0);
    assert.equal((await inbox('touchpoint=post-delivery&language=en-IN&attention=on'))[0].context.orderRef,'QA-42');
    await post('/api/demo-feedback',{confirmed:true});
    assert.equal((await post('/api/demo-feedback/status',{status:'Resolved'})).status,200);
    const rows = await inbox('');
    assert.equal(rows.find(row=>row.synthetic).resolutionStatus,'Resolved');
    assert.equal(rows.find(row=>!row.synthetic).resolutionStatus,'New');
  } finally { await app.close(); }
});
