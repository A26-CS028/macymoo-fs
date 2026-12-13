const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const helmet = require('helmet');
const { frontendOrigin } = require('./config/env');
const routes = require('./routes');
const { httpError, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.set('trust proxy', 1); // di balik proxy Vercel
app.use(helmet()); // header keamanan, sekaligus menghapus X-Powered-By
// Retry-After dibuka supaya halaman login bisa menampilkan hitung mundur saat kena rate limit
app.use(cors({ origin: frontendOrigin, credentials: true, exposedHeaders: ['Retry-After'] }));
app.use(express.json());
app.use(cookieParser());

app.use('/api/v1', routes);

// Dokumentasi API (Swagger UI) dari docs/openapi.yaml.
// Dibungkus try/catch: kalau file spesifikasi atau paketnya gagal dimuat (misalnya openapi.yaml
// tidak ikut ter-deploy ke Vercel), hanya /api-docs yang mati, API tetap jalan.
// Dipasang setelah /api/v1 dan sebelum penangan 404.
try {
  const fs = require('fs');
  const path = require('path');
  const yaml = require('js-yaml');
  const swaggerUi = require('swagger-ui-express');

  const spec = yaml.load(fs.readFileSync(path.join(__dirname, '../../docs/openapi.yaml'), 'utf8'));
  // Try it out ke domain yang sama dengan halaman ini, bukan localhost:3000. File YAML tidak diubah.
  spec.servers = [{ url: '/api/v1', description: 'Server ini' }];
  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(spec));
} catch (err) {
  console.error('Swagger UI tidak dimuat:', err.message);
}

app.get('/', (req, res) => res.json({ name: 'macymoo-api', status: 'ok' }));

// 404 dan error handler (harus paling bawah, setelah semua route)
app.use((req, res, next) => next(httpError(404, 'NOT_FOUND', 'Endpoint tidak ditemukan')));
app.use(errorHandler);

module.exports = app; // jangan panggil app.listen() di sini
