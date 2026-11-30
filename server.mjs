import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const merchant = {
  id: 'orange-room',
  name: 'The Orange Room',
  currency: 'INR',
  items: [
    { id: 'latte', name: 'Iced Latte', detail: 'Espresso, chilled milk, ice', icon: 'coffee', price: 18000, aliases: ['iced lattes', 'iced latte', 'lattes', 'latte', 'लाटे', 'लैटे', 'आइस्ड लाटे', 'आइस्ड लैटे'] },
    { id: 'croissant', name: 'Butter Croissant', detail: 'Flaky, golden and buttery', icon: 'croissant', price: 12000, aliases: ['butter croissants', 'butter croissant', 'croissants', 'croissant', 'क्रोइसां', 'क्रोइसेंट', 'क्रोइसॉन', 'क्रोइसाँ'] },
    { id: 'chai', name: 'Masala Chai', detail: 'Black tea, milk and spices', icon: 'tea', price: 9000, aliases: ['masala chai', 'chais', 'chai', 'चाय', 'मसाला चाय'] },
    { id: 'sandwich', name: 'Grilled Sandwich', detail: 'Vegetables, cheese and chutney', icon: 'sandwich', price: 16000, aliases: ['grilled sandwiches', 'grilled sandwich', 'sandwiches', 'sandwich', 'सैंडविच', 'ग्रिल्ड सैंडविच'] },
  ],
};
const products = new Map(merchant.items.map(item => [item.id, item]));
const assets = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/checkout', ['index.html', 'text/html; charset=utf-8']],
  ['/speech.js', ['speech.js', 'text/javascript; charset=utf-8']],
  ['/feedback.js', ['feedback.js', 'text/javascript; charset=utf-8']],
  ['/widget', ['index.html', 'text/html; charset=utf-8']],
  ['/playground', ['index.html', 'text/html; charset=utf-8']],
  ['/dashboard', ['index.html', 'text/html; charset=utf-8']],
  ['/style.css', ['style.css', 'text/css; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/checkout.js', ['checkout.js', 'text/javascript; charset=utf-8']],
]);

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function readJSON(request) {
  if (request.headers['content-type']?.split(';')[0] !== 'application/json') {
    throw new HttpError(415, 'Send an application/json request.');
  }
  const chunks = [];
  let size = 0;
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length;
    if (size > 8192) {
      request.resume();
      throw new HttpError(413, 'Request exceeds 8 KB.');
    }
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new HttpError(400, 'Invalid JSON.');
  }
}

function validateOrder(body) {
  if (!['voice', 'text', 'manual'].includes(body?.channel) || !Array.isArray(body?.items) ||
      body.items.length < 1 || body.items.length > products.size ||
      typeof body.requestId !== 'string' || !/^[a-zA-Z0-9_-]{16,80}$/.test(body.requestId)) {
    throw new HttpError(400, 'Provide a cart, channel and valid request ID.');
  }
  const seen = new Set();
  const items = body.items.map(item => {
    const product = products.get(item?.id);
    if (!product || seen.has(item.id) || !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 20) {
      throw new HttpError(400, 'Each catalog item must appear once with a quantity between 1 and 20.');
    }
    seen.add(item.id);
    return { id: item.id, name: product.name, quantity: item.quantity, unitPrice: product.price };
  }).sort((a, b) => a.id.localeCompare(b.id));
  return { items, channel: body.channel, requestId: body.requestId };
}

