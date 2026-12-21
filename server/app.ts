import express from 'express';
import { ServerConfig, loadConfig } from './config.js';
import { HbysDatabase } from './db/database.js';
import { runMigrations } from './db/migrations.js';
import { seedBaseCatalog, seedDemoDatabase } from './db/seed.js';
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
  enableDemoSeed?: boolean;
  seedPassword?: string;
}): HbysAppInstance {
  const baseConfig = loadConfig();
  const config: ServerConfig = { ...baseConfig, ...(options?.config ?? {}) };

  // Enforce production security invariants even if caller passes overrides
  if (config.isProduction) {
    if (options?.enableDemoSeed || config.enableDemoSeed) {
      throw new Error('FATAL: Demo seed cannot be enabled in production.');
    }
    if (config.disableRateLimit) {
      throw new Error('FATAL: Rate limiting cannot be disabled in production.');
    }
  }

  const db = new HbysDatabase(config.dbPath);
  runMigrations(db);
  seedBaseCatalog(db);

  const shouldSeedDemo = !config.isProduction && (options?.enableDemoSeed ?? config.enableDemoSeed);
  if (shouldSeedDemo) {
    seedDemoDatabase(db, {
      isProduction: config.isProduction,
      seedPassword: options?.seedPassword,
    });
  }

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

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint bulunamadı.' });
  });

  return { app, db, config };
}
