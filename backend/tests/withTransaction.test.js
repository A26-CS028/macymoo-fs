const { test } = require('node:test');
const assert = require('node:assert/strict');

let log;
let released;
let rollbackGagal;
const client = {
  query: async (sql) => {
    log.push(sql);
    if (sql === 'ROLLBACK' && rollbackGagal) throw new Error('koneksi putus');
    return { rows: [] };
  },
  release: (err) => { released = err ?? false; },
};
const pool = { connect: async () => client };
require.cache[require.resolve('../src/db/pool')] = { id: 'p', filename: 'p', loaded: true, exports: pool };

const withTransaction = require('../src/db/withTransaction');

const ulang = () => { log = []; released = undefined; rollbackGagal = false; };

test('withTransaction: COMMIT setelah fn selesai dan mengembalikan hasilnya', async () => {
  ulang();
  const hasil = await withTransaction(async (c) => { await c.query('UPDATE x'); return 42; });
  assert.equal(hasil, 42);
  assert.deepEqual(log, ['BEGIN', 'UPDATE x', 'COMMIT']);
  assert.equal(released, false);
});

test('withTransaction: galat dari fn memicu ROLLBACK, bukan COMMIT, dan galat diteruskan', async () => {
  ulang();
  await assert.rejects(withTransaction(async () => { throw new Error('gagal'); }), /gagal/);
  assert.deepEqual(log, ['BEGIN', 'ROLLBACK']);
  assert.equal(released, false);
});

test('withTransaction: ROLLBACK gagal membuat koneksi dibuang dari pool', async () => {
  ulang();
  rollbackGagal = true;
  await assert.rejects(withTransaction(async () => { throw new Error('gagal'); }), /gagal/);
  assert.match(released.message, /koneksi putus/);
});
