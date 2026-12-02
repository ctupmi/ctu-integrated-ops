import { Context, Next } from 'hono';
import { Env, UserContext } from '../env';
import { extractTokenFromHeader, verifyToken } from './auth';

// Extend Hono context variable map
declare module 'hono' {
  interface ContextVariableMap {
    user: UserContext;
  }
}

export async function authMiddleware(c: Context<{ Bindings: Env }>, next: Next) {
  const authHeader = c.req.header('Authorization');
  const token = extractTokenFromHeader(authHeader);

  if (!token) {
    return c.json({ error: 'Unauthorized', message: 'Token tidak ditemukan' }, 401);
  }

  const payload = await verifyToken(token, c.env);
  if (!payload) {
    return c.json({ error: 'Unauthorized', message: 'Token tidak valid' }, 401);
  }

  const user: UserContext = {
    id: payload.id as string,
    username: payload.username as string,
    email: (payload.email as string) || '',
    full_name: (payload.full_name as string) || '',
    role_id: payload.role_id as string,
    role_name: payload.role_name as any,
    department_id: payload.department_id as string,
    location_id: payload.location_id as string,
    permissions: (payload.permissions as string[]) || [],
  };

  c.set('user', user);
  await next();
}

export function requirePermission(permissionName: string) {
  return async (c: Context<{ Bindings: Env }>, next: Next) => {
    const user = c.get('user');

    if (!user) {
      return c.json({ error: 'Unauthorized', message: 'User context tidak ditemukan' }, 401);
    }

    if (user.role_name === 'Super Admin') {
      return await next();
    }

    if (!user.permissions.includes(permissionName)) {
      return c.json({
        error: 'Forbidden',
        message: `Anda tidak memiliki izin (${permissionName}) untuk mengakses fungsi ini`
      }, 403);
    }

    await next();
  };
}

export function requireAnyPermission(permissionNames: string[]) {
  return async (c: Context<{ Bindings: Env }>, next: Next) => {
    const user = c.get('user');

    if (!user) {
      return c.json({ error: 'Unauthorized', message: 'User context tidak ditemukan' }, 401);
    }

    const hasPermission = permissionNames.some(p => user.permissions.includes(p));
    if (!hasPermission) {
      return c.json({
        error: 'Forbidden',
        message: 'Anda tidak memiliki izin untuk mengakses fungsi ini'
      }, 403);
    }

    await next();
  };
}

export function requireAllPermissions(permissionNames: string[]) {
  return async (c: Context<{ Bindings: Env }>, next: Next) => {
    const user = c.get('user');

    if (!user) {
      return c.json({ error: 'Unauthorized', message: 'User context tidak ditemukan' }, 401);
    }

    const missingPermissions = permissionNames.filter(p => !user.permissions.includes(p));
    if (missingPermissions.length > 0) {
      return c.json({
        error: 'Forbidden',
        message: `Anda tidak memiliki izin berikut: ${missingPermissions.join(', ')}`
      }, 403);
    }

    await next();
  };
}

export function requireRole(allowedRoles: string[]) {
  return async (c: Context<{ Bindings: Env }>, next: Next) => {
    const user = c.get('user');

    if (!user) {
      return c.json({ error: 'Unauthorized', message: 'User context tidak ditemukan' }, 401);
    }

    if (user.role_name === 'Super Admin' || allowedRoles.includes(user.role_name)) {
      return await next();
    }

    return c.json({
      error: 'Forbidden',
      message: 'Peran anda tidak diizinkan untuk mengakses resource ini'
    }, 403);
  };
}