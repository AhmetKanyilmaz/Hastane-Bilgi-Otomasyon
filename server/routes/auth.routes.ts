import crypto from 'node:crypto';
import { Router } from 'express';
import type { ServerConfig } from '../config.js';
import { HbysDatabase, generateId, hashPassword, verifyPassword } from '../db/database.js';
import {
  SESSION_COOKIE_NAME,
  buildSetCookieHeader,
  createRateLimiter,
  recordAudit,
  requireAuth,
  requirePermission,
} from '../middleware/security.js';
import { validateStrongPassword } from '../utils/domain-helpers.js';

export function createAuthRouter(hbysDb: HbysDatabase, config: ServerConfig): Router {
  const router = Router();
  const loginLimiter = createRateLimiter({
    windowMs: config.rateLimitWindowMs,
    maxRequests: config.loginRateLimitMax,
    disabled: config.disableRateLimit,
  });

  router.post('/auth/login', loginLimiter, (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    if (!email || !password) {
      res.status(400).json({ error: 'E-posta ve parola zorunludur.' });
      return;
    }

    const userRow = hbysDb.db
      .prepare('SELECT id, name, email, password_hash, primary_role, department, specialization, aktif FROM users WHERE email = ?')
      .get(email);

    if (!userRow || !verifyPassword(password, String(userRow['password_hash']))) {
      recordAudit(hbysDb, {
        actorName: email,
        action: 'LOGIN_FAILED',
        entityType: 'auth',
        status: 'Engellendi',
      });
      res.status(401).json({ error: 'Geçersiz e-posta veya parola.' });
      return;
    }

    if (Number(userRow['aktif']) !== 1) {
      recordAudit(hbysDb, {
        actorUserId: String(userRow['id']),
        actorName: String(userRow['name']),
        action: 'LOGIN_INACTIVE_BLOCKED',
        entityType: 'auth',
        entityId: String(userRow['id']),
        status: 'Engellendi',
      });
      res.status(403).json({ error: 'Hesabınız pasif durumdadır.' });
      return;
    }

    const userId = String(userRow['id']);
    const sessionId = crypto.randomBytes(32).toString('hex');
    const csrfToken = crypto.randomBytes(24).toString('hex');
    const now = new Date();
    const expiresAt = new Date(now.getTime() + config.sessionTtlMinutes * 60_000);

    hbysDb.db
      .prepare('INSERT INTO sessions (id, user_id, csrf_token, expires_at, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(sessionId, userId, csrfToken, expiresAt.toISOString(), now.toISOString());

    const roleRows = hbysDb.db.prepare('SELECT role_id FROM user_roles WHERE user_id = ?').all(userId);
    const roles = Array.from(new Set([String(userRow['primary_role']), ...roleRows.map((r) => String(r['role_id']))]));
    const placeholders = roles.map(() => '?').join(', ');
    const permRows = hbysDb.db
      .prepare(`SELECT DISTINCT permission_key FROM role_permissions WHERE role_id IN (${placeholders})`)
      .all(...roles);
    const permissions = permRows.map((p) => String(p['permission_key']));

    res.setHeader(
      'Set-Cookie',
      buildSetCookieHeader(SESSION_COOKIE_NAME, sessionId, {
        httpOnly: true,
        secure: config.cookieSecure,
        sameSite: config.cookieSameSite,
        maxAgeSec: config.sessionTtlMinutes * 60,
      })
    );

    recordAudit(hbysDb, {
      actorUserId: userId,
      actorName: String(userRow['name']),
      action: 'LOGIN_SUCCESS',
      entityType: 'auth',
      entityId: userId,
      status: 'Başarılı',
    });

    res.json({
      user: {
        id: userId,
        name: String(userRow['name']),
        email: String(userRow['email']),
        role: String(userRow['primary_role']),
        roles: roles.filter((r) => r !== String(userRow['primary_role'])),
        department: String(userRow['department']),
        specialization: userRow['specialization'] ? String(userRow['specialization']) : undefined,
        aktif: true,
      },
      permissions,
      csrfToken,
      expiresAt: expiresAt.toISOString(),
    });
  });

  router.post('/auth/logout', requireAuth, (req, res) => {
    hbysDb.db
      .prepare('UPDATE sessions SET revoked_at = ? WHERE id = ?')
      .run(new Date().toISOString(), req.auth!.sessionId);

    res.setHeader(
      'Set-Cookie',
      buildSetCookieHeader(SESSION_COOKIE_NAME, '', {
        httpOnly: true,
        secure: config.cookieSecure,
        sameSite: config.cookieSameSite,
        maxAgeSec: 0,
      })
    );

    recordAudit(hbysDb, {
      actorUserId: req.auth!.userId,
      actorName: req.auth!.name,
      action: 'LOGOUT',
      entityType: 'auth',
      entityId: req.auth!.userId,
      status: 'Başarılı',
    });

    res.json({ ok: true });
  });

  router.get('/auth/me', requireAuth, (req, res) => {
    const auth = req.auth!;
    res.json({
      user: {
        id: auth.userId,
        name: auth.name,
        email: auth.email,
        role: auth.primaryRole,
        roles: auth.roles.filter((r) => r !== auth.primaryRole),
        department: auth.department,
        specialization: auth.specialization ?? undefined,
        aktif: true,
      },
      permissions: auth.permissions,
      csrfToken: auth.csrfToken,
      patientId: auth.patientId,
      doctorId: auth.doctorId,
    });
  });

  // --- Admin User, Role & Audit CRUD ---

  router.get('/admin/users', requirePermission('admin:manage'), (_req, res) => {
    const users = hbysDb.db
      .prepare('SELECT id, name, email, primary_role, department, specialization, aktif, created_at FROM users ORDER BY created_at DESC')
      .all();
    const userRoles = hbysDb.db.prepare('SELECT user_id, role_id FROM user_roles').all();
    const roleMap = new Map<string, string[]>();
    for (const ur of userRoles) {
      const uid = String(ur['user_id']);
      const list = roleMap.get(uid) ?? [];
      list.push(String(ur['role_id']));
      roleMap.set(uid, list);
    }

    res.json(
      users.map((u) => {
        const id = String(u['id']);
        const primary = String(u['primary_role']);
        const extras = (roleMap.get(id) ?? []).filter((r) => r !== primary);
        return {
          id,
          name: String(u['name']),
          email: String(u['email']),
          role: primary,
          roles: extras.length > 0 ? extras : undefined,
          department: String(u['department']),
          specialization: u['specialization'] ? String(u['specialization']) : undefined,
          aktif: Number(u['aktif']) === 1,
        };
      })
    );
  });

  router.post('/admin/users', requirePermission('admin:manage'), (req, res) => {
    const name = String(req.body?.name || '').trim();
    const email = String(req.body?.email || '').trim().toLowerCase();
    const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';
    const role = String(req.body?.role || '').trim();
    const extraRoles = Array.isArray(req.body?.roles) ? req.body.roles.map(String) : [];
    const department = String(req.body?.department || 'Genel').trim();
    const aktif = req.body?.aktif === false ? 0 : 1;

    if (!name || !email || !role) {
      res.status(400).json({ error: 'Ad, e-posta ve ana rol zorunludur.' });
      return;
    }
    if (!rawPassword) {
      res.status(400).json({ error: 'Yeni kullanıcı oluştururken parola zorunludur.' });
      return;
    }
    const pwError = validateStrongPassword(rawPassword);
    if (pwError) {
      res.status(400).json({ error: pwError });
      return;
    }

    const allRoles = Array.from(new Set([role, ...extraRoles]));
    for (const r of allRoles) {
      const exists = hbysDb.db.prepare('SELECT id FROM roles WHERE id = ?').get(r);
      if (!exists) {
        res.status(400).json({ error: `Geçersiz rol: ${r}` });
        return;
      }
    }

    const existingEmail = hbysDb.db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existingEmail) {
      res.status(409).json({ error: 'Bu e-posta adresi zaten kayıtlı.' });
      return;
    }

    const id = generateId('usr');
    const now = new Date().toISOString();
    const pwHash = hashPassword(rawPassword);

    hbysDb.withTransaction(() => {
      hbysDb.db
        .prepare(
          `INSERT INTO users (id, name, email, password_hash, primary_role, department, aktif, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(id, name, email, pwHash, role, department, aktif, now, now);

      const insUr = hbysDb.db.prepare('INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)');
      for (const r of allRoles) {
        insUr.run(id, r);
      }

      recordAudit(hbysDb, {
        actorUserId: req.auth!.userId,
        actorName: req.auth!.name,
        action: 'USER_CREATED',
        entityType: 'user',
        entityId: id,
        status: 'Başarılı',
        details: { email, roles: allRoles, aktif: aktif === 1 },
      });
    });

    res.status(201).json({
      id,
      name,
      email,
      role,
      roles: allRoles.filter((r) => r !== role),
      department,
      aktif: aktif === 1,
    });
  });

  router.patch('/admin/users/:id', requirePermission('admin:manage'), (req, res) => {
    const targetId = String(req.params['id']);
    const existing = hbysDb.db
      .prepare('SELECT id, name, email, primary_role, department, aktif FROM users WHERE id = ?')
      .get(targetId);

    if (!existing) {
      res.status(404).json({ error: 'Kullanıcı bulunamadı.' });
      return;
    }

    const currentRoleRows = hbysDb.db.prepare('SELECT role_id FROM user_roles WHERE user_id = ?').all(targetId);
    const currentRoles = Array.from(
      new Set([String(existing['primary_role']), ...currentRoleRows.map((r) => String(r['role_id']))])
    );

    const nextPrimary = req.body?.role ? String(req.body.role).trim() : String(existing['primary_role']);
    const nextExtra = Array.isArray(req.body?.roles)
      ? req.body.roles.map(String)
      : currentRoles.filter((r) => r !== String(existing['primary_role']));
    const nextRoles = Array.from(new Set([nextPrimary, ...nextExtra]));
    const nextAktif = req.body?.aktif !== undefined ? (req.body.aktif ? 1 : 0) : Number(existing['aktif']);
    const nextName = req.body?.name ? String(req.body.name).trim() : String(existing['name']);
    const nextDept = req.body?.department ? String(req.body.department).trim() : String(existing['department']);

    for (const r of nextRoles) {
      if (!hbysDb.db.prepare('SELECT id FROM roles WHERE id = ?').get(r)) {
        res.status(400).json({ error: `Geçersiz rol: ${r}` });
        return;
      }
    }

    const hadAdmin = currentRoles.includes('admin');
    const willHaveAdmin = nextRoles.includes('admin');

    try {
      hbysDb.withTransaction(() => {
        if (hadAdmin && (!willHaveAdmin || nextAktif === 0)) {
          const otherAdmins = hbysDb.db
            .prepare(
              `SELECT COUNT(DISTINCT u.id) as cnt
               FROM users u
               JOIN user_roles ur ON ur.user_id = u.id
               WHERE u.id != ? AND u.aktif = 1 AND ur.role_id = 'admin'`
            )
            .get(targetId);

          if (!otherAdmins || Number(otherAdmins['cnt']) === 0) {
            recordAudit(hbysDb, {
              actorUserId: req.auth!.userId,
              actorName: req.auth!.name,
              action: 'LAST_ADMIN_PROTECTION',
              entityType: 'user',
              entityId: targetId,
              status: 'Engellendi',
            });
            throw Object.assign(
              new Error('Son aktif sistem yöneticisi pasifleştirilemez veya yetkisi kaldırılamaz.'),
              { statusCode: 409 }
            );
          }
        }

        const now = new Date().toISOString();
        hbysDb.db
          .prepare('UPDATE users SET name = ?, primary_role = ?, department = ?, aktif = ?, updated_at = ? WHERE id = ?')
          .run(nextName, nextPrimary, nextDept, nextAktif, now, targetId);

        hbysDb.db.prepare('DELETE FROM user_roles WHERE user_id = ?').run(targetId);
        const insUr = hbysDb.db.prepare('INSERT INTO user_roles (user_id, role_id) VALUES (?, ?)');
        for (const r of nextRoles) {
          insUr.run(targetId, r);
        }

        // If user is deactivated, revoke all active sessions immediately
        if (nextAktif === 0) {
          hbysDb.db
            .prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL')
            .run(now, targetId);
        }

        recordAudit(hbysDb, {
          actorUserId: req.auth!.userId,
          actorName: req.auth!.name,
          action: 'USER_UPDATED',
          entityType: 'user',
          entityId: targetId,
          status: 'Başarılı',
          details: { roles: nextRoles, aktif: nextAktif === 1 },
        });
      });

      res.json({
        id: targetId,
        name: nextName,
        email: String(existing['email']),
        role: nextPrimary,
        roles: nextRoles.filter((r) => r !== nextPrimary),
        department: nextDept,
        aktif: nextAktif === 1,
      });
    } catch (err: unknown) {
      const status = (err as { statusCode?: number }).statusCode || 500;
      res.status(status).json({ error: (err as Error).message });
    }
  });

  router.post('/admin/users/:id/reset-password', requirePermission('admin:manage'), (req, res) => {
    const targetId = String(req.params['id']);
    const rawPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    const pwError = validateStrongPassword(rawPassword);
    if (pwError) {
      res.status(400).json({ error: pwError });
      return;
    }

    const existing = hbysDb.db.prepare('SELECT id, email FROM users WHERE id = ?').get(targetId);
    if (!existing) {
      res.status(404).json({ error: 'Kullanıcı bulunamadı.' });
      return;
    }

    const now = new Date().toISOString();
    const pwHash = hashPassword(rawPassword);

    hbysDb.withTransaction(() => {
      hbysDb.db
        .prepare('UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?')
        .run(pwHash, now, targetId);
      hbysDb.db.prepare('DELETE FROM sessions WHERE user_id = ?').run(targetId);

      recordAudit(hbysDb, {
        actorUserId: req.auth!.userId,
        actorName: req.auth!.name,
        action: 'USER_PASSWORD_RESET',
        entityType: 'user',
        entityId: targetId,
        status: 'Başarılı',
        details: { email: String(existing['email']), sessionsRevoked: true },
      });
    });

    res.json({ ok: true, id: targetId, sessionsRevoked: true });
  });

  router.get('/admin/roles', requirePermission('admin:manage'), (_req, res) => {
    const roles = hbysDb.db.prepare('SELECT id, label, default_route, is_system FROM roles ORDER BY is_system DESC, id ASC').all();
    const perms = hbysDb.db.prepare('SELECT role_id, permission_key FROM role_permissions').all();
    const permMap = new Map<string, string[]>();
    for (const p of perms) {
      const rid = String(p['role_id']);
      const list = permMap.get(rid) ?? [];
      list.push(String(p['permission_key']));
      permMap.set(rid, list);
    }
    res.json(
      roles.map((r) => ({
        id: String(r['id']),
        label: String(r['label']),
        defaultRoute: String(r['default_route']),
        isSystem: Number(r['is_system']) === 1,
        permissions: permMap.get(String(r['id'])) ?? [],
      }))
    );
  });

  router.post('/admin/roles', requirePermission('admin:manage'), (req, res) => {
    const id = String(req.body?.id || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_]/g, '_');
    const label = String(req.body?.label || '').trim();
    const defaultRoute = String(req.body?.defaultRoute || '/dashboard').trim();
    const permissions = Array.isArray(req.body?.permissions)
      ? Array.from(new Set<string>(req.body.permissions.map((p: unknown) => String(p))))
      : [];

    if (!id || !label) {
      res.status(400).json({ error: 'Rol kodu ve adı zorunludur.' });
      return;
    }
    if (hbysDb.db.prepare('SELECT id FROM roles WHERE id = ?').get(id)) {
      res.status(409).json({ error: 'Bu rol kodu zaten mevcut.' });
      return;
    }

    const validPerms = new Set(hbysDb.db.prepare('SELECT key FROM permissions').all().map((p) => String(p['key'])));
    for (const perm of permissions) {
      if (!validPerms.has(perm)) {
        res.status(400).json({ error: `Geçersiz izin: ${perm}` });
        return;
      }
    }

    const now = new Date().toISOString();
    hbysDb.withTransaction(() => {
      hbysDb.db
        .prepare('INSERT INTO roles (id, label, default_route, is_system, created_at, updated_at) VALUES (?, ?, ?, 0, ?, ?)')
        .run(id, label, defaultRoute, now, now);
      const ins = hbysDb.db.prepare('INSERT INTO role_permissions (role_id, permission_key) VALUES (?, ?)');
      for (const perm of permissions) {
        ins.run(id, perm);
      }
      recordAudit(hbysDb, {
        actorUserId: req.auth!.userId,
        actorName: req.auth!.name,
        action: 'ROLE_CREATED',
        entityType: 'role',
        entityId: id,
        status: 'Başarılı',
        details: { permissions },
      });
    });

    res.status(201).json({ id, label, defaultRoute, isSystem: false, permissions });
  });

  router.patch('/admin/roles/:id', requirePermission('admin:manage'), (req, res) => {
    const roleId = String(req.params['id']);
    const existing = hbysDb.db.prepare('SELECT id, label, default_route, is_system FROM roles WHERE id = ?').get(roleId);
    if (!existing) {
      res.status(404).json({ error: 'Rol bulunamadı.' });
      return;
    }

    const label = req.body?.label ? String(req.body.label).trim() : String(existing['label']);
    const defaultRoute = req.body?.defaultRoute ? String(req.body.defaultRoute).trim() : String(existing['default_route']);
    let permissions: string[] | null = Array.isArray(req.body?.permissions)
      ? Array.from(new Set<string>(req.body.permissions.map((p: unknown) => String(p))))
      : null;

    if (permissions) {
      if (roleId === 'admin' && !permissions.includes('admin:manage')) {
        permissions = ['admin:manage', ...permissions];
      }
      const validPerms = new Set(hbysDb.db.prepare('SELECT key FROM permissions').all().map((p) => String(p['key'])));
      for (const perm of permissions) {
        if (!validPerms.has(perm)) {
          res.status(400).json({ error: `Geçersiz izin: ${perm}` });
          return;
        }
      }
    }

    const now = new Date().toISOString();
    hbysDb.withTransaction(() => {
      hbysDb.db
        .prepare('UPDATE roles SET label = ?, default_route = ?, updated_at = ? WHERE id = ?')
        .run(label, defaultRoute, now, roleId);

      if (permissions) {
        hbysDb.db.prepare('DELETE FROM role_permissions WHERE role_id = ?').run(roleId);
        const ins = hbysDb.db.prepare('INSERT INTO role_permissions (role_id, permission_key) VALUES (?, ?)');
        for (const perm of permissions) {
          ins.run(roleId, perm);
        }
      }

      recordAudit(hbysDb, {
        actorUserId: req.auth!.userId,
        actorName: req.auth!.name,
        action: 'ROLE_UPDATED',
        entityType: 'role',
        entityId: roleId,
        status: 'Başarılı',
        details: { permissions: permissions ?? undefined },
      });
    });

    const finalPerms = hbysDb.db
      .prepare('SELECT permission_key FROM role_permissions WHERE role_id = ?')
      .all(roleId)
      .map((p) => String(p['permission_key']));

    res.json({
      id: roleId,
      label,
      defaultRoute,
      isSystem: Number(existing['is_system']) === 1,
      permissions: finalPerms,
    });
  });

  router.get('/admin/audit-logs', requirePermission('admin:manage'), (_req, res) => {
    const rows = hbysDb.db
      .prepare('SELECT id, actor_name, action, entity_type, entity_id, status, details_json, created_at FROM audit_logs ORDER BY created_at DESC LIMIT 100')
      .all();
    res.json(
      rows.map((r) => ({
        id: String(r['id']),
        actor: String(r['actor_name']),
        action: String(r['action']),
        target: `${String(r['entity_type'])}${r['entity_id'] ? ':' + String(r['entity_id']) : ''}`,
        status: String(r['status']),
        timestamp: String(r['created_at']),
        details: r['details_json'] ? JSON.parse(String(r['details_json'])) : undefined,
      }))
    );
  });

  return router;
}
