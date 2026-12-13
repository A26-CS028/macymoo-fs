  spec.servers = [{ url: '/api/v1', description: 'Server ini' }];

  // CSP khusus /api-docs: izinkan aset Swagger UI dari CDN jsdelivr.
  // Route lain tetap memakai CSP bawaan helmet.
  app.use('/api-docs', (req, res, next) => {
    res.setHeader('Content-Security-Policy', [
      "default-src 'self'",
      "script-src 'self' https://cdn.jsdelivr.net",
      "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
      "img-src 'self' data: https:",
      "font-src 'self' data: https:",
      "connect-src 'self'",
    ].join('; '));
    next();
  });

  app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(spec, {
    customCssUrl: 'https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui.css',
    customJs: [
      'https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-bundle.js',
      'https://cdn.jsdelivr.net/npm/swagger-ui-dist@5/swagger-ui-standalone-preset.js',
    ],
  }));