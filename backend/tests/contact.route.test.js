const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');

// Pool palsu: hanya menjawab query nomor WhatsApp di tabel settings.
let waNumber = null;
const pool = {
  query: async (sql) => {
    assert.match(sql, /key = 'wa_number'/);
    return { rows: waNumber === undefined ? [] : [{ value: waNumber }] };
  },
};
require.cache[require.resolve('../src/db/pool')] = { id: 'p', filename: 'p', loaded: true, exports: pool };

const router = require('../src/routes/public/contact');
let server, base;
before(() => {
  const app = express();
  app.use(router);
  server = app.listen(0);
  base = `http://127.0.0.1:${server.address().port}/contact`;
});
after(() => server.close());

test('nomor sudah diisi admin -> link wa.me dengan sapaan', async () => {
  waNumber = '6281234567890';
  const res = await fetch(base);
  assert.equal(res.status, 200);
  const { wa_link } = await res.json();
  assert.equal(wa_link, `https://wa.me/6281234567890?text=${encodeURIComponent('Halo Macyourmoo, saya mau tanya.')}`);
  assert.match(res.headers.get('cache-control'), /max-age=60/);
});

test('nomor belum diisi atau baris belum ada -> wa_link null', async () => {
  for (const v of [null, '', undefined]) {
    waNumber = v;
    const res = await fetch(base);
    assert.equal(res.status, 200);
    assert.deepEqual(await res.json(), { wa_link: null });
  }
});
