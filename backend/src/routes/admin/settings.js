const express = require('express');
const { httpError } = require('../../middleware/errorHandler');
const pool = require('../../db/pool');
const validate = require('../../middleware/validate');
const { requireAdmin } = require('../../middleware/auth');
const { settingsUpdate } = require('../../validators/settings');
const { KEYS, rowsToSettings, settingsToRows } = require('../../services/settings');

const router = express.Router();

// Semua route di file ini hanya untuk admin yang sudah masuk (selain itu 401).
router.use(requireAdmin);

router.get('/', async (req, res, next) => {
  try {
    const { rows } = await pool.query('SELECT key, value FROM settings WHERE key = ANY($1::text[])', [KEYS]);
    res.json(rowsToSettings(rows));
  } catch (err) {
    next(err);
  }
});

// Nilai null disimpan sebagai NULL (= belum diisi). Satu UPSERT sudah atomik, jadi tanpa transaksi.
router.put('/', validate(settingsUpdate), async (req, res, next) => {
  try {
    const rows = settingsToRows(req.body);
    await pool.query(
      `INSERT INTO settings (key, value) SELECT * FROM unnest($1::text[], $2::text[])
       ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`,
      [rows.map(([k]) => k), rows.map(([, v]) => v)]
    );
    res.json(Object.fromEntries(rows));
  } catch (err) {
    next(err);
  }
});

// Gambar TTD disimpan base64 di settings (bukan Blob publik). Sengaja di luar KEYS.
const tipeGambar = (b) => {
  if (b.subarray(0, 4).toString('hex') === '89504e47') return 'image/png';
  if (b.subarray(0, 3).toString('hex') === 'ffd8ff') return 'image/jpeg';
  return null;
};

router.get('/ttd', async (req, res, next) => {
  try {
    const { rows } = await pool.query("SELECT value FROM settings WHERE key = 'ttd_image'");
    const value = rows[0]?.value;
    res.set('Cache-Control', 'private, no-store');
    if (!value) return res.json({ data_url: null });
    const tipe = tipeGambar(Buffer.from(value, 'base64'));
    res.json({ data_url: 'data:' + tipe + ';base64,' + value });
  } catch (err) {
    next(err);
  }
});

router.put('/ttd', express.raw({ type: ['image/png', 'image/jpeg'], limit: '1mb' }), async (req, res, next) => {
  try {
    if (!Buffer.isBuffer(req.body) || !tipeGambar(req.body)) {
      return next(httpError(400, 'INVALID_FILE', 'File harus gambar PNG atau JPG'));
    }
    await pool.query(
      "INSERT INTO settings (key, value) VALUES ('ttd_image', $1) ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value",
      [req.body.toString('base64')]
    );
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

router.delete('/ttd', async (req, res, next) => {
  try {
    await pool.query("DELETE FROM settings WHERE key = 'ttd_image'");
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