export function createApp(databasePath) {
  if (databasePath !== ':memory:') mkdirSync(dirname(databasePath), { recursive: true });
  const db = new DatabaseSync(databasePath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      request_id TEXT UNIQUE NOT NULL,
      created_at TEXT NOT NULL,
      channel TEXT NOT NULL CHECK (channel IN ('voice', 'text', 'manual')),
      total INTEGER NOT NULL CHECK (total > 0),
      items TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS feedback (
      id TEXT PRIMARY KEY,
      request_id TEXT UNIQUE NOT NULL,
      created_at TEXT NOT NULL,
      summary TEXT NOT NULL,
      detail TEXT NOT NULL,
      channel TEXT NOT NULL CHECK (channel IN ('voice', 'text'))
    ) STRICT;
  `);
  const insert = db.prepare('INSERT INTO orders VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(request_id) DO NOTHING');
  const byRequest = db.prepare('SELECT id, created_at AS createdAt, channel, total, items FROM orders WHERE request_id = ?');
  const recent = db.prepare('SELECT id, created_at AS createdAt, channel, total, items FROM orders ORDER BY created_at DESC, rowid DESC LIMIT 50');
  const stats = db.prepare(`
    SELECT COUNT(*) AS count, COALESCE(SUM(total), 0) AS total,
           COUNT(CASE WHEN channel = 'voice' THEN 1 END) AS voice
    FROM orders
  `);
  const decode = row => ({ ...row, items: JSON.parse(row.items) });
  const feedbackColumns = 'id, created_at AS createdAt, summary, detail, channel';
  const feedbackInsert = db.prepare('INSERT INTO feedback VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(request_id) DO NOTHING');
  const feedbackByRequest = db.prepare('SELECT ' + feedbackColumns + ' FROM feedback WHERE request_id = ?');
  const feedbackRecent = db.prepare('SELECT ' + feedbackColumns + ' FROM feedback ORDER BY created_at DESC, rowid DESC LIMIT 50');

  const server = createServer(async (request, response) => {
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'no-referrer');
    response.setHeader('Permissions-Policy', 'camera=(), geolocation=(), microphone=*');
    const send = (status, body) => {
      response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      response.end(JSON.stringify(body));
    };
    try {
      const { pathname } = new URL(request.url, 'http://localhost');
      if (request.method === 'GET' && pathname === '/api/health') {
        db.prepare('SELECT 1').get();
        return send(200, { status: 'ok' });
      }
      if (request.method === 'GET' && pathname === '/api/merchants/orange-room/catalog') return send(200, merchant);
      if (pathname === '/api/merchants/orange-room/feedback') {
        if (request.method === 'GET') return send(200, { records: feedbackRecent.all() });
        if (request.method === 'POST') {
          const body = await readJSON(request);
          const summary = typeof body?.summary === 'string' ? body.summary.trim() : '';
          const detail = typeof body?.detail === 'string' ? body.detail.trim() : '';
          if (!summary || summary.length > 1000 || !detail || detail.length > 1000 ||
              !['voice', 'text'].includes(body?.channel) || body.confirmed !== true ||
              typeof body.requestId !== 'string' || !/^[a-zA-Z0-9_-]{16,80}$/.test(body.requestId)) {
            throw new HttpError(400, 'Provide confirmed feedback and follow-up details of 1–1000 characters each.');
          }
          const result = feedbackInsert.run(randomUUID(), body.requestId, new Date().toISOString(), summary, detail, body.channel);
          const record = feedbackByRequest.get(body.requestId);
          if (record.summary !== summary || record.detail !== detail || record.channel !== body.channel) {
            throw new HttpError(409, 'This request ID already belongs to different feedback.');
          }
          return send(result.changes ? 201 : 200, record);
        }
      }
      if (request.method === 'POST' && pathname === '/api/merchants/orange-room/orders') {
        const { items, channel, requestId } = validateOrder(await readJSON(request));
        const total = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
        const serialized = JSON.stringify(items);
        const result = insert.run(randomUUID(), requestId, new Date().toISOString(), channel, total, serialized);
        const order = byRequest.get(requestId);
        if (order.channel !== channel || order.items !== serialized) {
          throw new HttpError(409, 'This request ID already belongs to a different order.');
        }
        return send(result.changes ? 201 : 200, { ...decode(order), merchantId: merchant.id, currency: merchant.currency });
      }
      if (request.method === 'GET' && pathname === '/api/merchants/orange-room/dashboard') {
        response.setHeader('Content-Security-Policy', "frame-ancestors 'none'");
        return send(200, { currency: merchant.currency, ...stats.get(), orders: recent.all().map(decode) });
      }
      if (request.method === 'GET' && assets.has(pathname)) {
        const [file, type] = assets.get(pathname);
        const frameAncestors = pathname === '/widget' ? '' : "; frame-ancestors 'none'";
        response.setHeader('Content-Security-Policy', "default-src 'self'; frame-src 'self'; base-uri 'none'; form-action 'self'; object-src 'none'" + frameAncestors);
        response.writeHead(200, { 'Content-Type': type });
        return response.end(readFileSync(new URL('./public/' + file, import.meta.url)));
      }
      return send(404, { error: 'Page or API route not found.' });
    } catch (error) {
      if (!(error instanceof HttpError)) console.error(error);
      if (!response.headersSent) send(error.status || 500, { error: error.status ? error.message : 'The service could not complete the request.' });
      else response.end();
    }
  });
  server.on('close', () => db.close());
  return server;
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  const server = createApp(process.env.DB_PATH || './data/boloback.sqlite');
  const port = Number(process.env.PORT || 8080);
  server.listen(port, '0.0.0.0', () => console.log('BoloBack ready on port ' + port));
  for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => server.close());
}
