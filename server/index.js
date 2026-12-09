import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { ROOT } from './db.js';
import { apiErrorHandler, router } from './api.js';
import { attachUser } from './session.js';
import { seedDemo } from './seed.js';

const PORT = Number(process.env.PORT || 3001);
const HOST = process.env.HOST || '127.0.0.1';

const demoMode = process.env.SEED_DEMO !== '0';
const created = demoMode ? seedDemo() : false;
if (created) console.log('[seed] Демо-данные созданы (demo@moscow.app / demo1234)');
if (!demoMode) console.log('[seed] Демо-данные отключены (SEED_DEMO=0)');

const app = express();
app.disable('x-powered-by');
if (process.env.TRUST_PROXY === '1') app.set('trust proxy', 1);
app.use(express.json({ limit: '256kb' }));
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  next();
});
app.use(attachUser);
app.use('/api', router);
app.use('/api', (_req, res) => res.status(404).json({ error: 'Метод API не найден' }));
app.use(apiErrorHandler);

const dist = path.join(ROOT, 'dist');
if (fs.existsSync(path.join(dist, 'index.html'))) {
  app.use(
    express.static(dist, {
      index: false,
      setHeaders(res, filePath) {
        if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      },
    }),
  );
  app.use((req, res, next) => {
    if (req.method !== 'GET') return next();
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(dist, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => {
    res.type('text/plain').send(
      'API запущен. Для интерфейса выполните `npm run build` и перезапустите сервер, либо откройте Vite dev-сервер (npm run dev).',
    );
  });
}

app.use((_req, res) => res.status(404).json({ error: 'Страница не найдена' }));

app.listen(PORT, HOST, () => {
  console.log(`\n  МОСКВА // MAP  →  http://${HOST}:${PORT}`);
  console.log(`  API           →  http://${HOST}:${PORT}/api/health\n`);
});
