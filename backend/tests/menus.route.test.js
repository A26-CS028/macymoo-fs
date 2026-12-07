const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'rahasia-uji-minimal-32-karakter-xx';
process.env.DATABASE_URL = 'postgres://uji@localhost/uji';
process.env.TURNSTILE_SECRET_KEY = 'rahasia-uji';
process.env.FRONTEND_ORIGIN = 'http://localhost:5173';

// Pool palsu: tabel menus di memori, meniru query hapus dan daftar menu; admin 7 selalu ada.
const menus = [
  { id: 1, name: 'Mackster', description: null, price: 35000, photo_url: null, is_available: true, is_core: true, deleted_at: null },
  { id: 5, name: 'Tes', description: null, price: 50000, photo_url: null, is_available: false, is_core: false, deleted_at: null },
];
const pool = {
  query: async (sql, p = []) => {
    if (sql.includes('admin_users')) return { rows: [{ id: 7, username: 'nabila' }] };
    if (sql.includes('UPDATE menus SET deleted_at')) {
      const m = menus.find((x) => x.id === p[0] && !x.deleted_at && !x.is_core);
      if (m) Object.assign(m, { deleted_at: 'now', is_available: false });
      return { rows: m ? [{ id: m.id }] : [], rowCount: m ? 1 : 0 };
    }
    if (sql.startsWith('SELECT 1 FROM menus')) return { rows: [], rowCount: menus.filter((x) => x.id === p[0] && !x.deleted_at).length };
    if (sql.includes('FROM menu_options')) return { rows: [], rowCount: 0 };
    if (sql.includes('FROM menus')) {
      const rows = menus.filter((x) => !sql.includes('deleted_at IS NULL') || !x.deleted_at);
      return { rows, rowCount: rows.length };
    }
    throw new Error(`query tak dikenal: ${sql}`);
  },
};
require.cache[require.resolve('../src/db/pool')] = { id: 'p', filename: 'p', loaded: true, exports: pool };

const app = require('../src/app');
const { COOKIE_NAME } = require('../src/middleware/auth');

let server, base;
before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api/v1/admin/menus`;
});
after(() => server.close());

const cookie = `${COOKIE_NAME}=${jwt.sign({ sub: '7', username: 'nabila' }, process.env.JWT_SECRET)}`;
const call = (method, path = '', admin = true) =>
  fetch(`${base}${path}`, { method, headers: { ...(admin ? { cookie } : {}) } });

test('DELETE tanpa sesi admin -> 401', async () => {
  assert.equal((await call('DELETE', '/5', false)).status, 401);
});

test('menu bawaan tidak bisa dihapus: 409 MENU_BAWAAN, data tetap', async () => {
  const res = await call('DELETE', '/1');
  assert.equal(res.status, 409);
  assert.equal((await res.json()).error.code, 'MENU_BAWAAN');
  assert.equal(menus[0].deleted_at, null);
});

test('id tidak sah atau tidak ada -> 404', async () => {
  assert.equal((await call('DELETE', '/999')).status, 404);
  assert.equal((await call('DELETE', '/abc')).status, 404);
});

test('GET admin memuat is_core; menu tambahan yang dihapus hilang dari daftar', async () => {
  const sebelum = (await (await call('GET')).json()).menus;
  assert.deepEqual(sebelum.map((m) => m.id), [1, 5]);
  assert.equal(sebelum[0].is_core, true);
  assert.equal(sebelum[1].is_core, false);

  assert.equal((await call('DELETE', '/5')).status, 204);
  const sesudah = (await (await call('GET')).json()).menus;
  assert.deepEqual(sesudah.map((m) => m.id), [1]);
  assert.equal(menus[1].is_available, false);

  // hapus kedua kali: sudah tidak ada
  assert.equal((await call('DELETE', '/5')).status, 404);
});
