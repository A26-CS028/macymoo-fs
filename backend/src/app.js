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

// Dokumentasi API (Swagger UI) dari docs/openapi.yaml, aset dari CDN jsdelivr.
// Dibungkus try/catch: kalau spesifikasi gagal dimuat (misalnya openapi.yaml tidak ikut
// ter-deploy ke Vercel), hanya /api-docs yang mati, API tetap jalan.
// Dipasang setelah /api/v1 dan sebelum penangan 404.
try {
  const fs = require('fs');
  const path = require('path');
  const yaml = require('js-yaml');

  const spec = yaml.load(fs.readFileSync(path.join(__dirname, '../../docs/openapi.yaml'), 'utf8'));
  // Try it out ke domain yang sama dengan halaman ini, bukan localhost:3000. File YAML tidak diubah.
  spec.servers = [{ url: '/api/v1', description: 'Server ini' }];

  // CSP khusus /api-docs: izinkan aset Swagger UI dari CDN. Route lain tetap CSP bawaan helmet.
  const csp = [
    "default-src 'self'",
    "script-src 'self' https://cdn.jsdelivr.net",
    "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
    "img-src 'self' data: https:",
    "font-src 'self' data: https:",
    "connect-src 'self'",
  ].join('; ');

  app.get('/api-docs/openapi.json', (req, res) => res.json(spec));
  app.get('/api-docs/init.js', (req, res) =>
    res.type('js').send(
      "window.onload=function(){window.ui=SwaggerUIBundle({url:'/api-docs/openapi.json',dom_id:'#swagger-ui'});};"
    ));
  app.get(['/api-docs', '/api-docs/'], (req, res) => {
    res.set('Content-Security-Policy', csp);
    res.type('html').send(`<!doctype html><html><head><meta charset="utf-8"><title>macymoo API</title>
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui.css"></head>
<body><div id="swagger-ui"></div>
<script src="https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-bundle.js"></script>
<script src="/api-docs/init.js"></script></body></html>`);
  });
} catch (err) {
  console.error('Swagger UI tidak dimuat:', err.message);
}

app.get('/', (req, res) => res.json({ name: 'macymoo-api', status: 'ok' }));

// 404 dan error handler (harus paling bawah, setelah semua route)
app.use((req, res, next) => next(httpError(404, 'NOT_FOUND', 'Endpoint tidak ditemukan')));
app.use(errorHandler);

module.exports = app; // jangan panggil app.listen() di sini