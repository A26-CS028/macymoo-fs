// Skema akun admin: ganti username, kata sandi, email, dan lupa kata sandi.
const Joi = require('joi');

const messages = {
  ...require('./messages'),
  'string.email': '{#label} tidak valid',
  'any.invalid': '{#label} harus berbeda dari kata sandi saat ini',
};
const prefs = { errors: { wrap: { label: false } }, messages };

const sandiSaatIni = Joi.string().max(200).required().label('Kata sandi saat ini');
// Sama dengan scripts/create-admin.js: minimal 10 karakter
const sandiBaru = Joi.string().min(10).max(200).required().label('Kata sandi baru');
const email = Joi.string().trim().lowercase().email({ tlds: { allow: false } }).max(254).required().label('Email');
const kode = Joi.string().trim().pattern(/^\d{6}$/).required().label('Kode')
  .messages({ 'string.pattern.base': 'Kode berisi 6 angka' });

const gantiUsername = Joi.object({
  username: Joi.string().trim().pattern(/^[A-Za-z0-9._-]{3,50}$/).required().label('Username')
    .messages({ 'string.pattern.base': 'Username 3–50 karakter: huruf, angka, titik, garis bawah, atau tanda minus' }),
  current_password: sandiSaatIni,
}).prefs(prefs);

const gantiSandi = Joi.object({
  current_password: sandiSaatIni,
  new_password: sandiBaru.invalid(Joi.ref('current_password')),
}).prefs(prefs);

const mintaKodeEmail = Joi.object({ email, current_password: sandiSaatIni }).prefs(prefs);
const verifikasiEmail = Joi.object({ code: kode }).prefs(prefs);

const lupaSandi = Joi.object({
  email,
  turnstile_token: Joi.string().max(2048).required().label('Verifikasi keamanan'),
}).prefs(prefs);

const resetSandi = Joi.object({ email, code: kode, new_password: sandiBaru }).prefs(prefs);

module.exports = { gantiUsername, gantiSandi, mintaKodeEmail, verifikasiEmail, lupaSandi, resetSandi };
