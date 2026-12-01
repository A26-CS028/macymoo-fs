// PATCH /admin/deliveries/:id: terkirim lebih awal tetap boleh, jadwal aslinya masuk riwayat (old_date).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'rahasia-uji-minimal-32-karakter-xx';
process.env.DATABASE_URL = 'postgres://uji@localhost/uji';
process.env.TURNSTILE_SECRET_KEY = 'rahasia-uji';
process.env.FRONTEND_ORIGIN = 'http://localhost:5173';

const { todayJakarta, addDays } = require('../src/utils/date');

// Pool palsu: satu pesanan Diproses dengan satu pengiriman; tanggalnya diatur per tes.
let deliveryDate;
let inserts;
const order = {
  id: 5, order_code: 'MYM-UJI', source: 'web', customer_name: 'Uji', phone: null, status: 'diproses',
  pay_status: 'lunas', pay_timing: 'setelah_kirim', discount: 0, invoice_sent_at: null, public_token: 'x', created_at: new Date(),
};
const answer = (sql, params) => {
  if (sql.includes('admin_users')) return [{ id: 7, username: 'nabila' }];
  if (sql.includes('FROM orders')) return [order];
  if (sql.includes('SELECT order_id FROM deliveries')) return [{ order_id: 5 }];
  if (sql.includes('SELECT delivery_status')) return [{ delivery_status: 'dijadwalkan', delivery_date: deliveryDate }];
  if (sql.includes('INSERT INTO order_events')) { inserts.push(params); return []; }
  if (sql.includes('FROM deliveries WHERE order_id')) {
    return [{ id: 9, order_id: 5, delivery_date: deliveryDate, method: 'ambil_sendiri', address: null, shipping_fee: 0, delivery_status: 'terkirim', delivered_at: new Date() }];
  }
  return [];
};
const pool = {
  query: async (sql, params) => ({ rows: answer(sql, params) }),
  connect: async () => ({ query: async (sql, params) => ({ rows: answer(sql, params) }), release() {} }),
};
require.cache[require.resolve('../src/db/pool')] = { id: 'p', filename: 'p', loaded: true, exports: pool };

const app = require('../src/app');
const { COOKIE_NAME } = require('../src/middleware/auth');

let server, base;
before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api/v1/admin/deliveries`;
});
after(() => server.close());

const cookie = `${COOKIE_NAME}=${jwt.sign({ sub: '7', username: 'nabila' }, process.env.JWT_SECRET)}`;
const tandai = () => fetch(`${base}/9`, {
  method: 'PATCH',
  headers: { cookie, 'Content-Type': 'application/json' },
  body: JSON.stringify({ delivery_status: 'terkirim' }),
});

test('ditandai sebelum tanggal kirim: tetap 200, old_date = jadwal asli', async () => {
  deliveryDate = addDays(todayJakarta(), 1); inserts = [];
  const res = await tandai();
  assert.equal(res.status, 200);
  assert.equal((await res.json()).delivery_status, 'terkirim');
  assert.equal(inserts.length, 1);
  assert.equal(inserts[0].at(-1), deliveryDate);
});

test('ditandai pada atau setelah tanggal kirim: old_date null', async () => {
  for (const d of [todayJakarta(), addDays(todayJakarta(), -1)]) {
    deliveryDate = d; inserts = [];
    assert.equal((await tandai()).status, 200);
    assert.equal(inserts[0].at(-1), null);
  }
});
