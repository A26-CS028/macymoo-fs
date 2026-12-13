const test = require('node:test');
const assert = require('node:assert');
const app = require('../src/app');

test('GET /api-docs/ mengembalikan 200', async () => {
  const server = app.listen(0);
  try {
    const res = await fetch(`http://localhost:${server.address().port}/api-docs/`);
    assert.strictEqual(res.status, 200);
  } finally {
    server.close();
  }
});