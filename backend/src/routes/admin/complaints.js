// Keluhan dari chat MooBot (openapi: GET /admin/complaints, DELETE /admin/complaints/{id}).
// Tidak ada kolom penanda di chat_logs: keluhan dikenali dari balasan bot.
const express = require('express');
const pool = require('../../db/pool');
const { MAX_INT } = require('../../utils/limits');
const { notFound } = require('../../utils/notFound');
const { requireAdmin } = require('../../middleware/auth');

const router = express.Router();
router.use(requireAdmin);

// Harus sama dengan awalan BALAS_KELUHAN di macymoo-ai (app/moobot/router.py).
const AWALAN_KELUHAN = 'Mohon maaf atas ketidaknyamanannya. Silakan sampaikan keluhanmu';

router.get('/', async (req, res, next) => {
  try {
    const { rows } = await pool.query(
      'SELECT id, user_message, created_at FROM chat_logs WHERE starts_with(bot_reply, $1) ORDER BY created_at DESC, id DESC LIMIT 100',
      [AWALAN_KELUHAN]
    );
    res.json({ complaints: rows });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id(\\d+)', async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    // Syarat awalan ikut di DELETE supaya chat biasa tidak bisa dihapus lewat endpoint ini
    const { rowCount } = id > MAX_INT ? { rowCount: 0 } : await pool.query(
      'DELETE FROM chat_logs WHERE id = $1 AND starts_with(bot_reply, $2)', [id, AWALAN_KELUHAN]
    );
    if (!rowCount) throw notFound('Keluhan');
    res.status(204).end();
  } catch (err) {
    next(err);
  }
});

module.exports = router;
module.exports.AWALAN_KELUHAN = AWALAN_KELUHAN;
