// Keluhan MooBot di admin: wajib login, hanya baris keluhan yang terbaca dan terhapus. Tanpa database.
const { test, before, after } = require('node:test');
const assert = require('node:assert');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'rahasia-uji-minimal-32-karakter-xx';
process.env.DATABASE_URL = 'postgres://uji@localhost/uji';
process.env.TURNSTILE_SECRET_KEY = 'rahasia-uji';
process.env.FRONTEND_ORIGIN = 'http://localhost:5173';
const pool = require('../src/db/pool');

const KELUHAN = 'Mohon maaf atas ketidaknyamanannya. Silakan sampaikan keluhanmu langsung ke Macyourmoo lewat WhatsApp supaya segera ditindaklanjuti.';
const chat = [
  { id: 1, user_message: 'pesananku salah', bot_reply: KELUHAN, created_at: '2026-12-01T01:00:00.000Z' },
  { id: 2, user_message: 'ada menu apa', bot_reply: 'Ada macaroni.', created_at: '2026-12-02T01:00:00.000Z' },
];
const log = [];
// Meniru syarat starts_with di query; kalau route lupa memakainya, chat biasa ikut terbaca/terhapus.
pool.query = async (sql, params = []) => {
  if (sql.includes('FROM admin_users')) return { rows: [{ id: 1, username: 'uji' }] };
  log.push({ sql, params });
  const cocok = (r, i) => !sql.includes(`starts_with(bot_reply, $${i + 1})`) || r.bot_reply.startsWith(params[i]);
  if (sql.startsWith('SELECT')) {
    return { rows: chat.filter((r) => cocok(r, 0)).map(({ id, user_message, created_at }) => ({ id, user_message, created_at })) };
  }
  const i = chat.findIndex((r) => r.id === params[0] && cocok(r, 1));
  if (i < 0) return { rowCount: 0 };
  chat.splice(i, 1);
  return { rowCount: 1 };
};

const app = require('../src/app');
let server;
let base;
before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api/v1/admin/complaints`;
});
after(() => server.close());

const cookie = `macymoo_admin=${jwt.sign({ sub: '1' }, process.env.JWT_SECRET)}`;
const panggil = (path = '', method = 'GET', headers = { cookie, origin: 'http://localhost:5173' }) => fetch(base + path, { method, headers });

test('GET dan DELETE tanpa login: 401 tanpa menyentuh chat_logs', async () => {
  const tanpa = { origin: 'http://localhost:5173' };
  assert.equal((await panggil('', 'GET', tanpa)).status, 401);
  assert.equal((await panggil('/1', 'DELETE', tanpa)).status, 401);
  assert.equal(log.length, 0);
});

test('GET hanya keluhan, terbaru dulu, maksimal 100', async () => {
  const res = await panggil();
  assert.equal(res.status, 200);
  assert.deepEqual((await res.json()).complaints, [{ id: 1, user_message: 'pesananku salah', created_at: '2026-12-01T01:00:00.000Z' }]);
  assert.match(log.at(-1).sql, /SELECT id, user_message, created_at FROM chat_logs .*ORDER BY created_at DESC.* LIMIT 100/);
});

test('DELETE: chat biasa, id tak ada, dan di luar integer 404; keluhan 204', async () => {
  for (const id of [2, 999, 2147483648]) assert.equal((await panggil(`/${id}`, 'DELETE')).status, 404);
  assert.equal(chat.length, 2);
  assert.equal((await panggil('/1', 'DELETE')).status, 204);
  assert.deepEqual(chat.map((r) => r.id), [2]);
});
