const env = require('../config/env');
const rupiah = require('../utils/rupiah');
const { labelTanggal } = require('../utils/date');

// Notifikasi pesanan baru ke chat Telegram admin.
// Opsional: tanpa TELEGRAM_BOT_TOKEN atau TELEGRAM_ADMIN_CHAT_ID notifikasi dilewati.
// Tidak pernah throw: pesanan sudah tersimpan sebelum ini.
// Data pribadi (nama, nomor HP, alamat, isi catatan) sengaja tidak dikirim: isi chat tersimpan di server Telegram.
// Detailnya dibuka admin lewat dashboard.
const TIMEOUT_MS = 3000;

const CARA = { antar_nabila: 'diantar', ambil_sendiri: 'ambil sendiri' };

function pesanPesananBaru(order, labels = []) {
  const kirim = order.deliveries[0];
  const base = (env.frontendOrigin || '').replace(/\/$/, '');
  return [
    `🛎️ Pesanan baru ${order.order_code}`,
    `Kirim: ${labelTanggal(kirim.delivery_date)} · ${CARA[kirim.method] || kirim.method}`,
    '',
    ...order.items.map((it) => `- ${it.name} ×${it.qty}`),
    '',
    `Subtotal: ${rupiah(order.totals.subtotal)}`,
    ...(kirim.method === 'antar_nabila' ? ['Ongkir belum dihitung'] : []),
    ...(labels.length ? [`⚠️ Ada catatan khusus (${labels.join(', ')})`] : []),
    ...(base ? ['', `Buka: ${base}/dapur/pesanan`] : []),
  ].join('\n');
}

// Isi chat tidak dikirim (alasan sama: bisa memuat data pribadi); tersimpan di tabel chat_logs.
function pesanKeluhan() {
  return [
    '⚠️ Ada keluhan pelanggan lewat MooBot',
    'Pelanggan diarahkan menghubungi lewat WhatsApp. Cek pesan masuk.',
  ].join('\n');
}

const notifyNewOrder = (order, labels = []) => kirim(() => pesanPesananBaru(order, labels), 'pesanan');
const notifyComplaint = () => kirim(pesanKeluhan, 'keluhan');

async function kirim(buatPesan, jenis) {
  if (!env.telegramBotToken || !env.telegramAdminChatId) return false;
  try {
    const r = await fetch(`https://api.telegram.org/bot${env.telegramBotToken}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: env.telegramAdminChatId,
        text: buatPesan(),
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
      redirect: 'error',
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return true;
  } catch (err) {
    // Hanya nama/status error: URL memuat token bot, jadi err utuh tidak dicatat
    console.error(`[telegram] notifikasi ${jenis} gagal:`, err.name === 'Error' ? err.message : err.name);
    return false;
  }
}

module.exports = { notifyNewOrder, notifyComplaint, pesanPesananBaru };
