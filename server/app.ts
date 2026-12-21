import express from 'express';
import { ServerConfig, loadConfig } from './config.js';
import { HbysDatabase } from './db/database.js';
import { runMigrations } from './db/migrations.js';
import { seedDatabase } from './db/seed.js';
import {
  createCorsMiddleware,
  createRateLimiter,
  createSecurityHeadersMiddleware,
  createSessionMiddleware,
  csrfProtection,
} from './middleware/security.js';
import { createAuthRouter } from './routes/auth.routes.js';
import { createClinicalRouter } from './routes/clinical.routes.js';
import { createFinanceOpsRouter } from './routes/finance-ops.routes.js';

export interface HbysAppInstance {
  app: express.Express;
  db: HbysDatabase;
  config: ServerConfig;
}

export function createHbysApp(options?: {
  config?: Partial<ServerConfig>;
  seedPassword?: string;
}): HbysAppInstance {
  const baseConfig = loadConfig();
  const config: ServerConfig = { ...baseConfig, ...(options?.config ?? {}) };
  const db = new HbysDatabase(config.dbPath);

  runMigrations(db);
  seedDatabase(db, options?.seedPassword);

  const app = express();
  app.disable('x-powered-by');
  app.use(createSecurityHeadersMiddleware());
  app.use(createCorsMiddleware(config));
  app.use(express.json({ limit: '512kb' }));
  app.use(
    createRateLimiter({
      windowMs: config.rateLimitWindowMs,
      maxRequests: config.rateLimitMaxRequests,
      disabled: config.disableRateLimit,
    })
  );
  app.use(createSessionMiddleware(db));
  app.use('/api', csrfProtection);

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      mode: 'server',
      timestamp: new Date().toISOString(),
    });
  });

  app.use('/api', createAuthRouter(db, config));
  app.use('/api', createClinicalRouter(db));
  app.use('/api', createFinanceOpsRouter(db));

  // Deny-by-default fallback for unknown API routes
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint bulunamadı.' });
  });

  return { app, db, config };
}
