import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import path from 'path';
import { fileURLToPath } from 'url';
import { errorHandler } from './middleware/error-handler.js';
import { requireAuth } from './middleware/auth.js';
import { authRouter } from './routes/auth.routes.js';
import { dashboardRouter } from './routes/dashboard.routes.js';
import { exportRouter } from './routes/export.routes.js';
import { importRouter } from './routes/import.routes.js';
import { recordsRouter } from './routes/records.routes.js';

const defaultAllowedOrigins = [
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://[::1]:3000',
  'http://localhost:8000',
  'http://127.0.0.1:8000',
  'http://[::1]:8000',
  'http://localhost:3001',
  'http://127.0.0.1:3001',
  'http://[::1]:3001',
];

function isAllowedOrigin(origin?: string): boolean {
  if (!origin) return true;

  const envOrigins = (process.env.CORS_ORIGIN ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);

  const allowedOrigins = new Set([...defaultAllowedOrigins, ...envOrigins]);
  if (allowedOrigins.has(origin)) return true;

  return /^http:\/\/192\.168\.\d{1,3}\.\d{1,3}:(3000|8000)$/i.test(origin);
}

export function createApp() {
  const app = express();

  app.use(
    helmet({
      contentSecurityPolicy: false,
    }),
  );
  app.use(
    cors({
      origin(origin, callback) {
        if (isAllowedOrigin(origin)) {
          callback(null, true);
          return;
        }

        callback(new Error(`CORS blocked for origin: ${origin ?? 'unknown'}`));
      },
    }),
  );
  app.use(express.json({ limit: '10mb' }));
  app.use(
    rateLimit({
      windowMs: 60 * 1000,
      max: 100,
      message: { error: 'Muitas requisições. Tente novamente em instantes.' },
    }),
  );

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.get('/.well-known/appspecific/com.chrome.devtools.json', (_req, res) => {
    res.status(204).end();
  });

  app.use('/api/auth', authRouter);
  app.use('/api/records', requireAuth, recordsRouter);
  app.use('/api/dashboard', requireAuth, dashboardRouter);
  app.use('/api/export', requireAuth, exportRouter);
  app.use('/api/import', requireAuth, importRouter);

  // Servir arquivos estáticos do frontend Next.js exportado
  const publicPath = typeof __dirname !== 'undefined'
    ? path.join(__dirname, '../public')
    : path.join(path.dirname(fileURLToPath(import.meta.url)), '../public');

  app.use(express.static(publicPath, { extensions: ['html'] }));

  // Fallback SPA (Single Page Application)
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api/')) {
      return next();
    }
    res.sendFile(path.join(publicPath, 'index.html'));
  });

  app.use(errorHandler);


  return app;
}

const PORT = Number(process.env.PORT) || 3001;

if (!process.env.VITEST) {
  const app = createApp();
  const server = app.listen(PORT, () => {
    console.log(`Retorna API rodando em http://localhost:${PORT}`);
  });

  server.on('error', (error: NodeJS.ErrnoException) => {
    if (error.code === 'EADDRINUSE') {
      console.error(
        `Porta ${PORT} em uso. Feche processo anterior ou inicie com PORT=<outra_porta>. Frontend atual espera API em http://localhost:3001/api.`,
      );
      process.exit(1);
    }

    throw error;
  });
}
