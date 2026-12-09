const express = require('express');
const pool = require('../../db/pool');
const { chat } = require('../../services/aiClient');
const { notifyComplaint } = require('../../services/telegram');
const rateLimit = require('../../middleware/rateLimit');
const validate = require('../../middleware/validate');
const verifyTurnstile = require('../../middleware/turnstile');
const { moobotChat } = require('../../validators/order');
const { httpError } = require('../../middleware/errorHandler');
const { todayJakarta } = require('../../utils/date');
const { AWALAN_KELUHAN } = require('../admin/complaints');

const router = express.Router();

// Aturan pemesanan (KF) belum punya tabel, jadi teks tetap; sama dengan context.example.txt macymoo-ai.
const ATURAN = `ATURAN
- Tanggal kirim paling cepat besok. Pesanan hari ini lewat WhatsApp, keputusan penjual.
- Pesanan dimasak setelah dikonfirmasi penjual.
- Pengiriman: Antar ke alamat (ongkir dikonfirmasi penjual) atau Ambil Sendiri (Rp0).
- Pembayaran: QRIS GoPay, transfer bank, atau tunai. Batas bayar di muka 4 jam setelah tagihan dikirim. Bukti bayar dikirim lewat tombol Kirim Bukti via WA di link status.
- DP tidak ada di form; hubungi Macyourmoo lewat WhatsApp.
- Pembatalan dan jadwal ulang dilakukan penjual. Pelanggan minta batal lewat tombol Minta pembatalan di link status; jika sudah bayar, pembatalan dan pengembalian dana dikonfirmasi dulu lewat chat dengan penjual.`;
const MAX_CONTEXT = 8000; // batas FastAPI (MooBotChatRequest)
const RETENSI_CHAT_HARI = 30;

const rp = require('../../utils/rupiah');

// Menu dan harga dari database (KF 9.4), tanpa data pesanan.
async function buildContext() {
  const { rows: menus } = await pool.query(
    'SELECT id, name, description, price FROM menus WHERE is_available = true ORDER BY id'
  );
  const { rows: options } = await pool.query(
    'SELECT menu_id, option_group, name, extra_price FROM menu_options WHERE menu_id = ANY($1::int[]) ORDER BY id',
    [menus.map((m) => m.id)]
  );
  const { rows: closed } = await pool.query(
    `SELECT to_char(closed_date, 'YYYY-MM-DD') AS d FROM closed_dates
     WHERE closed_date >= $1 ORDER BY closed_date LIMIT 30`,
    [todayJakarta()]
  );

  const menuLines = menus.map((m) => {
    const groups = new Map();
    for (const o of options.filter((x) => x.menu_id === m.id)) {
      const label = o.extra_price > 0 ? `${o.name} +${rp(o.extra_price)}` : o.name;
      const key = o.option_group ?? o.name;
      groups.set(key, [...(groups.get(key) ?? []), label]);
    }
    const opsi = [...groups].map(([g, names]) => `${g} (${names.join(', ')})`).join('; ');
    return `- ${m.name}: ${rp(m.price)}.${m.description ? ` ${m.description}.` : ''}${opsi ? ` Opsi: ${opsi}.` : ''}`;
  });

  const akhir = `\n\nTANGGAL DITUTUP\n${closed.map((c) => `- ${c.d}`).join('\n') || '- Tidak ada'}\n\n${ATURAN}`;
  // Bila melebihi batas, menu yang dipotong (per baris); aturan dan tanggal tutup harus utuh.
  let menu = `MENU\n${menuLines.join('\n') || '- Belum ada menu yang tersedia'}`;
  if (menu.length + akhir.length > MAX_CONTEXT) {
    menu = menu.slice(0, MAX_CONTEXT - akhir.length);
    menu = menu.slice(0, menu.lastIndexOf('\n'));
  }
  return menu + akhir;
}

router.post(
  '/moobot/chat',
  rateLimit({ name: 'moobot', max: 20, windowMs: 10 * 60 * 1000 }),
  validate(moobotChat),
  verifyTurnstile,
  async (req, res, next) => {
    try {
      const jawaban = await chat(req.body.message, await buildContext());
      const reply = jawaban?.reply ?? null;
      // tanpa identitas (KF 11); gagal simpan log tidak menggagalkan jawaban
      await pool
        .query('INSERT INTO chat_logs (user_message, bot_reply) VALUES ($1, $2)', [req.body.message, reply])
        .catch((err) => console.error('Simpan chat_logs gagal:', err.message));
      // Chat biasa dihapus setelah RETENSI_CHAT_HARI (bisa memuat data pribadi); keluhan tetap sampai admin menghapusnya.
      // Dibersihkan saat menulis, tanpa cron (serverless), dan ditunggu karena proses berhenti setelah respons.
      if (Math.random() < 0.05) {
        await pool
          .query(
            `DELETE FROM chat_logs WHERE created_at < now() - make_interval(days => $1)
             AND (bot_reply IS NULL OR NOT starts_with(bot_reply, $2))`,
            [RETENSI_CHAT_HARI, AWALAN_KELUHAN]
          )
          .catch((err) => console.error('Bersihkan chat_logs gagal:', err.message));
      }
      if (reply === null) {
        throw httpError(503, 'AI_UNAVAILABLE', 'MooBot sedang tidak bisa menjawab. Coba lagi nanti atau hubungi Macyourmoo lewat WhatsApp.');
      }
      // ditunggu sebelum membalas: di Vercel proses berhenti setelah respons terkirim
      if (jawaban.escalate) await notifyComplaint();
      res.json({ reply });
    } catch (err) {
      next(err);
    }
  }
);

module.exports = router;
