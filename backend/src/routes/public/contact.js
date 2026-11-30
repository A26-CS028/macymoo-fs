const express = require('express');
const pool = require('../../db/pool');
const { waLink } = require('../../services/waLink');

const router = express.Router();

// Kontak WhatsApp Macyourmoo untuk tombol di MooBot. Nomor diisi admin di Pengaturan;
// selama belum diisi, wa_link = null dan tombolnya tidak tampil.
router.get('/contact', async (req, res, next) => {
  try {
    const { rows } = await pool.query(`SELECT value FROM settings WHERE key = 'wa_number'`);
    res.set('Cache-Control', 'public, max-age=60');
    res.json({ wa_link: waLink(rows[0]?.value, 'Halo Macyourmoo, saya mau tanya.') });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
