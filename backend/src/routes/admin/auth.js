const express = require('express');
const Joi = require('joi');
const bcrypt = require('bcryptjs');
const pool = require('../../db/pool');
const env = require('../../config/env');
const validate = require('../../middleware/validate');
const rateLimit = require('../../middleware/rateLimit');
const verifyTurnstile = require('../../middleware/turnstile');
const { COOKIE_NAME, cookieOptions, setSession, requireAdmin } = require('../../middleware/auth');
const { httpError } = require('../../middleware/errorHandler');
const { lupaSandi, resetSandi } = require('../../validators/account');
const { terbitkanKode, pakaiKode, kodeSalah } = require('../../services/adminCodes');
const { kirimEmail } = require('../../services/mailer');

const router = express.Router();

// Dipakai saat username tidak ada, supaya waktu respons sama dan username terdaftar tidak bisa ditebak.
const DUMMY_HASH = '$2b$12$4UPla0b4TCWs6/DvWHaLLuffUFaAmm.LOegtklUJotv6XAtC15OBq';
// Lupa kata sandi dijawab setelah LUPA_MIN_MS, terdaftar atau tidak emailnya, supaya lama respons
// tidak membocorkan email admin. Login SMTP Gmail saja sudah 2-2,6 detik (diukur 1 Des 2026), jadi
// pengiriman ditunggu paling lama KIRIM_MAKS_MS; bila lebih lama, kiriman lanjut di belakang dan
// jawaban tetap tepat waktu. Gagal kirim juga dijawab sama (mailer sudah mencatat kode errornya).
const LUPA_MIN_MS = 5000;
const KIRIM_MAKS_MS = 4500;
const tunggu = (ms) => new Promise((r) => setTimeout(r, ms));

const loginSchema = Joi.object({
  username: Joi.string().trim().max(50).required(),
  password: Joi.string().max(200).required(),
});

router.post(
  '/login',
  rateLimit({ name: 'login', max: 5, windowMs: 15 * 60 * 1000 }),
  validate(loginSchema),
  async (req, res, next) => {
    try {
      const { username, password } = req.body;
      const { rows } = await pool.query(
        'SELECT id, username, password_hash FROM admin_users WHERE username = $1',
        [username]
      );
      const admin = rows[0];
      const valid = await bcrypt.compare(password, admin ? admin.password_hash : DUMMY_HASH);
      if (!admin || !valid) throw httpError(401, 'UNAUTHORIZED', 'Username atau kata sandi salah');

      setSession(req, res, admin);
      res.json({ id: admin.id, username: admin.username });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/logout', requireAdmin, (req, res) => {
  res.clearCookie(COOKIE_NAME, cookieOptions(req));
  res.status(204).end();
});

router.get('/me', requireAdmin, (req, res) => res.json(req.admin));

// Lupa kata sandi langkah 1: kirim kode 6 digit ke email admin yang sudah diverifikasi.
// Jawaban selalu sama, terdaftar atau tidak, supaya email admin tidak bisa ditebak.
router.post(
  '/forgot-password',
  rateLimit({ name: 'lupa-sandi', max: 5, windowMs: 15 * 60 * 1000 }),
  validate(lupaSandi),
  verifyTurnstile,
  async (req, res, next) => {
    const mulai = Date.now();
    try {
      if (env.mailMode === 'off') {
        throw httpError(503, 'EMAIL_UNAVAILABLE', 'Pengiriman email belum diatur. Hubungi tim pengembang.');
      }
      const { rows } = await pool.query(
        'SELECT id, email FROM admin_users WHERE lower(email) = $1 AND email_verified_at IS NOT NULL',
        [req.body.email]
      );
      if (rows[0]) {
        const kode = await terbitkanKode(pool, { adminId: rows[0].id, purpose: 'reset_password', email: rows[0].email });
        const kirim = kirimEmail({
          to: rows[0].email,
          subject: `Kode reset kata sandi Macyourmoo: ${kode}`,
          text: [
            `Kode untuk membuat kata sandi baru dasbor Macyourmoo: ${kode}`,
            '',
            'Kode berlaku 15 menit dan hanya bisa dipakai sekali.',
            'Bila kamu tidak meminta reset kata sandi, abaikan email ini; kata sandimu tidak berubah.',
          ].join('\n'),
        }).catch(() => {});
        await Promise.race([kirim, tunggu(KIRIM_MAKS_MS)]);
      }
      await tunggu(LUPA_MIN_MS - (Date.now() - mulai));
      res.status(202).json({ message: 'Jika email terdaftar, kode sudah dikirim. Cek kotak masuk dan folder spam.' });
    } catch (err) {
      next(err);
    }
  }
);

// Lupa kata sandi langkah 2: kode + kata sandi baru. Semua sesi lama ikut keluar; admin login ulang.
router.post(
  '/reset-password',
  rateLimit({ name: 'reset-sandi', max: 10, windowMs: 15 * 60 * 1000 }),
  validate(resetSandi),
  async (req, res, next) => {
    try {
      const { email, code, new_password } = req.body;
      const { rows } = await pool.query(
        'SELECT id FROM admin_users WHERE lower(email) = $1 AND email_verified_at IS NOT NULL',
        [email]
      );
      // Email tak terdaftar tetap lewat query kode (id 0 tidak cocok), supaya lama respons sama
      const tujuan = await pakaiKode(pool, { adminId: rows[0]?.id ?? 0, purpose: 'reset_password', kode: code });
      if (tujuan.toLowerCase() !== email) throw kodeSalah(); // email admin berubah setelah kode diminta

      const hash = await bcrypt.hash(new_password, 12);
      await pool.query('UPDATE admin_users SET password_hash = $1, password_changed_at = $2 WHERE id = $3', [hash, new Date(), rows[0].id]);
      res.json({ message: 'Kata sandi diganti. Silakan masuk dengan kata sandi baru.' });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
