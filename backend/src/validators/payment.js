const Joi = require('joi');
const { MAX_INT } = require('../utils/limits');

const paymentCreate = Joi.object({
  type: Joi.string().valid('dp', 'pelunasan', 'refund').required().messages({ 'any.only': 'type tidak dikenal', 'any.required': 'type wajib diisi' }),
  method: Joi.string().valid('qris', 'transfer', 'tunai').required().messages({ 'any.only': 'method tidak dikenal', 'any.required': 'method wajib diisi' }),
  amount: Joi.number().integer().min(1).max(MAX_INT).required().messages({
    'number.base': 'amount harus angka',
    'number.integer': 'amount harus Rupiah bulat',
    'number.min': 'amount minimal Rp1',
    'number.max': 'amount terlalu besar',
    'any.required': 'amount wajib diisi',
  }),
});

module.exports = { paymentCreate };