const pool = require('./pool');

// Jalankan fn(client) dalam satu transaksi: COMMIT bila selesai, ROLLBACK bila melempar galat.
async function withTransaction(fn) {
  const client = await pool.connect();
  let broken; // ROLLBACK gagal = koneksi rusak, release(err) membuangnya dari pool
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch((e) => { broken = e; });
    throw err;
  } finally {
    client.release(broken);
  }
}

module.exports = withTransaction;
