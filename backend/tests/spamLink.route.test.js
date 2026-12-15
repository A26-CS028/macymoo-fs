// Batas pesanan menunggu per nomor HP dan tombol "Buat link baru", tanpa database dan tanpa jaringan.
const { test, before, after } = require('node:test');
const assert = require('node:assert');

process.env.JWT_SECRET = 'rahasia-uji-minimal-32-karakter-xx';
process.env.DATABASE_URL = 'postgres://uji@localhost/uji';
process.env.TURNSTILE_SECRET_KEY = 'rahasia-uji';
process.env.FRONTEND_ORIGIN = 'http://localhost:5173';
const pool = require('../src/db/pool');
const auth = require('../src/middleware/auth');
auth.requireAdmin = (req, res, next) => { req.admin = { id: 1 }; next(); };

let menunggu = 0;
let log = [];
const query = async (sql, params = []) => {
  log.push({ sql, params });
  if (sql.includes('INSERT INTO rate_limits')) return { rows: [{ hits: 1 }] };
  if (sql.includes('count(*)::int AS n FROM orders')) return { rows: [{ n: menunggu }] };
  if (sql.includes('FOR UPDATE') || sql.includes('WHERE o.id') || /FROM orders (o )?WHERE/.test(sql) && !sql.includes('count(')) {
    return { rows: [{ id: 7, order_code: 'MYM-ABCDE', phone: '6281234567890', customer_name: 'Sinta', status: 'diproses', discount: 0, public_token: 'lama', created_at: new Date() }] };
  }
  if (sql.includes('FROM deliveries')) return { rows: [{ id: 1, order_id: 7, delivery_date: '2026-12-10', method: 'ambil_sendiri', shipping_fee: 0, delivery_status: 'menunggu' }] };
  return { rows: [], rowCount: 0 };
};
pool.query = query;
pool.connect = async () => ({ query, release: () => {} });

const realFetch = global.fetch;
global.fetch = async (url, opts) => (String(url).startsWith('http://127.0.0.1') ? realFetch(url, opts) : { json: async () => ({ success: true }) });

const app = require('../src/app');
const { tomorrowJakarta } = require('../src/utils/date');
let server;
let base;
before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
});
after(() => server.close());

const post = (path, body) => fetch(base + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

test('nomor dengan 3 pesanan menunggu konfirmasi ditolak 409 tanpa membuat pesanan', async () => {
  menunggu = 3;
  log = [];
  const res = await post('/orders', {
    customer_name: 'Sinta', phone: '081234567890', delivery_date: tomorrowJakarta(), method: 'ambil_sendiri',
    items: [{ menu_id: 1, qty: 1 }], agree_rules: true, turnstile_token: 'token', website: '',
  });
  assert.strictEqual(res.status, 409);
  assert.strictEqual((await res.json()).error.code, 'TOO_MANY_PENDING');
  assert.deepStrictEqual(log.find((q) => q.sql.includes('AS n FROM orders')).params, ['6281234567890']);
  assert.ok(!log.some((q) => q.sql.includes('INSERT INTO orders')));
  assert.ok(log.some((q) => q.sql === 'ROLLBACK'));
});

test('buat link baru: token diganti dan pesan WA memuat link baru', async () => {
  log = [];
  const res = await post('/admin/orders/7/new-link', {});
  assert.strictEqual(res.status, 200);
  const [token, id] = log.find((q) => q.sql.startsWith('UPDATE orders SET public_token')).params;
  assert.match(token, /^[A-Za-z0-9_-]{32}$/);
  assert.strictEqual(id, 7);
  const { wa_link } = await res.json();
  assert.ok(decodeURIComponent(wa_link).includes(`http://localhost:5173/s/${token}`));
  // tercatat di Riwayat tanpa mengubah status, dan token baru tidak ikut disimpan
  const ev = log.find((q) => q.sql.includes("'link_renewed'"));
  assert.ok(ev, 'event link_renewed ditulis');
  assert.deepStrictEqual(ev.params, [7, 1, 'diproses']);
  assert.ok(!ev.params.includes(token));
  assert.ok(log.some((q) => q.sql === 'COMMIT'));
});
