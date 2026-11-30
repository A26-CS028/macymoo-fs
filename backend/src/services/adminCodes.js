const crypto = require('crypto');
const { jwtSecret } = require('../config/env');
const { httpError } = require('../middleware/errorHandler');

// Kode 6 digit untuk verifikasi email dan reset kata sandi admin (tabel admin_codes, migrasi 003).
// Yang disimpan hanya HMAC kode dengan JWT_SECRET: bila isi database bocor, kode tidak bisa ditebak
// tanpa secret. Kode berlaku 15 menit, sekali pakai, dan gugur setelah 5 kali salah.
const BERLAKU_MS = 15 * 60 * 1000;
const MAKS_SALAH = 5;

const hashKode = (kode) => crypto.createHmac('sha256', jwtSecret).update(`admin-code:${kode}`).digest('hex');
const buatKode = () => String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
const samaHash = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

const kodeSalah = () => httpError(400, 'INVALID_CODE', 'Kode salah atau sudah tidak berlaku. Minta kode baru bila perlu.');

// Kode lama untuk tujuan yang sama langsung gugur, jadi hanya kode terbaru di email yang berlaku.
async function terbitkanKode(db, { adminId, purpose, email }) {
  const kode = buatKode();
  await db.query('UPDATE admin_codes SET used_at = now() WHERE admin_id = $1 AND purpose = $2 AND used_at IS NULL', [adminId, purpose]);
  await db.query(
    'INSERT INTO admin_codes (admin_id, purpose, email, code_hash, expires_at) VALUES ($1, $2, $3, $4, $5)',
    [adminId, purpose, email, hashKode(kode), new Date(Date.now() + BERLAKU_MS)]
  );
  return kode;
}

// Cocokkan kode dengan kode aktif terbaru. Mengembalikan email tujuan kode; selain itu melempar INVALID_CODE.
// Percobaan dihitung lebih dulu secara atomik, jadi permintaan paralel tidak bisa melewati batas 5 kali salah.
async function pakaiKode(db, { adminId, purpose, kode }) {
  const { rows } = await db.query(
    `UPDATE admin_codes SET attempts = attempts + 1
     WHERE id = (SELECT id FROM admin_codes WHERE admin_id = $1 AND purpose = $2 AND used_at IS NULL ORDER BY id DESC LIMIT 1)
       AND attempts < $3 AND expires_at > now()
     RETURNING id, email, code_hash`,
    [adminId, purpose, MAKS_SALAH]
  );
  const baris = rows[0];
  if (!baris || !samaHash(baris.code_hash, hashKode(kode))) throw kodeSalah();
  const pakai = await db.query('UPDATE admin_codes SET used_at = now() WHERE id = $1 AND used_at IS NULL RETURNING id', [baris.id]);
  if (!pakai.rows[0]) throw kodeSalah(); // sudah dipakai oleh permintaan lain
  return baris.email;
}

module.exports = { terbitkanKode, pakaiKode, hashKode, buatKode, kodeSalah, BERLAKU_MS, MAKS_SALAH };
