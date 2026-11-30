import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import app from '../src/app.js';

let server;
let base;

before(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  base = `http://127.0.0.1:${server.address().port}`;
});

after(() => new Promise((resolve) => server.close(resolve)));

test('GET /health retorna 200, JSON exato e versão 1.0.0', async () => {
  const res = await fetch(`${base}/health`);
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /^application\/json/);
  assert.deepEqual(await res.json(), { status: 'ok', version: '1.0.0' });
});

test('versão do /health vem de backend/package.json', async () => {
  const pkg = JSON.parse(
    readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
  );
  const body = await (await fetch(`${base}/health`)).json();
  assert.equal(body.version, pkg.version);
});

test('rota inexistente retorna 404', async () => {
  const res = await fetch(`${base}/inexistente`);
  assert.equal(res.status, 404);
});

test('método não suportado em /health retorna 404', async () => {
  const res = await fetch(`${base}/health`, { method: 'POST' });
  assert.equal(res.status, 404);
});
