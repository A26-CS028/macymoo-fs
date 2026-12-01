// null bila nomor belum diisi; frontend menyembunyikan tombol Kabari Macyourmoo.
function waLink(number, text) {
  if (!number) return null;
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

// "<label>:" lalu link https://.../s/<token> di baris berikutnya, untuk pesan WA ke/dari pembeli;
// kosong bila FRONTEND_ORIGIN belum diisi.
// config/env dimuat saat dipanggil: tes route publik (contact, orderStatus) memuat file ini tanpa env lengkap.
function statusLink(token, label = 'Status pesanan') {
  const base = (require('../config/env').frontendOrigin || '').replace(/\/$/, '');
  return base && token ? `${label}:\n${base}/s/${token}` : '';
}

// Susun pesan WA per paragraf: tiap elemen satu paragraf (baris kosong di antaranya); elemen berupa array
// = baris-baris dalam satu paragraf. Nilai kosong (null, '', array kosong) dilewati.
function pesanWa(...paragraf) {
  return paragraf
    .map((p) => (Array.isArray(p) ? p.filter(Boolean).join('\n') : p))
    .filter(Boolean)
    .join('\n\n');
}

module.exports = { waLink, statusLink, pesanWa };
