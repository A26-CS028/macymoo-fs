// null bila nomor belum diisi; frontend menyembunyikan tombol Kabari Macyourmoo.
function waLink(number, text) {
  if (!number) return null;
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

// " <label>: https://.../s/<token>" untuk pesan WA ke/dari pembeli; kosong bila FRONTEND_ORIGIN belum diisi.
// config/env dimuat saat dipanggil: tes route publik (contact, orderStatus) memuat file ini tanpa env lengkap.
function statusLink(token, label = 'Status pesanan') {
  const base = (require('../config/env').frontendOrigin || '').replace(/\/$/, '');
  return base && token ? ` ${label}: ${base}/s/${token}` : '';
}

module.exports = { waLink, statusLink };