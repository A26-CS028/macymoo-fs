// Cek asal permintaan, pelapis CSRF di samping cookie SameSite=Lax dan CORS.
const { frontendOrigin } = require('../config/env');
const { httpError } = require('./errorHandler');

const FRONTEND = (() => {
  try {
    return new URL(frontendOrigin).origin;
  } catch {
    return null;
  }
})();

// Untuk route admin yang mengubah data. Browser selalu mengirim Origin pada POST/PUT/PATCH/DELETE
// lintas situs, jadi permintaan tanpa Origin dan tanpa Sec-Fetch-Site bukan dari halaman situs lain.
// Sec-Fetch-Site same-origin diterima walau Origin berbeda: dasbor dibuka lewat alamat lain
// (alias atau preview Vercel) yang me-rewrite /api, dan header itu tidak bisa dipalsukan situs lain.
function adminOrigin(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const site = req.get('Sec-Fetch-Site');
  const origin = req.get('Origin');
  const lolos = site === 'same-origin' || (origin ? origin === FRONTEND : !site || site === 'none');
  if (!lolos) return next(httpError(403, 'CROSS_SITE_REQUEST', 'Permintaan dari situs lain ditolak'));
  next();
}

module.exports = { FRONTEND, adminOrigin };
