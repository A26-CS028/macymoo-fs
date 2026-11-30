const nodemailer = require('nodemailer');
const env = require('../config/env');
const { httpError } = require('../middleware/errorHandler');

// Kirim email teks biasa. Mode diatur di config/env.js:
//   smtp : Gmail SMTP dengan App Password (SMTP_USER, SMTP_PASS)
//   log  : tanpa SMTP di luar Vercel, isi email dicetak ke log server untuk uji lokal
//   off  : tanpa SMTP di Vercel, fitur email ditolak 503 (kode tidak boleh masuk log production)
let transport;

async function kirimEmail({ to, subject, text }) {
  if (env.mailMode === 'log') {
    console.log(`[email lokal] ke ${to}\nSubjek: ${subject}\n${text}\n[/email lokal]`);
    return;
  }
  if (env.mailMode !== 'smtp') {
    throw httpError(503, 'EMAIL_UNAVAILABLE', 'Pengiriman email belum diatur. Hubungi tim pengembang.');
  }
  transport ||= nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 465,
    secure: true,
    auth: { user: env.smtpUser, pass: env.smtpPass },
  });
  try {
    await transport.sendMail({ from: env.mailFrom, to, subject, text });
  } catch (err) {
    // Jangan log err utuh: bisa memuat alamat dan isi pesan
    console.error('[email] gagal kirim:', err.code || err.name);
    throw httpError(503, 'EMAIL_UNAVAILABLE', 'Email gagal dikirim. Coba lagi beberapa menit lagi.');
  }
}

module.exports = { kirimEmail };
