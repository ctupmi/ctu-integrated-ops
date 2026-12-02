import { Context, Next } from 'hono';
import { extractTokenFromHeader, verifyToken } from '../utils/crypto';
import { Env, UserContext } from '../env';

declare module 'hono' {
  interface ContextVariableMap {
    user: UserContext;
  }
}

export async function authMiddleware(c: Context<{ Bindings: Env }>, next: Next) {
  const authHeader = c.req.header('Authorization');
  const token = extractTokenFromHeader(authHeader);

  if (!token) {
    return c.json({ error: 'Unauthorized', message: 'Token otentikasi tidak ditemukan' }, 401);
  }

  const payload = await verifyToken(token, c.env);
  if (!payload) {
    return c.json({ error: 'Unauthorized', message: 'Token otentikasi tidak valid atau telah kadaluwarsa' }, 401);
  }

  // Set user context in Hono state
  c.set('user', {
    id: payload.id as string,
    username: payload.username as string,
    email: payload.email as string || '',
    full_name: payload.full_name as string || '',
    role_id: payload.role_id as string,
    role_name: payload.role_name as any,
    department_id: payload.department_id as string,
    location_id: payload.location_id as string,
    permissions: (payload.permissions as string[]) || [],
  });

  await next();
}

export function requirePermission(permissionName: string) {
  return async (c: Context<{ Bindings: Env }>, next: Next) => {
    const user = c.get('user');

    if (!user) {
      return c.json({ error: 'Unauthorized', message: 'User context tidak ditemukan' }, 401);
    }

    // Super Admin has unrestricted access
    if (user.role_name === 'Super Admin') {
      return await next();
    }

    // Check specific permission
    if (!user.permissions.includes(permissionName)) {
      return c.json({
        error: 'Forbidden',
        message: `Anda tidak memiliki izin (${permissionName}) untuk mengakses fungsi ini`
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