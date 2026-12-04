// Cek asal pada permintaan admin yang mengubah data. Tanpa database: lolos cek asal = 401 (belum login).
const { test, before, after } = require('node:test');
const assert = require('node:assert');

process.env.JWT_SECRET = 'rahasia-uji-minimal-32-karakter-xx';
process.env.DATABASE_URL = 'postgres://uji@localhost/uji';
process.env.TURNSTILE_SECRET_KEY = 'rahasia-uji';
process.env.FRONTEND_ORIGIN = 'http://localhost:5173/'; // garis miring di ujung tidak boleh mengunci dasbor
const pool = require('../src/db/pool');
pool.query = async () => ({ rows: [], rowCount: 0 });

const app = require('../src/app');
let server;
let base;
before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
});
after(() => server.close());

const status = async (path, method, headers = {}) => (await fetch(base + path, { method, headers })).status;

test('POST/PUT/PATCH/DELETE admin dari situs lain ditolak 403', async () => {
  const asing = [
    { Origin: 'https://jahat.example' },
    { Origin: 'null' },
    { Origin: 'https://jahat.example', 'Sec-Fetch-Site': 'cross-site' },
    { 'Sec-Fetch-Site': 'cross-site' },
    { 'Sec-Fetch-Site': 'same-site' },
  ];
  for (const h of asing) assert.equal(await status('/admin/complaints/1', 'DELETE', h), 403, JSON.stringify(h));
  for (const [path, method] of [['/auth/login', 'POST'], ['/admin/settings', 'PUT'], ['/admin/reviews/1', 'PATCH']]) {
    assert.equal(await status(path, method, asing[0]), 403, `${method} ${path}`);
  }
});

test('dari dasbor, alias same-origin, atau tanpa header asal tetap lewat; GET tidak dicek', async () => {
  const sah = [
    { Origin: 'http://localhost:5173' },
    { Origin: 'https://alias.vercel.app', 'Sec-Fetch-Site': 'same-origin' },
    {},
  ];
  for (const h of sah) assert.equal(await status('/admin/complaints/1', 'DELETE', h), 401, JSON.stringify(h));
  assert.equal(await status('/admin/complaints', 'GET', { Origin: 'https://jahat.example' }), 401);
});
