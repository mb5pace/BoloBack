import { strict as assert } from 'node:assert';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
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
    const results = await Promise.all(['/', '/dashboard', '/playground', '/widget'].map(route => app.request(route)));
    for (const result of results) {
      assert.equal(result.status, 200);
      assert.match(await result.text(), /Voice checkout/);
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
