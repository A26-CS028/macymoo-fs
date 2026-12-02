import { test } from 'node:test';
import assert from 'node:assert/strict';
import { toApiError } from './apiError.js';

globalThis.window = { location: { assign: (u) => { globalThis.pindah = u } } };

test('error kontrak: message, status, code, details, retryAfter dari respons Axios', () => {
  const err = toApiError({ response: { status: 429, headers: { 'retry-after': '120' },
    data: { error: { code: 'RATE_LIMITED', message: 'Terlalu banyak permintaan', details: [{ field: 'x', message: 'y' }] } } } }, '/moobot/chat');
  assert.equal(err.message, 'Terlalu banyak permintaan');
  assert.equal(err.status, 429);
  assert.equal(err.code, 'RATE_LIMITED');
  assert.deepEqual(err.details, [{ field: 'x', message: 'y' }]);
  assert.equal(err.retryAfter, 120);
});

test('respons bukan JSON: pesan cadangan dengan kode status', () => {
  const err = toApiError({ response: { status: 502, headers: {}, data: '<html>Bad gateway</html>' } }, '/menus');
  assert.equal(err.message, 'Permintaan gagal (502)');
  assert.equal(err.status, 502);
  assert.equal(err.retryAfter, null);
});

test('tanpa respons (jaringan putus): status kosong supaya komponen menampilkan pesan koneksi', () => {
  const err = toApiError({ code: 'ERR_NETWORK', message: 'Network Error' }, '/menus');
  assert.equal(err.status, undefined);
  assert.equal(err.message, 'Tidak bisa terhubung ke server');
});

test('401 di route admin kembali ke halaman login; 401 publik tidak', () => {
  globalThis.pindah = null;
  toApiError({ response: { status: 401, headers: {}, data: {} } }, '/reviews');
  assert.equal(globalThis.pindah, null);
  toApiError({ response: { status: 401, headers: {}, data: {} } }, '/admin/orders');
  assert.equal(globalThis.pindah, '/dapur');
});
