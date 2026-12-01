// Anonimkan data pelanggan (openapi: POST /admin/customers/anonymize; KF "Anonimkan data", uji 11).
// Pelanggan meminta lewat WhatsApp; Nabila memasukkan nomor HP-nya. Nama, HP, dan alamat dikosongkan
// di semua pesanan dengan nomor itu; menu, catatan, total, dan pembayaran tetap untuk rekap.
const express = require('express');
const Joi = require('joi');
const pool = require('../../db/pool');
const validate = require('../../middleware/validate');
const { requireAdmin } = require('../../middleware/auth');
const { httpError } = require('../../middleware/errorHandler');
const { phone } = require('../../validators/order');

const router = express.Router();
router.use(requireAdmin);

// Pesanan yang masih berjalan butuh alamat dan nomor WA, jadi harus selesai atau dibatalkan dulu.
const AKTIF = ['menunggu_konfirmasi', 'menunggu_pembayaran', 'diproses'];
const anonymize = Joi.object({ phone: phone.required() }); // dinormalkan ke 62…, sama dengan saat disimpan

router.post('/anonymize', validate(anonymize), async (req, res, next) => {
  let client;
  let broken; // ROLLBACK gagal = koneksi rusak, release(err) membuangnya dari pool
  try {
    client = await pool.connect();
    await client.query('BEGIN');
    // Dikunci supaya pesanan tidak berubah status di tengah proses
    const { rows } = await client.query(
      'SELECT id, order_code, status FROM orders WHERE phone = $1 ORDER BY created_at FOR UPDATE',
      [req.body.phone]
    );
    if (!rows.length) throw httpError(404, 'NOT_FOUND', 'Tidak ada pesanan dengan nomor ini');
    const aktif = rows.filter((o) => AKTIF.includes(o.status)).map((o) => o.order_code);
    if (aktif.length) {
      throw httpError(409, 'ORDERS_ACTIVE', `Masih ada pesanan berjalan: ${aktif.join(', ')}. Selesaikan atau batalkan dulu.`,
        aktif.map((code) => ({ field: 'order_code', message: code })));
    }
    const ids = rows.map((o) => o.id);
    await client.query('UPDATE deliveries SET address = NULL WHERE order_id = ANY($1::int[])', [ids]);
    await client.query('UPDATE orders SET customer_name = NULL, phone = NULL WHERE id = ANY($1::int[])', [ids]);
    await client.query('COMMIT');
    res.json({ anonymized_orders: rows.length, order_codes: rows.map((o) => o.order_code) });
  } catch (err) {
    if (client) await client.query('ROLLBACK').catch((e) => { broken = e; });
    next(err);
  } finally {
    client?.release(broken);
  }
});

module.exports = router;
