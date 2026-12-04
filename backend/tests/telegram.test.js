// Notifikasi Telegram pesanan baru: terkirim bila diatur, dilewati bila tidak, dan gagal tidak mengganggu pesanan.
const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');

process.env.JWT_SECRET = 'rahasia-uji-minimal-32-karakter-xx';
process.env.DATABASE_URL = 'postgres://uji@localhost/uji';
process.env.TURNSTILE_SECRET_KEY = 'rahasia-uji';
process.env.FRONTEND_ORIGIN = 'http://localhost:5173/';
const env = require('../src/config/env');
const { notifyNewOrder, pesanPesananBaru } = require('../src/services/telegram');

const ORDER = {
  order_code: 'MCY-AB12',
  customer_name: 'Budi Rahasia',
  phone: '081234567890',
  deliveries: [{ delivery_date: '2026-12-11', method: 'antar_nabila', address: 'Jl. Rahasia 1' }],
  items: [
    { name: 'Nasi Ayam', qty: 2, note: 'tanpa sambal, alergi kacang' },
    { name: 'Es Teh', qty: 1, note: null },
  ],
  totals: { subtotal: 55000 },
};

let calls;
let reply;
let logs;
global.fetch = async (url, opts) => {
  calls.push({ url: String(url), opts, body: JSON.parse(opts.body) });
  return reply();
};
console.error = (...args) => logs.push(args.join(' '));

beforeEach(() => {
  calls = [];
  logs = [];
  env.telegramBotToken = '123:TOKEN-UJI';
  env.telegramAdminChatId = '999';
  reply = async () => ({ ok: true, status: 200 });
});

test('terkirim ke chat admin dengan ringkasan pesanan', async () => {
  assert.equal(await notifyNewOrder(ORDER, ['alergi']), true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.telegram.org/bot123:TOKEN-UJI/sendMessage');
  assert.equal(calls[0].body.chat_id, '999');
  const text = calls[0].body.text;
  assert.match(text, /Pesanan baru MCY-AB12/);
  assert.match(text, /- Nasi Ayam ×2/);
  assert.match(text, /- Es Teh ×1/);
  assert.match(text, /Rp55\.000/);
  assert.match(text, /diantar/);
  assert.match(text, /Ongkir belum dihitung/);
  assert.match(text, /catatan khusus \(alergi\)/);
  assert.match(text, /http:\/\/localhost:5173\/dapur\/pesanan/);
  assert.equal(calls[0].body.parse_mode, undefined); // teks biasa: nama menu tidak perlu di-escape
});

test('data pribadi pelanggan dan isi catatan tidak ikut terkirim', () => {
  const text = pesanPesananBaru(ORDER, ['alergi']);
  for (const rahasia of ['Budi', '0812', 'Jl. Rahasia', 'kacang', 'sambal']) {
    assert.ok(!text.includes(rahasia), `bocor: ${rahasia}`);
  }
});

test('tanpa label: baris catatan khusus tidak muncul; ambil sendiri tanpa baris ongkir', () => {
  const text = pesanPesananBaru({ ...ORDER, deliveries: [{ delivery_date: '2026-12-11', method: 'ambil_sendiri' }] });
  assert.ok(!text.includes('catatan khusus'));
  assert.ok(!text.includes('Ongkir'));
  assert.match(text, /ambil sendiri/);
});

test('token atau chat ID kosong: Telegram tidak dipanggil', async () => {
  env.telegramBotToken = undefined;
  assert.equal(await notifyNewOrder(ORDER), false);
  env.telegramBotToken = '123:TOKEN-UJI';
  env.telegramAdminChatId = undefined;
  assert.equal(await notifyNewOrder(ORDER), false);
  assert.equal(calls.length, 0);
});

test('Telegram error atau jaringan gagal: tidak throw, token tidak masuk log', async () => {
  reply = async () => ({ ok: false, status: 401 });
  assert.equal(await notifyNewOrder(ORDER), false);
  reply = async () => {
    throw new TypeError('fetch failed https://api.telegram.org/bot123:TOKEN-UJI/sendMessage');
  };
  await assert.doesNotReject(notifyNewOrder(ORDER));
  assert.equal(logs.length, 2);
  assert.match(logs[0], /HTTP 401/);
  for (const l of logs) assert.ok(!l.includes('TOKEN-UJI'), l);
});
