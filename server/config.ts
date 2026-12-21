import crypto from 'node:crypto';
import path from 'node:path';

export interface ServerConfig {
  nodeEnv: string;
  isProduction: boolean;
  port: number;
  dbPath: string;
  sessionSecret: string;
  corsAllowedOrigins: string[];
  cookieSecure: boolean;
  cookieSameSite: 'lax' | 'strict' | 'none';
  sessionTtlMinutes: number;
  rateLimitWindowMs: number;
  rateLimitMaxRequests: number;
  loginRateLimitMax: number;
  disableRateLimit: boolean;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const nodeEnv = (env['NODE_ENV'] || 'development').trim();
  const isProduction = nodeEnv === 'production';

  const rawSecret = (env['SESSION_SECRET'] || '').trim();
  if (isProduction) {
    if (!rawSecret || rawSecret.length < 32 || rawSecret.includes('REPLACE_WITH')) {
      throw new Error(
        'FATAL: SESSION_SECRET environment variable must be set to a cryptographically strong value (>= 32 chars) in production.'
      );
    }
  }
  const sessionSecret =
    rawSecret && !rawSecret.includes('REPLACE_WITH')
      ? rawSecret
      : crypto.randomBytes(32).toString('hex');

  const rawOrigins = (env['CORS_ALLOWED_ORIGINS'] || '').trim();
  const corsAllowedOrigins = rawOrigins
    ? rawOrigins
        .split(',')
        .map((o) => o.trim())
        .filter(Boolean)
    : isProduction
      ? []
      : ['http://localhost:4200', 'http://127.0.0.1:4200', 'http://localhost:4000'];

  const cookieSecure = isProduction ? true : env['COOKIE_SECURE'] === 'true';
  const sameSiteRaw = (env['COOKIE_SAME_SITE'] || 'lax').toLowerCase();
  const cookieSameSite: 'lax' | 'strict' | 'none' =
    sameSiteRaw === 'strict' ? 'strict' : sameSiteRaw === 'none' ? 'none' : 'lax';

  const port = Number(env['API_PORT'] || env['PORT'] || 3001);
  const dbPathRaw = (env['DB_PATH'] || './data/hbys.sqlite').trim();
  const dbPath = dbPathRaw === ':memory:' ? ':memory:' : path.resolve(dbPathRaw);

  return {
    nodeEnv,
    isProduction,
    port: Number.isFinite(port) && port > 0 ? port : 3001,
    dbPath,
    sessionSecret,
    corsAllowedOrigins,
    cookieSecure,
    cookieSameSite,
    sessionTtlMinutes: Math.max(5, Number(env['SESSION_TTL_MINUTES'] || 480)),
    rateLimitWindowMs: Math.max(1000, Number(env['RATE_LIMIT_WINDOW_MS'] || 60_000)),
    rateLimitMaxRequests: Math.max(10, Number(env['RATE_LIMIT_MAX_REQUESTS'] || 300)),
    loginRateLimitMax: Math.max(3, Number(env['LOGIN_RATE_LIMIT_MAX'] || 20)),
    disableRateLimit: env['DISABLE_RATE_LIMIT'] === '1',
  };
}
