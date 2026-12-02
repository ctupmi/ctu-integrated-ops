import { Hono } from 'hono';
import { Env } from '../env';
import { verifyPassword, createAccessToken, createRefreshToken } from '../utils/crypto';
import { requirePermission, requireAnyPermission, requireAllPermissions } from '../middleware/auth';

export const authRoutes = new Hono<{ Bindings: Env }>();

// Login route
authRoutes.post('/login', async (c) => {
  try {
    const { username, password } = await c.req.json();

    if (!username || !password) {
      return c.json({ error: 'Bad Request', message: 'Username dan password wajib diisi' }, 400);
    }

    // Get user with role info
    const user = await c.env.DB.prepare(`
      SELECT u.*, r.name as role_name
      FROM users u
      JOIN roles r ON u.role_id = r.id
      WHERE u.username = ? OR u.email = ?
    `).bind(username, username).first();

    if (!user) {
      return c.json({ error: 'Unauthorized', message: 'Username atau password salah' }, 401);
    }

    if (user.status !== 'active') {
      return c.json({ error: 'Forbidden', message: 'Akun anda nonaktif' }, 403);
    }

    // Verify password
    const isValid = await verifyPassword(password, user.password_hash);
    if (!isValid) {
      return c.json({ error: 'Unauthorized', message: 'Username atau password salah' }, 401);
    }

    // Get user permissions
    let permissions: string[] = [];
    if (user.role_name === 'Super Admin') {
      const perms = await c.env.DB.prepare(`SELECT name FROM permissions`).all();
      permissions = perms.results.map(p => p.name);
    } else {
      const perms = await c.env.DB.prepare(`
        SELECT p.name
        FROM permissions p
        JOIN role_permissions rp ON p.id = rp.permission_id
        WHERE rp.role_id = ?
      `).bind(user.role_id).all();
      permissions = perms.results.map(p => p.name);
    }

    // Update last login
    await c.env.DB.prepare(`UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = ?`).bind(user.id).run();

    // Create tokens
    const accessToken = await createAccessToken({
      id: user.id,
      username: user.username,
      role_id: user.role_id,
      role_name: user.role_name,
      department_id: user.department_id,
      location_id: user.location_id,
      permissions
    }, c.env);

    const refreshToken = await createRefreshToken(user.id, c.env);

    return c.json({
      status: 'success',
      data: {
        access_token: accessToken,
        refresh_token: refreshToken,
        user: {
          id: user.id,
          username: user.username,
          full_name: user.full_name,
          email: user.email,
          role_id: user.role_id,
          role_name: user.role_name,
          department_id: user.department_id,
          location_id: user.location_id,
          permissions
        }
      }
    });

  } catch (err: any) {
    return c.json({ error: 'Internal Error', message: err.message }, 500);
  }
});

// Logout route (conceptual - token invalidation)
authRoutes.post('/logout', async (c) => {
  // In practice, this would blacklist the token
  return c.json({ status: 'success', message: 'Berhasil logout' }, 200);
});

// Profile route
authRoutes.get('/me', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Unauthorized' }, 401);

  const userProfile = await c.env.DB.prepare(`
    SELECT u.id, u.username, u.email, u.full_name, u.employee_id, u.phone, u.status, u.last_login, u.created_at,
           r.id as role_id, r.name as role_name,
           d.id as department_id, d.name as department_name,
           l.id as location_id, l.name as location_name
    FROM users u
    JOIN roles r ON u.role_id = r.id
    LEFT JOIN departments d ON u.department_id = d.id
    LEFT JOIN locations l ON u.location_id = l.id
    WHERE u.id = ?
  `).bind(user.id).first();

  return c.json({ status: 'success', data: userProfile });
});

// Test protected route
authRoutes.get('/protected', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Unauthorized' }, 401);
  return c.json({ status: 'success', user: user });
});

export default authRoutes;