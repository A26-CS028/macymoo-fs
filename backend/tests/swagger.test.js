const test = require('node:test');
const assert = require('node:assert');

// Env palsu, harus diisi sebelum app dimuat (config/env.js menolak start kalau kosong).
// Tes ini hanya membuka /api-docs/, tidak menyentuh database.
process.env.DATABASE_URL = 'postgres://tes:tes@localhost:5432/tes';
process.env.JWT_SECRET = 'rahasia-uji-yang-panjangnya-lebih-dari-32-karakter';
process.env.FRONTEND_ORIGIN = 'http://localhost:5173';
process.env.TURNSTILE_SECRET_KEY = '1x0000000000000000000000000000000AA';

const app = require('../src/app');

test('GET /api-docs/ mengembalikan 200', async () => {
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  try {
    const res = await fetch(`http://localhost:${server.address().port}/api-docs/`);
    assert.strictEqual(res.status, 200);
  } finally {
    server.close();
  }
});
