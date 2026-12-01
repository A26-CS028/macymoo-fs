import { addDays } from './date.js'

// Pesanan yang pernah dikirim dari perangkat ini, supaya pembeli bisa membuka halaman status lagi
// walau lupa menyalin link. Hanya di browser ini (localStorage); di perangkat lain pakai link dari WhatsApp.
// Isi per pesanan: { code, token, delivery_date }. Token = bagian akhir link /s/<token>.
const KEY = 'mm-pesananku'
const MAX = 3
const SIMPAN_HARI = 7 // tetap tampil sampai 7 hari setelah tanggal kirim

function store() {
  try { return globalThis.localStorage ?? null } catch { return null } // diblokir browser = tidak disimpan
}

function baca(s) {
  try {
    const list = JSON.parse(s?.getItem(KEY) || '[]')
    return Array.isArray(list) ? list.filter((p) => p && p.code && p.token && p.delivery_date) : []
  } catch { return [] }
}

function tulis(s, list) {
  try { s?.setItem(KEY, JSON.stringify(list)) } catch { /* penuh atau diblokir: abaikan */ }
}

export function simpanPesanan(order, deliveryDate, s = store()) {
  if (!order?.order_code || !order?.public_token || !deliveryDate) return
  const baru = { code: order.order_code, token: order.public_token, delivery_date: deliveryDate }
  tulis(s, [baru, ...baca(s).filter((p) => p.token !== baru.token)].slice(0, MAX))
}

// Terbaru dulu, maksimal MAX (isi yang diubah manual pun tidak memicu lebih dari MAX cek status);
// yang tanggal kirimnya lewat lebih dari SIMPAN_HARI dibuang
export function pesananTersimpan(today, s = store()) {
  const batas = addDays(today, -SIMPAN_HARI)
  const list = baca(s)
  const aktif = list.filter((p) => p.delivery_date >= batas).slice(0, MAX)
  if (aktif.length !== list.length) tulis(s, aktif)
  return aktif
}

export function lupakanPesanan(token, s = store()) {
  tulis(s, baca(s).filter((p) => p.token !== token))
}

// Tanggal kirim terbaru dari server (setelah jadwal ulang oleh penjual). Urutan tidak berubah;
// pesanan yang sudah disembunyikan tidak dimunculkan lagi.
export function perbaruiTanggal(token, deliveryDate, s = store()) {
  const list = baca(s)
  const p = list.find((x) => x.token === token)
  if (!deliveryDate || !p || p.delivery_date === deliveryDate) return
  p.delivery_date = deliveryDate
  tulis(s, list)
}

// Tanggal yang disimpan = pengiriman terakhir, sama dengan acuan batas simpan di halaman status
export const tanggalTerakhir = (status) => status?.deliveries?.at(-1)?.delivery_date
