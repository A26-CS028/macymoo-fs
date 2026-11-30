const express = require('express');
const bcrypt = require('bcryptjs');
const pool = require('../../db/pool');
const env = require('../../config/env');
const validate = require('../../middleware/validate');
const rateLimit = require('../../middleware/rateLimit');
const { requireAdmin, setSession } = require('../../middleware/auth');
const { httpError } = require('../../middleware/errorHandler');
const { gantiUsername, gantiSandi, mintaKodeEmail, verifikasiEmail } = require('../../validators/account');
const { terbitkanKode, pakaiKode } = require('../../services/adminCodes');
const { kirimEmail } = require('../../services/mailer');

// Akun admin yang sedang masuk: username, kata sandi, dan email untuk lupa kata sandi.
// Setiap perubahan wajib kata sandi saat ini. Salah kata sandi dijawab 400, bukan 401,
// karena 401 membuat dasbor mengira sesi habis lalu kembali ke halaman login.
const router = express.Router();
router.use(requireAdmin);

const batasAkun = rateLimit({ name: 'akun', max: 10, windowMs: 15 * 60 * 1000 });
const UNIK = '23505'; // unique_violation Postgres

async function cekSandi(adminId, sandi) {
  const { rows } = await pool.query('SELECT password_hash FROM admin_users WHERE id = $1', [adminId]);
  if (!rows[0] || !(await bcrypt.compare(sandi, rows[0].password_hash))) {
    throw httpError(400, 'WRONG_PASSWORD', 'Kata sandi saat ini salah', [
      { field: 'current_password', message: 'Kata sandi saat ini salah' },
    ]);
  }
}

router.get('/', async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT id, username, email FROM admin_users WHERE id = $1', [req.admin.id]);
    res.json({ ...rows[0], email_ready: env.mailMode !== 'off' });
  } catch (err) {
    next(err);
  }
});

router.patch('/username', batasAkun, validate(gantiUsername), async (req, res, next) => {
  try {
    await cekSandi(req.admin.id, req.body.current_password);
    const { rows } = await pool.query('UPDATE admin_users SET username = $1 WHERE id = $2 RETURNING id, username', [req.body.username, req.admin.id]);
    res.json(rows[0]);
  } catch (err) {
    if (err.code === UNIK) return next(httpError(409, 'USERNAME_TAKEN', 'Username sudah dipakai admin lain'));
    next(err);
  }
});

// Ganti kata sandi: sesi lain keluar (password_changed_at), perangkat ini diberi sesi baru.
router.patch('/password', batasAkun, validate(gantiSandi), async (req, res, next) => {
  try {
    await cekSandi(req.admin.id, req.body.current_password);
    const hash = await bcrypt.hash(req.body.new_password, 12);
    await pool.query('UPDATE admin_users SET password_hash = $1, password_changed_at = $2 WHERE id = $3', [hash, new Date(), req.admin.id]);
    // Kode reset yang masih aktif tidak boleh dipakai untuk menimpa kata sandi baru ini
    await pool.query("UPDATE admin_codes SET used_at = now() WHERE admin_id = $1 AND purpose = 'reset_password' AND used_at IS NULL", [req.admin.id]);
    setSession(req, res, req.admin);
    res.json({ message: 'Kata sandi diganti. Perangkat lain perlu masuk lagi.' });
  } catch (err) {
    next(err);
  }
});

// Email langkah 1: kirim kode ke alamat baru. Email baru disimpan setelah kodenya dimasukkan.
router.post('/email', batasAkun, validate(mintaKodeEmail), async (req, res, next) => {
  try {
    await cekSandi(req.admin.id, req.body.current_password);
    const { email } = req.body;
    const dipakai = await pool.query('SELECT 1 FROM admin_users WHERE lower(email) = $1 AND id <> $2', [email, req.admin.id]);
    if (dipakai.rows[0]) throw httpError(409, 'EMAIL_TAKEN', 'Email sudah dipakai admin lain');
    const kode = await terbitkanKode(pool, { adminId: req.admin.id, purpose: 'verify_email', email });
    await kirimEmail({
      to: email,
      subject: `Kode verifikasi email Macyourmoo: ${kode}`,
      text: [
        `Kode untuk memasang email ini di akun dasbor Macyourmoo (${req.admin.username}): ${kode}`,
        '',
        'Kode berlaku 15 menit. Email ini nanti dipakai bila kamu lupa kata sandi.',
        'Bila kamu tidak merasa memintanya, abaikan email ini.',
      ].join('\n'),
    });
    res.status(202).json({ sent_to: email });
  } catch (err) {
    next(err);
  }
});

// Email langkah 2: kode benar -> email tersimpan dan terverifikasi
router.post('/email/verify', batasAkun, validate(verifikasiEmail), async (req, res, next) => {
  try {
    const email = await pakaiKode(pool, { adminId: req.admin.id, purpose: 'verify_email', kode: req.body.code });
    const { rows } = await pool.query(
      'UPDATE admin_users SET email = $1, email_verified_at = now() WHERE id = $2 RETURNING id, username, email',
      [email, req.admin.id]
    );
    res.json(rows[0]);
  } catch (err) {
    if (err.code === UNIK) return next(httpError(409, 'EMAIL_TAKEN', 'Email sudah dipakai admin lain'));
    next(err);
  }
});

module.exports = router;
