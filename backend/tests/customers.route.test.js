const { test, before, after, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'rahasia-uji-minimal-32-karakter-xx';
process.env.DATABASE_URL = 'postgres://uji@localhost/uji';
process.env.TURNSTILE_SECRET_KEY = 'rahasia-uji';
process.env.FRONTEND_ORIGIN = 'http://localhost:5173';

// Tabel orders dan deliveries di memori; client meniru query di route anonymize.
let orders, deliveries, log;
beforeEach(() => {
  orders = [
    { id: 1, order_code: 'MYM-AAAAA', customer_name: 'Sari', phone: '6281200000001', status: 'selesai' },
    { id: 2, order_code: 'MYM-BBBBB', customer_name: 'Sari', phone: '6281200000001', status: 'dibatalkan' },
    { id: 3, order_code: 'MYM-CCCCC', customer_name: 'Budi', phone: '6281200000002', status: 'selesai' },
    { id: 4, order_code: 'MYM-DDDDD', customer_name: 'Dewi', phone: '6281200000003', status: 'selesai' },
    { id: 5, order_code: 'MYM-EEEEE', customer_name: 'Dewi', phone: '6281200000003', status: 'diproses' },
  ];
  deliveries = orders.map((o) => ({ order_id: o.id, address: `Jl. Contoh ${o.id}` }));
  log = [];
});
const client = {
  query: async (sql, p = []) => {
    log.push(sql);
    if (sql.startsWith('SELECT id, order_code, status FROM orders')) {
      return { rows: orders.filter((o) => o.phone === p[0]).map(({ id, order_code, status }) => ({ id, order_code, status })) };
    }
    if (sql.startsWith('UPDATE deliveries')) {
      for (const d of deliveries) if (p[0].includes(d.order_id)) d.address = null;
    }
    if (sql.startsWith('UPDATE orders')) {
      for (const o of orders) if (p[0].includes(o.id)) Object.assign(o, { customer_name: null, phone: null });
    }
    return { rows: [] };
  },
  release: () => {},
};
const pool = {
  query: async (sql) => (sql.includes('admin_users') ? { rows: [{ id: 7, username: 'nabila' }] } : { rows: [] }),
  connect: async () => client,
};
require.cache[require.resolve('../src/db/pool')] = { id: 'p', filename: 'p', loaded: true, exports: pool };

const app = require('../src/app');
const { COOKIE_NAME } = require('../src/middleware/auth');

let server, url;
before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  url = `http://127.0.0.1:${server.address().port}/api/v1/admin/customers/anonymize`;
});
after(() => server.close());

const cookie = `${COOKIE_NAME}=${jwt.sign({ sub: '7', username: 'nabila' }, process.env.JWT_SECRET)}`;
const kirim = (phone, admin = true) => fetch(url, {
  method: 'POST',
  headers: { 'content-type': 'application/json', ...(admin ? { cookie } : {}) },
  body: JSON.stringify({ phone }),
});

test('uji 11: nomor dengan 2 pesanan selesai/batal -> nama, HP, alamat hilang di keduanya; pesanan lain utuh', async () => {
  const res = await kirim('081200000001'); // format 08… dinormalkan ke 62…
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { anonymized_orders: 2, order_codes: ['MYM-AAAAA', 'MYM-BBBBB'] });
  for (const id of [1, 2]) {
    const o = orders.find((x) => x.id === id);
    assert.equal(o.customer_name, null);
    assert.equal(o.phone, null);
    assert.equal(deliveries.find((d) => d.order_id === id).address, null);
  }
  assert.equal(orders[2].customer_name, 'Budi');
  assert.equal(deliveries[2].address, 'Jl. Contoh 3');
  assert.ok(log.includes('COMMIT'));
});

test('masih ada pesanan berjalan -> 409 ORDERS_ACTIVE, tidak ada yang diubah', async () => {
  const res = await kirim('6281200000003');
  assert.equal(res.status, 409);
  const body = await res.json();
  assert.equal(body.error.code, 'ORDERS_ACTIVE');
  assert.match(body.error.message, /MYM-EEEEE/);
  assert.equal(orders[3].customer_name, 'Dewi');
  assert.ok(log.includes('ROLLBACK'));
  assert.ok(!log.some((s) => s.startsWith('UPDATE')));
});

test('nomor tanpa pesanan -> 404; nomor tidak valid -> 400; tanpa sesi admin -> 401', async () => {
  assert.equal((await kirim('6281299999999')).status, 404);
  assert.equal((await kirim('12345')).status, 400);
  assert.equal((await kirim('')).status, 400);
  assert.equal((await kirim('6281200000001', false)).status, 401);
  assert.equal(orders[0].customer_name, 'Sari');
});
