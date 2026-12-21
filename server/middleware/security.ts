import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { ServerConfig } from '../config.js';
import { HbysDatabase, generateId } from '../db/database.js';

export interface AuthContext {
  sessionId: string;
  csrfToken: string;
  userId: string;
  name: string;
  email: string;
  primaryRole: string;
  roles: string[];
  permissions: string[];
  department: string;
  specialization: string | null;
  patientId: string | null;
  doctorId: string | null;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export const SESSION_COOKIE_NAME = 'hbys_session';

export function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!cookieHeader) return result;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      result[key] = decodeURIComponent(val);
    }
  }
  return result;
}

export function buildSetCookieHeader(
  name: string,
  value: string,
  options: { httpOnly?: boolean; secure?: boolean; sameSite?: 'lax' | 'strict' | 'none'; maxAgeSec?: number; path?: string }
): string {
  const parts = [`${name}=${encodeURIComponent(value)}`];
  parts.push(`Path=${options.path ?? '/'}`);
  if (options.maxAgeSec !== undefined) {
    parts.push(`Max-Age=${Math.max(0, Math.floor(options.maxAgeSec))}`);
  }
  if (options.httpOnly) parts.push('HttpOnly');
  if (options.secure) parts.push('Secure');
  if (options.sameSite) {
    const ss = options.sameSite.charAt(0).toUpperCase() + options.sameSite.slice(1);
    parts.push(`SameSite=${ss}`);
  }
  return parts.join('; ');
}

export function createCorsMiddleware(config: ServerConfig) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const origin = req.headers.origin;
    if (origin) {
      if (config.corsAllowedOrigins.includes(origin)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Credentials', 'true');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-CSRF-Token, X-Idempotency-Key');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      } else {
        if (req.method === 'OPTIONS') {
          res.status(403).json({ error: 'CORS origin not allowed' });
          return;
        }
      }
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  };
}

export function createRateLimiter(options: { windowMs: number; maxRequests: number; disabled?: boolean }) {
  const buckets = new Map<string, { count: number; resetAt: number }>();

  return (req: Request, res: Response, next: NextFunction): void => {
    if (options.disabled) {
      next();
      return;
    }
    const key = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const existing = buckets.get(key);
    if (!existing || existing.resetAt <= now) {
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }
    existing.count += 1;
    if (existing.count > options.maxRequests) {
      res.setHeader('Retry-After', String(Math.ceil((existing.resetAt - now) / 1000)));
      res.status(429).json({ error: 'Çok fazla istek gönderildi. Lütfen kısa süre sonra tekrar deneyin.' });
      return;
    }
    next();
  };
}

export function createSecurityHeadersMiddleware() {
  return (_req: Request, res: Response, next: NextFunction): void => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Cache-Control', 'no-store');
    next();
  };
}

export function createSessionMiddleware(hbysDb: HbysDatabase) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const cookies = parseCookies(req.headers.cookie);
    const sessionId = cookies[SESSION_COOKIE_NAME];
    if (!sessionId) {
      next();
      return;
    }

    const sessionRow = hbysDb.db
      .prepare('SELECT id, user_id, csrf_token, expires_at, revoked_at FROM sessions WHERE id = ?')
      .get(sessionId);

    if (!sessionRow || sessionRow['revoked_at']) {
      next();
      return;
    }

    const expiresAt = Date.parse(String(sessionRow['expires_at']));
    if (Number.isNaN(expiresAt) || expiresAt <= Date.now()) {
      hbysDb.db.prepare('UPDATE sessions SET revoked_at = ? WHERE id = ?').run(new Date().toISOString(), sessionId);
      next();
      return;
    }

    const userRow = hbysDb.db
      .prepare('SELECT id, name, email, primary_role, department, specialization, aktif FROM users WHERE id = ?')
      .get(String(sessionRow['user_id']));

    if (!userRow || Number(userRow['aktif']) !== 1) {
      // Immediately revoke sessions of inactive users
      hbysDb.db
        .prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL')
        .run(new Date().toISOString(), String(sessionRow['user_id']));
      next();
      return;
    }

    const userId = String(userRow['id']);
    const roleRows = hbysDb.db.prepare('SELECT role_id FROM user_roles WHERE user_id = ?').all(userId);
    const roles = Array.from(new Set([String(userRow['primary_role']), ...roleRows.map((r) => String(r['role_id']))]));

    const placeholders = roles.map(() => '?').join(', ');
    const permRows =
      roles.length > 0
        ? hbysDb.db
            .prepare(`SELECT DISTINCT permission_key FROM role_permissions WHERE role_id IN (${placeholders})`)
            .all(...roles)
        : [];
    const permissions = permRows.map((p) => String(p['permission_key']));

    const patientRow = hbysDb.db.prepare('SELECT id FROM patients WHERE user_id = ?').get(userId);
    const doctorRow = hbysDb.db.prepare('SELECT id FROM doctors WHERE user_id = ?').get(userId);

    req.auth = {
      sessionId: String(sessionRow['id']),
      csrfToken: String(sessionRow['csrf_token']),
      userId,
      name: String(userRow['name']),
      email: String(userRow['email']),
      primaryRole: String(userRow['primary_role']),
      roles,
      permissions,
      department: String(userRow['department']),
      specialization: userRow['specialization'] ? String(userRow['specialization']) : null,
      patientId: patientRow ? String(patientRow['id']) : null,
      doctorId: doctorRow ? String(doctorRow['id']) : null,
    };

    next();
  };
}

export function csrfProtection(req: Request, res: Response, next: NextFunction): void {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    next();
    return;
  }
  if (!req.auth) {
    next();
    return;
  }
  const headerToken = String(req.headers['x-csrf-token'] || '');
  const expected = req.auth.csrfToken;
  const a = Buffer.from(headerToken);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    res.status(403).json({ error: 'Geçersiz veya eksik CSRF belirteci.' });
    return;
  }
  next();
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  if (!req.auth) {
    res.status(401).json({ error: 'Oturum açmanız gerekmektedir.' });
    return;
  }
  next();
}

export function requirePermission(...requiredAny: string[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.auth) {
      res.status(401).json({ error: 'Oturum açmanız gerekmektedir.' });
      return;
    }
    if (requiredAny.length === 0) {
      res.status(403).json({ error: 'Bu işlem için izin tanımı bulunamadı (varsayılan red).' });
      return;
    }
    const allowed = requiredAny.some((perm) => req.auth!.permissions.includes(perm));
    if (!allowed) {
      res.status(403).json({ error: 'Bu işlem için yetkiniz bulunmamaktadır.' });
      return;
    }
    next();
  };
}

export function recordAudit(
  hbysDb: HbysDatabase,
  params: {
    actorUserId?: string | null;
    actorName: string;
    action: string;
    entityType: string;
    entityId?: string | null;
    status: 'Başarılı' | 'Engellendi';
    details?: Record<string, unknown>;
  }
): void {
  hbysDb.db
    .prepare(
      `INSERT INTO audit_logs (id, actor_user_id, actor_name, action, entity_type, entity_id, status, details_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      generateId('aud'),
      params.actorUserId ?? null,
      params.actorName,
      params.action,
      params.entityType,
      params.entityId ?? null,
      params.status,
      params.details ? JSON.stringify(params.details) : null,
      new Date().toISOString()
    );
}
