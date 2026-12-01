// /admin/orders dipasang oleh dua router (maclab.js dan orders.js); sesi admin harus dicek sekali saja.
const { test, before, after } = require('node:test');
const assert = require('node:assert');

process.env.JWT_SECRET = 'rahasia-uji-minimal-32-karakter-xx';
process.env.DATABASE_URL = 'postgres://uji@localhost/uji';
process.env.TURNSTILE_SECRET_KEY = 'rahasia-uji';
process.env.FRONTEND_ORIGIN = 'http://localhost:5173';
const jwt = require('jsonwebtoken');
const pool = require('../src/db/pool');

let adminChecks = 0;
pool.query = async (sql) => {
  if (sql.includes('admin_users')) adminChecks++;
  return { rows: [{ id: 7, username: 'nabila' }] };
};
const app = require('../src/app');
const { COOKIE_NAME } = require('../src/middleware/auth');
const { maclabOrderCreate } = require('../src/validators/maclab');

let server;
let base;
before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
});
after(() => server.close());

const cookie = () => `${COOKIE_NAME}=${jwt.sign({ sub: '7', username: 'nabila' }, process.env.JWT_SECRET)}`;

test('tanpa login, GET dan POST /admin/orders ditolak 401', async () => {
  for (const method of ['GET', 'POST']) {
    const res = await fetch(`${base}/admin/orders`, { method, headers: { 'Content-Type': 'application/json' }, body: method === 'POST' ? '{}' : undefined });
    assert.strictEqual(res.status, 401);
  }
});

test('request ke router orders.js hanya sekali mengecek sesi admin', async () => {
  adminChecks = 0;
  // id di luar batas INTEGER langsung 404 tanpa query pesanan
  const res = await fetch(`${base}/admin/orders/99999999999`, { headers: { Cookie: cookie() } });
  assert.strictEqual(res.status, 404);
  assert.strictEqual(adminChecks, 1);
});

test('POST MacLab tetap mengecek sesi admin', async () => {
  adminChecks = 0;
  const res = await fetch(`${base}/admin/orders`, { method: 'POST', headers: { Cookie: cookie(), 'Content-Type': 'application/json' }, body: '{}' });
  assert.strictEqual(res.status, 400);
  assert.strictEqual(adminChecks, 1);
});

test('POST MacLab membalas 201 dengan bentuk detail pesanan (OrderDetail)', async () => {
  const saved = { query: pool.query, connect: pool.connect };
  const order = {
    id: 11, order_code: 'MYM-UJI', source: 'admin_form', customer_name: 'Kafe Contoh', phone: null, status: 'diproses',
    pay_status: 'belum_bayar', pay_timing: 'setelah_kirim', discount: 0, invoice_sent_at: null, public_token: 'x', created_at: new Date(),
  };
  const delivery = { id: 11, order_id: 11, delivery_date: '2099-01-01', method: 'ambil_sendiri', shipping_fee: 0 };
  pool.query = async (sql) => ({
    rows: sql.includes('admin_users') ? [{ id: 7, username: 'nabila' }]
      : sql.includes('FROM orders') ? [order]
      : sql.includes('FROM deliveries') ? [delivery] : [],
  });
  pool.connect = async () => ({
    query: async (sql) => ({
      rows: sql.includes('FROM menus') ? [{ id: 1, name: 'Mackster', price: 35000, is_available: true }]
        : sql.includes('RETURNING id') ? [{ id: 11 }] : [],
    }),
    release() {},
  });
  try {
    const res = await fetch(`${base}/admin/orders`, {
      method: 'POST',
      headers: { Cookie: cookie(), 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customer_name: 'Kafe Contoh',
        pay_timing: 'setelah_kirim',
        deliveries: [{ delivery_date: '2099-01-01', method: 'ambil_sendiri' }],
        items: [{ item_type: 'menu', menu_id: 1, qty: 5 }],
      }),
    });
    const body = await res.json();
    assert.strictEqual(res.status, 201, JSON.stringify(body));
    for (const key of ['order_code', 'discount', 'payments', 'invoices', 'events', 'totals']) assert.ok(key in body, key);
    assert.strictEqual(body.totals.per_delivery, undefined);
  } finally {
    Object.assign(pool, saved);
  }
});

test('MacLab: option_ids per item paling banyak 5', () => {
  const body = {
    customer_name: 'Kafe Contoh',
    pay_timing: 'setelah_kirim',
    deliveries: [{ delivery_date: '2099-01-01', method: 'ambil_sendiri' }],
    items: [{ item_type: 'menu', menu_id: 1, qty: 1, option_ids: [1, 2, 3, 4, 5, 6] }],
  };
  const { error } = maclabOrderCreate.validate(body, { abortEarly: false, stripUnknown: true });
  assert.deepStrictEqual(error.details.map((d) => d.path.join('.')), ['items.0.option_ids']);
});

test('jadwal ulang: pesan WA ke pelanggan memuat tanggal rapi dan link status', async () => {
  const saved = { query: pool.query, connect: pool.connect };
  const order = {
    id: 12, order_code: 'MYM-UJI2', source: 'web', customer_name: 'Uji', phone: '6281200000000', status: 'menunggu_pembayaran',
    pay_status: 'belum_bayar', pay_timing: 'di_muka', discount: 0, invoice_sent_at: null, public_token: 'tokenuji', created_at: new Date(),
  };
  const sql = []; // query di dalam transaksi
  pool.query = async (q) => ({ rows: q.includes('admin_users') ? [{ id: 7, username: 'nabila' }] : [] });
  pool.connect = async () => ({
    query: async (q) => {
      sql.push(q);
      return {
        rows: q.includes('FROM orders') ? [order]
          : q.includes('delivery_date::text, delivery_status') ? [{ delivery_date: '2099-01-02', delivery_status: 'dijadwalkan' }]
          : q.includes('FROM deliveries') ? [{ id: 5, order_id: 12, delivery_date: '2099-01-09', method: 'ambil_sendiri', shipping_fee: 0 }] : [],
      };
    },
    release() {},
  });
  try {
    const res = await fetch(`${base}/admin/orders/12/reschedule`, {
      method: 'POST',
      headers: { Cookie: cookie(), 'Content-Type': 'application/json' },
      body: JSON.stringify({ delivery_id: 5, new_date: '2099-01-09', reason: 'Bahan habis' }),
    });
    const body = await res.json();
    assert.strictEqual(res.status, 200, JSON.stringify(body));
    const pesan = decodeURIComponent(new URL(body.wa_link).searchParams.get('text'));
    assert.ok(body.wa_link.startsWith('https://wa.me/6281200000000?text='));
    assert.match(pesan, /Tanggal semula: Jum, 2 Jan\nTanggal baru: Jum, 9 Jan\nAlasan: Bahan habis\n\nStatus pesanan:\nhttp:\/\/localhost:5173\/s\/tokenuji\n\nApakah Kakak setuju/);
    assert.ok(sql.some((q) => q.includes('UPDATE deliveries SET delivery_date')));
  } finally {
    Object.assign(pool, saved);
  }
});

test('statusLink memakai FRONTEND_ORIGIN; tanpa token kosong', () => {
  const { statusLink } = require('../src/services/waLink');
  assert.strictEqual(statusLink('abc'), 'Status pesanan:\nhttp://localhost:5173/s/abc');
  assert.strictEqual(statusLink('abc', 'Detail dan cara bayar'), 'Detail dan cara bayar:\nhttp://localhost:5173/s/abc');
  assert.strictEqual(statusLink(null), '');
});
