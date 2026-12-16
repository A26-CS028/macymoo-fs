const { httpError } = require('../middleware/errorHandler');

const notFound = (what = 'Data') => httpError(404, 'NOT_FOUND', `${what} tidak ditemukan`);

module.exports = { notFound };
