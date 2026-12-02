// Mode email (config/env.js + services/mailer.js). Tiap kasus di proses Node terpisah karena env dibaca saat require.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const path = require('node:path');

const DASAR = {
  JWT_SECRET: 'rahasia-uji-minimal-32-karakter-xx',
  DATABASE_URL: 'postgres://uji@localhost/uji',
  TURNSTILE_SECRET_KEY: 'rahasia-uji',
  FRONTEND_ORIGIN: 'http://localhost:5173',
};
const SKRIP = `
  const env = require('./src/config/env');
  const { kirimEmail } = require('./src/services/mailer');
  kirimEmail({ to: 'a@contoh.id', subject: 'Kode: 123456', text: 'isi' })
    .then(() => console.log(JSON.stringify({ mode: env.mailMode, from: env.mailFrom, ok: true })))
    .catch((e) => console.log(JSON.stringify({ mode: env.mailMode, from: env.mailFrom, status: e.status, code: e.code })));
`;
function jalankan(tambahan) {
  const env = { ...process.env, ...DASAR, ...tambahan };
  for (const k of Object.keys(tambahan)) if (tambahan[k] === undefined) delete env[k];
  const out = execFileSync(process.execPath, ['-e', SKRIP], { cwd: path.join(__dirname, '..'), env, encoding: 'utf8' });
  return JSON.parse(out.trim().split('\n').at(-1));
}

test('lokal tanpa SMTP: mode log, email dicetak ke log', () => {
  const r = jalankan({ VERCEL: undefined, SMTP_USER: undefined, SMTP_PASS: undefined });
  assert.equal(r.mode, 'log');
  assert.equal(r.ok, true);
});

test('Vercel tanpa SMTP: mode off, kirim ditolak 503 (kode tidak masuk log production)', () => {
  const r = jalankan({ VERCEL: '1', SMTP_USER: undefined, SMTP_PASS: undefined });
  assert.equal(r.mode, 'off');
  assert.equal(r.status, 503);
  assert.equal(r.code, 'EMAIL_UNAVAILABLE');
});

test('SMTP terisi: mode smtp, pengirim default memakai SMTP_USER', () => {
  // Hanya cek konfigurasi; pengiriman asli tidak dijalankan di tes
  const out = execFileSync(process.execPath, ['-e', "const e=require('./src/config/env');console.log(JSON.stringify({m:e.mailMode,f:e.mailFrom}))"], {
    cwd: path.join(__dirname, '..'),
    env: { ...process.env, ...DASAR, VERCEL: '1', SMTP_USER: 'macyourmoo@gmail.com', SMTP_PASS: 'abcd efgh ijkl mnop' },
    encoding: 'utf8',
  });
  assert.deepEqual(JSON.parse(out.trim()), { m: 'smtp', f: 'Macyourmoo <macyourmoo@gmail.com>' });
});
