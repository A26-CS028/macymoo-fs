const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'rahasia-uji-minimal-32-karakter-xx';
process.env.DATABASE_URL = 'postgres://uji@localhost/uji';
process.env.TURNSTILE_SECRET_KEY = 'rahasia-uji';
process.env.FRONTEND_ORIGIN = 'http://localhost:5173';

const { buildInsights, SQL } = require('../src/services/insights');

// Pool palsu: admin 7 selalu ada; query panel dicatat dan dijawab kosong.
const calls = [];
const pool = {
  query: async (sql, params) => {
    if (sql.includes('admin_users')) return { rows: [{ id: 7, username: 'nabila' }] };
    calls.push({ sql, params });
    return { rows: [] };
  },
};
require.cache[require.resolve('../src/db/pool')] = { id: 'p', filename: 'p', loaded: true, exports: pool };

const app = require('../src/app');
const { COOKIE_NAME } = require('../src/middleware/auth');

let server, base;
before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api/v1/admin/recap/insights`;
});
after(() => server.close());

const cookie = `${COOKIE_NAME}=${jwt.sign({ sub: '7', username: 'nabila' }, process.env.JWT_SECRET)}`;
const get = (q, admin = true) => fetch(`${base}${q}`, { headers: admin ? { cookie } : {} });

test('insights: tanpa sesi admin 401', async () => {
  assert.equal((await get('?from=2026-11-01&to=2026-11-07', false)).status, 401);
});

test('insights: from/to wajib dan divalidasi seperti Rekap; period boleh ikut', async () => {
  for (const q of ['', '?from=2026-11-07', '?from=2026-02-31&to=2026-03-02', '?from=2026-11-07&to=2026-11-01', '?from=2025-01-01&to=2026-11-29']) {
    const res = await get(q);
    assert.equal(res.status, 400, q);
    assert.equal((await res.json()).error.code, 'VALIDATION_ERROR', q);
  }
  assert.equal((await get('?from=2026-11-01&to=2026-11-07&period=weekly')).status, 200);
});

test('insights: data kosong tetap 200 dengan bentuk lengkap, tanpa cache', async () => {
  calls.length = 0;
  const res = await get('?from=2026-11-02&to=2026-11-08');
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('cache-control'), 'private, no-store');
  const body = await res.json();
  assert.deepEqual(Object.keys(body), ['from', 'to', 'menu_revenue', 'busiest_days', 'disruptions', 'open_bills', 'custom_options']);
  assert.equal(body.busiest_days.weekdays.length, 7);
  assert.equal(body.busiest_days.busiest_day, null);
  assert.equal(body.open_bills.oldest_days, null);
  assert.equal(calls.length, 7);
  for (const c of calls) assert.deepEqual(c.params.slice(0, 2), ['2026-11-02', '2026-11-08']);
});

test('SQL: tanpa kolom pribadi; status dan aturan DS terpasang', () => {
  for (const sql of Object.values(SQL)) assert.ok(!/customer_name|phone|address|public_token|order_code/.test(sql));
  // D01: hanya diproses + selesai untuk Q1, Q2, Q5
  for (const k of ['menu', 'porsi', 'opsi', 'opsiTotal']) assert.match(SQL[k], /o\.status IN \('diproses', 'selesai'\)/, k);
  assert.match(SQL.porsi, /item_type <> 'kolaborasi'/); // D03
  assert.match(SQL.gangguan, /pay_timing = 'di_muka'/); // D04
  assert.match(SQL.gangguan, /interval '4 hours'/);
  assert.match(SQL.tagihan, /pay_status IN \('belum_bayar', 'dp'\)/);
  assert.match(SQL.opsi, /item_type = 'menu'/);
});

const kosong = { menu: [], porsi: [], gangguan: [], alasan: [], tagihan: [], opsi: [], opsiTotal: [] };

test('Q1: omzet per menu, Lainnya terpisah, persen dari total, menu nonaktif tanpa penjualan disembunyikan', () => {
  const r = buildInsights({ ...kosong, from: '2026-11-02', to: '2026-11-08', menu: [
    { menu_id: 1, name: 'Mackster', is_available: true, qty: '2', revenue: '70000' },
    { menu_id: 3, name: 'Wraphoria', is_available: true, qty: '4', revenue: '108000' },
    { menu_id: 9, name: 'Lama', is_available: false, qty: '0', revenue: '0' },
    { menu_id: null, name: null, is_available: null, qty: '1', revenue: '22000' },
  ] }).menu_revenue;
  assert.equal(r.total_revenue, 200000);
  assert.deepEqual(r.menus.map((m) => [m.name, m.revenue, m.share]), [['Wraphoria', 108000, 54], ['Mackster', 70000, 35]]);
  assert.deepEqual(r.other, { qty: 1, revenue: 22000, share: 11 });
});

test('Q2: semua tanggal kalender ikut (hari kosong = 0), Senin pertama, puncak dan hari terpadat', () => {
  // 2026-11-02 Senin s.d. 2026-11-15 Minggu: tiap hari muncul 2 kali
  const r = buildInsights({ ...kosong, from: '2026-11-02', to: '2026-11-15', porsi: [
    { date: '2026-11-05', portions: '10' }, { date: '2026-11-12', portions: '6' }, { date: '2026-11-02', portions: '3' },
  ] }).busiest_days;
  assert.equal(r.total_portions, 19);
  assert.deepEqual(r.weekdays[0], { day: 'Senin', days: 2, total: 3, average: 1.5 });
  assert.deepEqual(r.weekdays[3], { day: 'Kamis', days: 2, total: 16, average: 8 });
  assert.equal(r.busiest_day, 'Kamis');
  assert.deepEqual(r.peak_date, { date: '2026-11-05', portions: 10 });
});

test('Q3: persen dari semua pesanan dan dari tagihan bayar di muka; alasan diurutkan, maksimal 3', () => {
  const r = buildInsights({ ...kosong, from: '2026-11-02', to: '2026-11-08',
    gangguan: [{ orders: '20', rescheduled: '2', cancelled: '5', billed: '8', overdue: '2' }],
    alasan: [
      { kind: 'cancelled', reason: 'B', n: '1' }, { kind: 'cancelled', reason: 'A', n: '2' },
      { kind: 'cancelled', reason: 'C', n: '1' }, { kind: 'cancelled', reason: 'D', n: '1' },
      { kind: 'rescheduled', reason: 'Bahan habis', n: '2' },
    ] }).disruptions;
  assert.equal(r.rescheduled.share, 10);
  assert.equal(r.cancelled.share, 25);
  assert.deepEqual(r.overdue, { orders: 2, billed: 8, share: 25 });
  assert.deepEqual(r.cancelled.reasons.map((a) => a.reason), ['A', 'B', 'C']);
  assert.deepEqual(r.rescheduled.reasons, [{ reason: 'Bahan habis', count: 2 }]);
});

test('Q4: umur tagihan dikelompokkan (0,1], (1,3], (3,7], >7 hari', () => {
  const r = buildInsights({ ...kosong, from: '2026-11-02', to: '2026-11-08', tagihan: [
    { outstanding: '10000', age_days: '0.2' }, { outstanding: '20000', age_days: '1' },
    { outstanding: '30000', age_days: '2.5' }, { outstanding: '40000', age_days: '9.04' },
  ] }).open_bills;
  assert.equal(r.orders, 4);
  assert.equal(r.outstanding, 100000);
  assert.equal(r.oldest_days, 9);
  assert.deepEqual(r.ages.map((a) => [a.label, a.orders, a.outstanding]),
    [['< 1 hari', 2, 30000], ['1–3 hari', 1, 30000], ['3–7 hari', 0, 0], ['> 7 hari', 1, 40000]]);
});

test('Q5: pedas dipisah sebagai sebaran; opsi kustom diurutkan menurut porsi', () => {
  const r = buildInsights({ ...kosong, from: '2026-11-02', to: '2026-11-08',
    opsi: [
      { option_group: 'pedas', name: 'Light', items: '3', portions: '3' },
      { option_group: 'pedas', name: 'Spicy', items: '1', portions: '1' },
      { option_group: 'keju', name: 'Tambah keju', items: '1', portions: '2' },
      { option_group: 'ayam', name: 'Ayam paha', items: '2', portions: '3' },
    ],
    opsiTotal: [{ items: '4', portions: '4', items_with_custom: '3' }] }).custom_options;
  assert.equal(r.custom_share, 75);
  assert.deepEqual(r.options.map((o) => [o.name, o.portions, o.share]), [['Ayam paha', 3, 50], ['Tambah keju', 2, 25]]);
  assert.deepEqual(r.spice.map((s) => [s.name, s.share]), [['Light', 75], ['Spicy', 25]]);
});
