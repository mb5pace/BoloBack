import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { analyzeFeedback, languages, merchants, transactionContext } from './public/feedback-core.js';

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
  ...[['qr.js','text/javascript'],['og-image.png','image/png'],['og-image.svg','image/svg+xml'],['apple-touch-icon.png','image/png'],['favicon.svg','image/svg+xml']].map(([file,type]) => ['/'+file,[file,type]]),
  ['/speech.js', ['speech.js', 'text/javascript; charset=utf-8']],
  ['/feedback.js', ['feedback.js', 'text/javascript; charset=utf-8']],
  ['/feedback-core.js', ['feedback-core.js', 'text/javascript; charset=utf-8']],
  ['/feedback-gateway.js', ['feedback-gateway.js', 'text/javascript; charset=utf-8']],
  ['/orders', ['index.html', 'text/html; charset=utf-8']],
  ['/checkout-widget', ['index.html', 'text/html; charset=utf-8']],
  ['/widget', ['index.html', 'text/html; charset=utf-8']],
  ['/playground', ['index.html', 'text/html; charset=utf-8']],
  ['/dashboard', ['index.html', 'text/html; charset=utf-8']],
  ['/style.css', ['style.css', 'text/css; charset=utf-8']],
  ['/fonts/space-grotesk.ttf', ['fonts/space-grotesk.ttf', 'font/ttf']],
  ['/fonts/inter.ttf', ['fonts/inter.ttf', 'font/ttf']],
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
    if (size > 16384) {
      request.resume();
      throw new HttpError(413, 'Request exceeds 16 KB.');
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

export function createApp(databasePath, cloudDatabase) {
  if (!cloudDatabase && databasePath !== ':memory:') mkdirSync(dirname(databasePath), { recursive: true });
  const db = cloudDatabase || new DatabaseSync(databasePath);
  const schema = `
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      request_id TEXT UNIQUE NOT NULL,
      created_at TEXT NOT NULL,
      channel TEXT NOT NULL CHECK (channel IN ('voice', 'text', 'manual')),
      total INTEGER NOT NULL CHECK (total > 0),
      items TEXT NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS demo_feedback (
      id TEXT PRIMARY KEY, created_at TEXT NOT NULL, summary TEXT NOT NULL, detail TEXT NOT NULL,
      channel TEXT NOT NULL, merchant_id TEXT NOT NULL, metadata TEXT
    );
    CREATE TABLE IF NOT EXISTS feedback (
      id TEXT PRIMARY KEY,
      request_id TEXT UNIQUE NOT NULL,
      created_at TEXT NOT NULL,
      summary TEXT NOT NULL,
      detail TEXT NOT NULL,
      channel TEXT NOT NULL CHECK (channel IN ('voice', 'text')),
      merchant_id TEXT NOT NULL DEFAULT 'orange-room',
      metadata TEXT
    ) STRICT;
  `;
  if (!cloudDatabase) db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;' + schema);
  const insert = db.prepare('INSERT INTO orders VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(request_id) DO NOTHING');
  const byRequest = db.prepare('SELECT id, created_at AS createdAt, channel, total, items FROM orders WHERE request_id = ?');
  const recent = db.prepare('SELECT id, created_at AS createdAt, channel, total, items FROM orders ORDER BY created_at DESC, rowid DESC LIMIT 50');
  const stats = db.prepare(`
    SELECT COUNT(*) AS count, COALESCE(SUM(total), 0) AS total,
           COUNT(CASE WHEN channel = 'voice' THEN 1 END) AS voice
    FROM orders
  `);
  const decode = row => ({ ...row, items: JSON.parse(row.items) });
  if (!cloudDatabase) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const columns = db.prepare('PRAGMA table_info(feedback)').all().map(column => column.name);
      if (!columns.includes('merchant_id')) db.exec("ALTER TABLE feedback ADD COLUMN merchant_id TEXT NOT NULL DEFAULT 'orange-room'");
      if (!columns.includes('metadata')) db.exec('ALTER TABLE feedback ADD COLUMN metadata TEXT');
      db.exec('CREATE INDEX IF NOT EXISTS feedback_merchant_date ON feedback(merchant_id, created_at DESC)');
      db.exec('COMMIT');
    } catch (error) {
      db.exec('ROLLBACK');
      db.close();
      throw error;
    }
  }
  const initialize = cloudDatabase && (() => cloudDatabase.initialize(schema));
  const feedbackColumns = 'id, created_at AS createdAt, summary, detail, channel, merchant_id AS merchantId, metadata';
  const feedbackInsert = db.prepare(`
    INSERT INTO feedback (id, request_id, created_at, summary, detail, channel, merchant_id, metadata)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(request_id) DO NOTHING
  `);
  const feedbackByRequest = db.prepare('SELECT ' + feedbackColumns + ' FROM feedback WHERE request_id = ?');
  const demoRows = db.prepare("SELECT id, created_at AS createdAt, summary, detail, channel, merchant_id AS merchantId, metadata FROM demo_feedback ORDER BY created_at DESC");
  const feedbackRecent = db.prepare('SELECT ' + feedbackColumns + ' FROM feedback WHERE merchant_id = ? ORDER BY created_at DESC, rowid DESC LIMIT 50');
  const dashboardOrder = ' ORDER BY created_at DESC, rowid DESC' + (cloudDatabase ? ' LIMIT 500' : '');
  const feedbackAll = db.prepare('SELECT ' + feedbackColumns + ' FROM feedback' + dashboardOrder);
  const feedbackForMerchant = db.prepare('SELECT ' + feedbackColumns + ' FROM feedback WHERE merchant_id = ?' + dashboardOrder);
  const feedbackRecord = ({ merchantId, metadata, ...row }, structured = false) => {
    if (metadata) return { ...row, merchantId, ...JSON.parse(metadata) };
    if (!structured) return row;
    return { ...row, merchantId, originalTranscript: row.summary, processingMode: 'local-rules', ...analyzeFeedback(row.summary, row.detail) };
  };

  const server = createServer(async (request, response) => {
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Referrer-Policy', 'no-referrer');
    response.setHeader('Permissions-Policy', 'camera=(), geolocation=(), microphone=*');
    const send = (status, body) => {
      response.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      response.end(JSON.stringify(body));
    };
    try {
      const { pathname, searchParams } = new URL(request.url, 'http://localhost');
      if (cloudDatabase && pathname.startsWith('/api/')) {
        await initialize();
        if (request.method === 'POST') {
          if (request.headers.origin && request.headers.origin !== 'https://' + request.headers.host) {
            throw new HttpError(403, 'Submit from the BoloBack widget or site.');
          }
          if (!await cloudDatabase.allowSubmission()) {
            throw new HttpError(429, 'The shared demo has reached its submission limit. Try again in a minute.');
          }
        }
      }
      if (request.method === 'GET' && pathname === '/api/health') {
        await db.prepare('SELECT 1').get();
        return send(200, { status: 'ok' });
      }
      if (request.method === 'GET' && pathname === '/api/merchants/orange-room/catalog') return send(200, merchant);
      if (request.method === 'GET' && pathname === '/api/feedback-dashboard') {
        const merchantFilter = searchParams.get('merchant') || '';
        const category = searchParams.get('category') || '';
        const sentiment = searchParams.get('sentiment') || '';
        const query = (searchParams.get('q') || '').trim().toLowerCase().slice(0, 200);
        const analytics = { total: 0, sentiments: {}, inputs: {}, languages: {}, categories: {}, complaints: {} };
        const records = [];
        const increment = (group, key) => { group[key] = (group[key] || 0) + 1; };
        const rows = cloudDatabase ? await demoRows.all() : merchantFilter ? await feedbackForMerchant.all(merchantFilter) : await feedbackAll.all();
        if (!cloudDatabase) rows.push(...await demoRows.all());
        for (const row of rows) {
          const record = feedbackRecord(row, true);
          if (merchantFilter && row.merchantId !== merchantFilter) continue;
          if (searchParams.get('touchpoint') && (record.context?.touchpoint || 'general') !== searchParams.get('touchpoint')) continue;
          if (searchParams.get('language') && record.language !== searchParams.get('language')) continue;
          if (searchParams.get('date') && record.createdAt.slice(0,10) !== searchParams.get('date')) continue;
          if (searchParams.get('attention') && !record.issues.length) continue;
          if ((category && !record.categories.includes(category)) || (sentiment && record.sentiment !== sentiment)) continue;
          if (query && ![record.summary, record.detail, record.originalTranscript, record.sessionId, record.id]
            .some(value => value?.toLowerCase().includes(query))) continue;
          analytics.total++;
          increment(analytics.sentiments, record.sentiment);
          increment(analytics.inputs, record.channel);
          increment(analytics.languages, record.language || 'Unrecorded');
          for (const key of record.categories) increment(analytics.categories, key);
          const complaintCategories = new Set(record.issues.flatMap(issue => analyzeFeedback(issue).categories));
          for (const key of complaintCategories) increment(analytics.complaints, key);
          if (records.length < 50) records.push(record);
        }
        return send(200, { records, analytics });
      }
      if (pathname === '/api/demo-feedback' && request.method === 'POST') {
        const body = await readJSON(request);
        if (body?.confirmed !== true) throw new HttpError(400, 'Confirm the sample before adding it.');
        const summary = 'The delivery was late.';
        const metadata = JSON.stringify({ ...analyzeFeedback(summary), originalTranscript: summary, language: 'en-IN', processingMode: 'local-rules', context: {touchpoint:'post-delivery'}, resolutionStatus:'New', synthetic:true });
        await db.prepare('INSERT INTO demo_feedback VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING').run('synthetic-delivery',new Date().toISOString(),summary,'','text','jaipur-cart',metadata);
        return send(200, { id:'synthetic-delivery' });
      }
      if (pathname === '/api/demo-feedback/status' && request.method === 'POST') {
        const body = await readJSON(request);
        if (!['New','Seen','In progress','Resolved'].includes(body?.status)) throw new HttpError(400, 'Invalid status.');
        const result = await db.prepare("UPDATE demo_feedback SET metadata=json_set(metadata,'$.resolutionStatus',?) WHERE id='synthetic-delivery'").run(body.status);
        return send(result.changes ? 200 : 404, {status:body.status});
      }
      const feedbackRoute = /^\/api\/merchants\/([a-z0-9-]+)\/feedback$/.exec(pathname);
      if (feedbackRoute && Object.hasOwn(merchants, feedbackRoute[1])) {
        const merchantId = feedbackRoute[1];
        if (cloudDatabase && request.method === 'GET') throw new HttpError(403, 'Merchant access required.');
        if (request.method === 'GET') return send(200, { records: (await feedbackRecent.all(merchantId)).map(row => feedbackRecord(row)) });
        if (request.method === 'POST') {
          const body = await readJSON(request);
          const summary = typeof body?.summary === 'string' ? body.summary.trim() : '';
          const detail = typeof body?.detail === 'string' ? body.detail.trim() : '';
          const structured = body?.originalTranscript !== undefined;
          const originalTranscript = typeof body?.originalTranscript === 'string' ? body.originalTranscript.trim() : '';
          const sessionId = typeof body?.sessionId === 'string' ? body.sessionId.trim() : '';
          if (!summary || summary.length > 1000 || typeof body?.detail !== 'string' || (!structured && !detail) || detail.length > 1000 ||
              !['voice', 'text'].includes(body?.channel) || body.confirmed !== true ||
              (structured && (!originalTranscript || originalTranscript.length > 1000 ||
                typeof body.language !== 'string' || !Object.hasOwn(languages, body.language) || sessionId.length > 120 ||
                !['voice', 'text'].includes(body.confirmationMethod) ||
                (body.sessionId !== undefined && typeof body.sessionId !== 'string'))) ||
              typeof body.requestId !== 'string' || !/^[a-zA-Z0-9_-]{16,80}$/.test(body.requestId)) {
            throw new HttpError(400, 'Provide explicitly confirmed feedback with valid text, language and request ID.');
          }
          let context;
          try { context = transactionContext(body.context); } catch { throw new HttpError(400, 'Invalid transaction context.'); }
          const metadata = structured ? JSON.stringify({
            context, resolutionStatus: 'New', originalTranscript, language: body.language, sessionId, processingMode: 'local-rules',
            confirmation: { method: body.confirmationMethod === 'voice' ? 'voice' : 'text', explicit: true },
            ...analyzeFeedback(summary, detail),
          }) : null;
          const result = await feedbackInsert.run(randomUUID(), body.requestId, new Date().toISOString(), summary, detail, body.channel, merchantId, metadata);
          const record = await feedbackByRequest.get(body.requestId);
          const saved = record.metadata && JSON.parse(record.metadata);
          if (record.summary !== summary || record.detail !== detail || record.channel !== body.channel ||
              record.merchantId !== merchantId || Boolean(saved) !== structured ||
              (structured && (saved.originalTranscript !== originalTranscript || saved.language !== body.language ||
                JSON.stringify(saved.context || transactionContext()) !== JSON.stringify(context) || saved.sessionId !== sessionId || saved.confirmation.method !== body.confirmationMethod))) {
            throw new HttpError(409, 'This request ID already belongs to different feedback.');
          }
          return send(result.changes ? 201 : 200, feedbackRecord(record, merchantId !== 'orange-room'));
        }
      }
      if (request.method === 'POST' && pathname === '/api/merchants/orange-room/orders') {
        const { items, channel, requestId } = validateOrder(await readJSON(request));
        const total = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0);
        const serialized = JSON.stringify(items);
        const result = await insert.run(randomUUID(), requestId, new Date().toISOString(), channel, total, serialized);
        const order = await byRequest.get(requestId);
        if (order.channel !== channel || order.items !== serialized) {
          throw new HttpError(409, 'This request ID already belongs to a different order.');
        }
        return send(result.changes ? 201 : 200, { ...decode(order), merchantId: merchant.id, currency: merchant.currency });
      }
      if (request.method === 'GET' && pathname === '/api/merchants/orange-room/dashboard') {
        response.setHeader('Content-Security-Policy', "frame-ancestors 'none'");
        return send(200, { currency: merchant.currency, ...await stats.get(), orders: (await recent.all()).map(decode) });
      }
      if (request.method === 'GET' && assets.has(pathname)) {
        const [file, type] = assets.get(pathname);
        const frameAncestors = ['/widget', '/checkout-widget'].includes(pathname) ? '' : "; frame-ancestors 'none'";
        response.setHeader('Content-Security-Policy', "default-src 'self'; frame-src 'self'; base-uri 'none'; form-action 'self'; object-src 'none'" + frameAncestors);
        response.writeHead(200, { 'Content-Type': type });
        const content = readFileSync(new URL('./public/' + file, import.meta.url));
        if (cloudDatabase && file === 'index.html') {
          return response.end(content.toString().replace('<body>', '<body><aside class="shell" aria-label="Public demo notice"><strong>Public demo.</strong> The public Feedback Inbox displays only the fixed synthetic example. Customer submissions stay private.</aside>'));
        }
        return response.end(content);
      }
      return send(404, { error: 'Page or API route not found.' });
    } catch (error) {
      if (!(error instanceof HttpError)) console.error(cloudDatabase ? 'Cloud request failed' : error);
      if (!response.headersSent) send(error.status || 500, { error: error.status ? error.message : 'The service could not complete the request.' });
      else response.end();
    }
  });
  if (!cloudDatabase) server.on('close', () => db.close());
  return server;
}

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  const server = createApp(process.env.DB_PATH || './data/boloback.sqlite');
  const port = Number(process.env.PORT || 8080);
  server.listen(port, '0.0.0.0', () => console.log('BoloBack ready on port ' + port));
  for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => server.close());
}
