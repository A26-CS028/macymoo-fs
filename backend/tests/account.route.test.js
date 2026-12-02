// Akun admin: ganti kata sandi/username, verifikasi email, lupa kata sandi. Database dan email tiruan.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'rahasia-uji-minimal-32-karakter-xx';
process.env.DATABASE_URL = 'postgres://uji@localhost/uji';
process.env.TURNSTILE_SECRET_KEY = 'rahasia-uji';
process.env.FRONTEND_ORIGIN = 'http://localhost:5173';
delete process.env.VERCEL;

const SANDI = 'sandi-lama-123';
const db = {
  admins: [
    { id: 7, username: 'nabila', password_hash: bcrypt.hashSync(SANDI, 4), email: null, email_verified_at: null, password_changed_at: null },
    { id: 8, username: 'rama-dev', password_hash: bcrypt.hashSync('sandi-rama-123', 4), email: 'rama@contoh.id', email_verified_at: new Date(), password_changed_at: null },
  ],
  codes: [],
};
const unik = () => Object.assign(new Error('unik'), { code: '23505' });
const byId = (id) => db.admins.find((a) => a.id === Number(id));
const byEmail = (e) => db.admins.find((a) => a.email && a.email.toLowerCase() === e && a.email_verified_at);

// Pool palsu: meniru tepat query yang dipakai route akun dan auth
const log = [];
const pool = {
  query: async (sql, p = []) => {
    const q = sql.replace(/\s+/g, ' ');
    log.push(q);
    if (q.includes('INTO rate_limits')) return { rows: [{ hits: 1 }] };
    if (q.startsWith('SELECT id, username, password_changed_at FROM admin_users')) return { rows: byId(p[0]) ? [byId(p[0])] : [] };
    if (q.startsWith('SELECT id, username, password_hash FROM admin_users WHERE username')) return { rows: db.admins.filter((a) => a.username === p[0]) };
    if (q.startsWith('SELECT password_hash FROM admin_users')) return { rows: [byId(p[0])] };
    if (q.startsWith('SELECT id, username, email FROM admin_users')) { const a = byId(p[0]); return { rows: [{ id: a.id, username: a.username, email: a.email }] }; }
    if (q.startsWith('SELECT 1 FROM admin_users WHERE lower(email)')) return { rows: db.admins.filter((a) => a.email?.toLowerCase() === p[0] && a.id !== p[1]) };
    if (q.startsWith('SELECT id, email FROM admin_users') || q.startsWith('SELECT id FROM admin_users WHERE lower(email)')) return { rows: byEmail(p[0]) ? [byEmail(p[0])] : [] };
    if (q.startsWith('UPDATE admin_users SET username')) {
      if (db.admins.some((a) => a.username === p[0] && a.id !== p[1])) throw unik();
      const a = byId(p[1]); a.username = p[0]; return { rows: [{ id: a.id, username: a.username }] };
    }
    if (q.startsWith('UPDATE admin_users SET password_hash')) { Object.assign(byId(p[2]), { password_hash: p[0], password_changed_at: p[1] }); return { rows: [] }; }
    if (q.startsWith('UPDATE admin_users SET email')) {
      if (db.admins.some((a) => a.email === p[0] && a.id !== p[1])) throw unik();
      const a = byId(p[1]); Object.assign(a, { email: p[0], email_verified_at: new Date() }); return { rows: [{ id: a.id, username: a.username, email: a.email }] };
    }
    if (q.startsWith('UPDATE admin_codes SET used_at = now() WHERE admin_id')) {
      const purpose = p[1] ?? 'reset_password';
      db.codes.filter((c) => c.admin_id === p[0] && c.purpose === purpose && !c.used_at).forEach((c) => { c.used_at = new Date(); });
      return { rows: [] };
    }
    if (q.startsWith('INSERT INTO admin_codes')) {
      db.codes.push({ id: db.codes.length + 1, admin_id: p[0], purpose: p[1], email: p[2], code_hash: p[3], expires_at: p[4], attempts: 0, used_at: null });
      return { rows: [] };
    }
    if (q.startsWith('UPDATE admin_codes SET attempts')) {
      const c = db.codes.filter((x) => x.admin_id === p[0] && x.purpose === p[1] && !x.used_at).at(-1);
      if (!c || c.attempts >= p[2] || c.expires_at <= new Date()) return { rows: [] };
      c.attempts += 1;
      return { rows: [{ id: c.id, email: c.email, code_hash: c.code_hash }] };
    }
    if (q.startsWith('UPDATE admin_codes SET used_at = now() WHERE id')) {
      const c = db.codes.find((x) => x.id === p[0] && !x.used_at);
      if (c) c.used_at = new Date();
      return { rows: c ? [{ id: c.id }] : [] };
    }
    throw new Error(`query tidak dikenal: ${q}`);
  },
};
const palsu = (path, exports) => { require.cache[require.resolve(path)] = { id: path, filename: path, loaded: true, exports }; };
palsu('../src/db/pool', pool);
const terkirim = [];
// Perilaku kirim bisa diganti per tes (lambat, gagal); bawaan: langsung terkirim
let kirimPalsu = null;
palsu('../src/services/mailer', { kirimEmail: async (m) => { terkirim.push(m); if (kirimPalsu) await kirimPalsu(m); } });
palsu('../src/middleware/turnstile', (req, res, next) => next());

