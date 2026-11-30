import { readFileSync } from 'node:fs';
import express from 'express';

const { version } = JSON.parse(
  readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
);

const app = express();

app.get('/health', (_req, res) => {
  res.status(200).json({ status: 'ok', version });
});

export default app;
