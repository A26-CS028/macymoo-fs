// Susun pesan WA per paragraf (sama dengan pesanWa di backend services/waLink.js): tiap elemen satu
// paragraf dengan baris kosong di antaranya; elemen berupa array = baris-baris dalam satu paragraf.
// Nilai kosong (null, '', false, array kosong) dilewati.
export function pesanWa(...paragraf) {
  return paragraf
    .map((p) => (Array.isArray(p) ? p.filter(Boolean).join('\n') : p))
    .filter(Boolean)
    .join('\n\n')
}

// Link wa.me ke nomor dari waLink server (teks lamanya dibuang) dengan teks baru
export const waDengan = (waLink, teks) => `${waLink.split('?')[0]}?text=${encodeURIComponent(teks)}`
