export function createTursoDatabase(databaseUrl, token) {
  let initialization;

  async function execute(sql, args = []) {
    if (!databaseUrl || !token) throw new Error('Configure Turso for this deployment.');
    const endpoint = new URL(databaseUrl.replace(/^libsql:/, 'https:'));
    if (endpoint.protocol !== 'https:' || !endpoint.hostname.endsWith('.turso.io')) {
      throw new Error('Expected a hosted Turso database URL.');
    }
    const response = await fetch(new URL('/v2/pipeline', endpoint), {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
      body: JSON.stringify({ requests: [
        { type: 'execute', stmt: { sql, args: args.map(value => value === null
          ? { type: 'null' }
          : { type: Number.isInteger(value) ? 'integer' : 'text', value: String(value) }) } },
        { type: 'close' },
      ] }),
    });
    if (!response.ok) throw new Error('Turso HTTP request failed.');
    const { results } = await response.json();
    if (results[0]?.type !== 'ok') throw new Error('Turso statement failed.');
    return results[0].response.result;
  }

  function prepare(sql) {
    const all = async (...args) => {
      const { rows, cols } = await execute(sql, args);
      return rows.map(row => Object.fromEntries(row.map(({ type, value }, index) =>
        [cols[index].name, type === 'integer' ? Number(value) : value ?? null])));
    };
    return {
      all,
      get: async (...args) => (await all(...args))[0],
      run: async (...args) => ({ changes: (await execute(sql, args)).affected_row_count }),
    };
  }

  return {
    prepare,
    initialize(schema) {
      initialization ??= (async () => {
        for (const statement of schema.split(';').map(sql => sql.trim()).filter(Boolean)) {
          await execute(statement);
        }
        for (const [column, definition] of [['merchant_id', "TEXT NOT NULL DEFAULT 'orange-room'"], ['metadata','TEXT']]) {
          const hasColumn = async () => (await prepare('PRAGMA table_info(feedback)').all()).some(row => row.name === column);
          if (!await hasColumn()) {
            try { await execute('ALTER TABLE feedback ADD COLUMN '+column+' '+definition); }
            catch (error) { if (!await hasColumn()) throw error; }
          }
        }
        await execute('CREATE INDEX IF NOT EXISTS feedback_merchant_date ON feedback(merchant_id, created_at DESC)');
        await execute('CREATE TABLE IF NOT EXISTS demo_quota (id INTEGER PRIMARY KEY, minute INTEGER NOT NULL, count INTEGER NOT NULL)');
      })().catch(error => {
        initialization = undefined;
        throw error;
      });
      return initialization;
    },
    async allowSubmission() {
      const minute = Math.floor(Date.now() / 60000);
      const result = await execute(`
        INSERT INTO demo_quota VALUES (1, ?, 1)
        ON CONFLICT(id) DO UPDATE SET minute = excluded.minute,
          count = CASE WHEN demo_quota.minute = excluded.minute THEN demo_quota.count + 1 ELSE 1 END
        WHERE demo_quota.minute < excluded.minute OR (demo_quota.minute = excluded.minute AND demo_quota.count < 30)
      `, [minute]);
      return result.affected_row_count === 1;
    },
  };
}
