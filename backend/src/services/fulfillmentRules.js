// Aturan kirim tagihan, tandai terkirim, dan selesai (openapi: send-bill, complete, PATCH deliveries). Fungsi murni.
const { httpError } = require('../middleware/errorHandler');

const conflict = (code, message) => httpError(409, code, message);

function assertCanSendBill(status, balanceDue) {
  if (status === 'menunggu_konfirmasi') throw conflict('INVALID_STATUS_TRANSITION', 'Pesanan belum dikonfirmasi, tagihan belum bisa dikirim');
  if (status === 'dibatalkan') throw conflict('INVALID_STATUS_TRANSITION', 'Pesanan dibatalkan, tagihan tidak bisa dikirim');
  if (balanceDue === 0) throw conflict('NOTHING_TO_BILL', 'Tagihan sudah lunas, tidak ada yang perlu dikirim');
}

function assertCanDeliver(status, deliveryStatus) {
  if (status !== 'diproses') throw conflict('INVALID_STATUS_TRANSITION', 'Pengiriman hanya bisa ditandai terkirim pada pesanan Diproses');
  if (deliveryStatus === 'terkirim') throw conflict('DELIVERY_ALREADY_DELIVERED', 'Pengiriman ini sudah terkirim');
}

// Terkirim lebih awal dibolehkan (temuan uji 30 Nov), tapi jadwal aslinya dicatat di riwayat
// (order_events.old_date). Tanggal YYYY-MM-DD bisa dibandingkan sebagai teks.
function earlyScheduledDate(deliveryDate, today) {
  return deliveryDate > today ? deliveryDate : null;
}

function assertCanComplete(status, pendingDeliveries) {
  if (status !== 'diproses') throw conflict('INVALID_STATUS_TRANSITION', 'Hanya pesanan Diproses yang bisa ditandai selesai');
  if (pendingDeliveries > 0) throw conflict('DELIVERIES_NOT_DELIVERED', `${pendingDeliveries} pengiriman belum terkirim`);
}

module.exports = { assertCanSendBill, assertCanDeliver, earlyScheduledDate, assertCanComplete };