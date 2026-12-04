// Sentimen ulasan: aiClient.sentimentReviews dan GET /admin/reviews menempelkan label (null bila AI gagal).
const { test, beforeEach, before, after } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'rahasia-uji-minimal-32-karakter-xx';
process.env.DATABASE_URL = 'postgres://uji@localhost/uji';
process.env.TURNSTILE_SECRET_KEY = 'rahasia-uji';
process.env.FRONTEND_ORIGIN = 'http://localhost:5173';
const env = require('../src/config/env');

const ULASAN = [
  { id: 1, order_code: 'MYM-AAAAA', rating: 5, comment: 'enak banget', moderation_status: 'pending', created_at: '2026-12-01T00:00:00Z' },
  { id: 2, order_code: 'MYM-BBBBB', rating: 2, comment: 'udah dingin pas sampe', moderation_status: 'pending', created_at: '2026-12-01T00:00:00Z' },
  { id: 3, order_code: 'MYM-CCCCC', rating: 4, comment: null, moderation_status: 'approved', created_at: '2026-12-01T00:00:00Z' },
];
const pool = {
  query: async (sql) => {
    if (sql.includes('admin_users')) return { rows: [{ id: 7, username: 'nabila' }] };
    if (sql.includes('FROM reviews')) return { rows: ULASAN.map((r) => ({ ...r })) };
    return { rows: [] };
  },
};
require.cache[require.resolve('../src/db/pool')] = { id: 'p', filename: 'p', loaded: true, exports: pool };

const { sentimentReviews } = require('../src/services/aiClient');
const app = require('../src/app');
const { COOKIE_NAME } = require('../src/middleware/auth');

let calls, reply;
const fetchAsli = global.fetch;
const ok = (data) => ({ ok: true, status: 200, json: async () => data });
let server, base;
before(async () => {
  server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}/api/v1/admin/reviews`;
});
after(() => server.close());

// fetch ke AI dipalsukan; fetch tes ke server Express tetap asli
global.fetch = async (url, opts) => {
  if (!String(url).startsWith('http://ai.uji')) return fetchAsli(url, opts);
  calls.push({ url: String(url), opts, body: JSON.parse(opts.body) });
  return reply(JSON.parse(opts.body));
};

beforeEach(() => {
  calls = [];
  env.aiServiceUrl = 'http://ai.uji';
  env.aiInternalSecret = 'secret-uji';
  reply = (body) => ok({
    model_version: 'sentimen-linsvm-v1',
    items: body.items.map((i) => ({ review_id: i.review_id, label: i.review_id === 1 ? 'positif' : 'negatif', score: i.review_id === 1 ? 0.93 : 0.08 })),
  });
});

test('hanya komentar berisi yang dikirim, ke /v1/sentiment/predict dengan secret', async () => {
  const hasil = await sentimentReviews(ULASAN);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'http://ai.uji/v1/sentiment/predict');
  assert.equal(calls[0].opts.headers['X-Internal-Secret'], 'secret-uji');
  assert.deepEqual(calls[0].body, { items: [{ review_id: 1, text: 'enak banget' }, { review_id: 2, text: 'udah dingin pas sampe' }] });
  assert.deepEqual(hasil.get(1), { label: 'positif', score: 0.93, model_version: 'sentimen-linsvm-v1' });
  assert.equal(hasil.get(3), undefined);
});

test('tanpa komentar atau AI tidak dipasang: tidak memanggil AI', async () => {
  assert.equal((await sentimentReviews([{ id: 1, comment: '' }, { id: 2, comment: null }])).size, 0);
  env.aiServiceUrl = '';
  assert.equal((await sentimentReviews(ULASAN)).size, 0);
  assert.equal(calls.length, 0);
});

test('jawaban AI aneh diabaikan: id tidak dikirim, label tak dikenal', async () => {
  reply = () => ok({ model_version: 'x', items: [{ review_id: 99, label: 'positif', score: 1 }, { review_id: 1, label: 'netral', score: 0.5 }] });
  assert.equal((await sentimentReviews(ULASAN)).size, 0);
});

const cookie = `${COOKIE_NAME}=${jwt.sign({ sub: '7', username: 'nabila' }, process.env.JWT_SECRET)}`;

test('GET /admin/reviews: label sentimen ikut, null untuk tanpa komentar', async () => {
  const body = await (await fetchAsli(base, { headers: { cookie } })).json();
  assert.deepEqual(body.reviews.map((r) => r.sentiment?.label ?? null), ['positif', 'negatif', null]);
});

test('GET /admin/reviews: AI gagal -> tetap 200, sentiment null', async () => {
  reply = () => ({ ok: false, status: 503, json: async () => ({}) });
  const res = await fetchAsli(base, { headers: { cookie } });
  assert.equal(res.status, 200);
  assert.deepEqual((await res.json()).reviews.map((r) => r.sentiment), [null, null, null]);
});

test('GET /admin/reviews tanpa sesi admin: 401, AI tidak dipanggil', async () => {
  assert.equal((await fetchAsli(base)).status, 401);
  assert.equal(calls.length, 0);
});
