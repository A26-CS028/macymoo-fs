const jwt = require('jsonwebtoken');
const pool = require('../db/pool');
const { jwtSecret } = require('../config/env');
const { httpError } = require('./errorHandler');

const COOKIE_NAME = 'macymoo_admin';
const SESSION_MS = 7 * 24 * 60 * 60 * 1000; // 7 hari

// secure mengikuti protokol (https di Vercel, http di localhost); trust proxy sudah dipasang di app.js
const cookieOptions = (req) => ({ httpOnly: true, sameSite: 'lax', secure: req.secure, path: '/' });

// Buat sesi baru (login, atau setelah ganti kata sandi supaya perangkat ini tetap masuk)
function setSession(req, res, admin) {
  const token = jwt.sign({ sub: String(admin.id), username: admin.username }, jwtSecret, {
    algorithm: 'HS256',
    expiresIn: '7d',
  });
  res.cookie(COOKIE_NAME, token, { ...cookieOptions(req), maxAge: SESSION_MS });
}
const unauthorized = () => httpError(401, 'UNAUTHORIZED', 'Sesi tidak valid. Silakan masuk lagi.');

// Lindungi semua route admin: cookie JWT wajib sah DAN akun admin masih ada.
// Tanpa cek database, admin yang sudah dihapus tetap bisa masuk sampai token kedaluwarsa (7 hari).
// Token yang dibuat sebelum kata sandi terakhir diganti juga ditolak (keluar dari semua perangkat lain).
async function requireAdmin(req, res, next) {
  let payload;
  try {
    payload = jwt.verify(req.cookies?.[COOKIE_NAME] || '', jwtSecret, { algorithms: ['HS256'] });
  } catch {
    return next(unauthorized());
  }
  try {
    const { rows } = await pool.query(
      'SELECT id, username, password_changed_at FROM admin_users WHERE id = $1',
      [Number(payload.sub)]
    );
    const admin = rows[0];
    if (!admin) return next(unauthorized());
    if (admin.password_changed_at && !(payload.iat >= Math.floor(new Date(admin.password_changed_at).getTime() / 1000))) {
      return next(unauthorized());
    }
    req.admin = { id: admin.id, username: admin.username };
    next();
  } catch (err) {
    next(err);
  }
}

module.exports = { COOKIE_NAME, cookieOptions, setSession, requireAdmin };