const app = require('../src/app');
const { COOKIE_NAME } = require('../src/middleware/auth');

let server, base;
before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  base = `http://127.0.0.1:${server.address().port}/api/v1`;
});
after(() => server.close());

// Token dibuat 10 detik lalu, supaya bisa dibandingkan dengan password_changed_at
const sesi = (id = 7) => `${COOKIE_NAME}=${jwt.sign({ sub: String(id), username: 'x', iat: Math.floor(Date.now() / 1000) - 10 }, process.env.JWT_SECRET)}`;
const call = (method, path, body, cookie = sesi()) =>
  fetch(base + path, { method, headers: { 'content-type': 'application/json', ...(cookie ? { cookie } : {}) }, body: body && JSON.stringify(body) });
const kodeDari = (m) => m.subject.match(/(\d{6})$/)[1];

test('tanpa sesi: semua endpoint akun 401', async () => {
  assert.equal((await call('GET', '/admin/account', undefined, null)).status, 401);
  assert.equal((await call('PATCH', '/admin/account/password', {}, null)).status, 401);
});

test('GET akun: username dan email', async () => {
  const j = await (await call('GET', '/admin/account')).json();
  assert.equal(j.username, 'nabila');
  assert.equal(j.email, null);
  assert.equal(j.email_ready, true);
});

test('kata sandi saat ini salah -> 400 WRONG_PASSWORD (bukan 401 supaya tidak dikeluarkan)', async () => {
  const r = await call('PATCH', '/admin/account/password', { current_password: 'salah-salah-1', new_password: 'sandi-baru-456' });
  assert.equal(r.status, 400);
  assert.equal((await r.json()).error.code, 'WRONG_PASSWORD');
});

test('kata sandi baru: minimal 10 karakter dan harus beda', async () => {
  assert.equal((await call('PATCH', '/admin/account/password', { current_password: SANDI, new_password: 'pendek' })).status, 400);
  assert.equal((await call('PATCH', '/admin/account/password', { current_password: SANDI, new_password: SANDI })).status, 400);
});

test('username: dipakai admin lain 409, format salah 400, valid 200', async () => {
  assert.equal((await call('PATCH', '/admin/account/username', { username: 'rama-dev', current_password: SANDI })).status, 409);
  assert.equal((await call('PATCH', '/admin/account/username', { username: 'ada spasi', current_password: SANDI })).status, 400);
  const r = await call('PATCH', '/admin/account/username', { username: 'macyourmoo', current_password: SANDI });
  assert.equal(r.status, 200);
  assert.equal((await r.json()).username, 'macyourmoo');
});

test('email: kode ke alamat baru, salah 400, benar tersimpan, kode tidak bisa dipakai ulang', async () => {
  assert.equal((await call('POST', '/admin/account/email', { email: 'rama@contoh.id', current_password: SANDI })).status, 409);
  const r = await call('POST', '/admin/account/email', { email: 'Macyourmoo@Gmail.com', current_password: SANDI });
  assert.equal(r.status, 202);
  const m = terkirim.at(-1);
  assert.equal(m.to, 'macyourmoo@gmail.com');
  const kode = kodeDari(m);
  assert.equal(byId(7).email, null); // belum tersimpan sebelum diverifikasi
  const salah = kode === '000000' ? '111111' : '000000';
  assert.equal((await call('POST', '/admin/account/email/verify', { code: salah })).status, 400);
  const ok = await call('POST', '/admin/account/email/verify', { code: kode });
  assert.equal(ok.status, 200);
  assert.equal((await ok.json()).email, 'macyourmoo@gmail.com');
  assert.equal((await call('POST', '/admin/account/email/verify', { code: kode })).status, 400);
});

test('kode gugur setelah 5 kali salah, walau kode benar dimasukkan sesudahnya', async () => {
  await call('POST', '/admin/account/email', { email: 'lain@contoh.id', current_password: SANDI });
  const kode = kodeDari(terkirim.at(-1));
  const salah = kode === '000000' ? '111111' : '000000';
  for (let i = 0; i < 5; i++) await call('POST', '/admin/account/email/verify', { code: salah });
  assert.equal((await call('POST', '/admin/account/email/verify', { code: kode })).status, 400);
  assert.equal(byId(7).email, 'macyourmoo@gmail.com');
});

test('kode kedaluwarsa ditolak', async () => {
  await call('POST', '/admin/account/email', { email: 'lain@contoh.id', current_password: SANDI });
  const kode = kodeDari(terkirim.at(-1));
  db.codes.at(-1).expires_at = new Date(Date.now() - 1000);
  assert.equal((await call('POST', '/admin/account/email/verify', { code: kode })).status, 400);
});

test('lupa kata sandi: jawaban sama untuk email tidak terdaftar, tanpa email terkirim', async () => {
  const n = terkirim.length;
  const r = await call('POST', '/auth/forgot-password', { email: 'tidak-ada@contoh.id', turnstile_token: 'x' }, null);
  assert.equal(r.status, 202);
  assert.match((await r.json()).message, /Jika email terdaftar/);
  assert.equal(terkirim.length, n);
});

// Lama dan isi jawaban lupa kata sandi tidak boleh membedakan email admin dari email lain
async function lupa(email) {
  const mulai = Date.now();
  const r = await call('POST', '/auth/forgot-password', { email, turnstile_token: 'x' }, null);
  return { status: r.status, message: (await r.json()).message, ms: Date.now() - mulai };
}
const ms = (x) => assert.ok(x >= 4900 && x < 6500, `lama jawaban ${x} ms`);

test('lupa kata sandi: email lambat terkirim, jawaban tetap sama dan tepat waktu', async () => {
  kirimPalsu = () => new Promise((r) => setTimeout(r, 8000).unref());
  try {
    const [admin, lain] = await Promise.all([lupa('rama@contoh.id'), lupa('tidak-ada@contoh.id')]);
    assert.deepEqual([admin.status, admin.message], [lain.status, lain.message]);
    assert.equal(admin.status, 202);
    ms(admin.ms);
    ms(lain.ms);
  } finally {
    kirimPalsu = null;
  }
});

test('lupa kata sandi: email gagal terkirim, jawaban tetap 202 seperti email lain', async () => {
  kirimPalsu = async () => { throw Object.assign(new Error('gagal'), { status: 503, code: 'EMAIL_UNAVAILABLE' }); };
  try {
    const admin = await lupa('rama@contoh.id');
    const lain = await lupa('tidak-ada@contoh.id');
    assert.deepEqual([admin.status, admin.message], [lain.status, lain.message]);
    assert.equal(admin.status, 202);
    ms(admin.ms);
  } finally {
    kirimPalsu = null;
  }
});

test('lupa kata sandi: kode ke email terverifikasi, reset, sesi lama keluar, login dengan sandi baru', async () => {
  const r = await call('POST', '/auth/forgot-password', { email: 'MACYOURMOO@gmail.com', turnstile_token: 'x' }, null);
  assert.equal(r.status, 202);
  const m = terkirim.at(-1);
  assert.equal(m.to, 'macyourmoo@gmail.com');
  const kode = kodeDari(m);
  const salah = kode === '000000' ? '111111' : '000000';
  assert.equal((await call('POST', '/auth/reset-password', { email: 'macyourmoo@gmail.com', code: salah, new_password: 'sandi-baru-456' }, null)).status, 400);
  assert.equal((await call('POST', '/auth/reset-password', { email: 'tidak-ada@contoh.id', code: kode, new_password: 'sandi-baru-456' }, null)).status, 400);
  const ok = await call('POST', '/auth/reset-password', { email: 'macyourmoo@gmail.com', code: kode, new_password: 'sandi-baru-456' }, null);
  assert.equal(ok.status, 200);

  assert.equal((await call('GET', '/admin/account')).status, 401); // sesi sebelum reset ditolak
  const login = await call('POST', '/auth/login', { username: 'macyourmoo', password: 'sandi-baru-456' }, null);
  assert.equal(login.status, 200);
  const cookieBaru = login.headers.get('set-cookie').split(';')[0];
  assert.equal((await call('GET', '/admin/account', undefined, cookieBaru)).status, 200);
});

test('reset kata sandi: email tidak terdaftar tetap menjalankan query kode, jadi lama respons tidak membocorkan email admin', async () => {
  const mulai = log.length;
  const r = await call('POST', '/auth/reset-password', { email: 'tidak-ada@contoh.id', code: '123456', new_password: 'sandi-baru-456' }, null);
  assert.equal(r.status, 400);
  assert.ok(log.slice(mulai).some((q) => q.startsWith('UPDATE admin_codes SET attempts')));
});

test('ganti kata sandi: perangkat ini dapat sesi baru, sesi lain keluar, kode reset aktif gugur', async () => {
  await call('POST', '/auth/forgot-password', { email: 'rama@contoh.id', turnstile_token: 'x' }, null);
  const kodeReset = kodeDari(terkirim.at(-1));
  const r = await call('PATCH', '/admin/account/password', { current_password: 'sandi-rama-123', new_password: 'sandi-rama-baru-9' }, sesi(8));
  assert.equal(r.status, 200);
  const cookieBaru = r.headers.get('set-cookie').split(';')[0];
  assert.equal((await call('GET', '/admin/account', undefined, sesi(8))).status, 401);
  assert.equal((await call('GET', '/admin/account', undefined, cookieBaru)).status, 200);
  assert.equal((await call('POST', '/auth/reset-password', { email: 'rama@contoh.id', code: kodeReset, new_password: 'sandi-penyusup-1' }, null)).status, 400);
});
