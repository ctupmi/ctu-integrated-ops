import { Hono } from 'hono';
import { Env } from '../env';
import { auditMiddleware } from '../middleware/audit';
import { requirePermission } from '../middleware/auth';
import { hashPassword } from '../utils/crypto';
import { v4 as uuidv4 } from 'uuid';

export const userRoutes = new Hono<{ Bindings: Env }>();

// Apply audit middleware to users module
userRoutes.use('*', auditMiddleware('user'));

// List all users
userRoutes.get('/', requirePermission('user:view'), async (c) => {
  const users = await c.env.DB.prepare(`
    SELECT u.id, u.username, u.email, u.full_name, u.employee_id, u.phone, u.status, u.last_login, u.created_at,
           r.id as role_id, r.name as role_name,
           d.id as department_id, d.name as department_name,
           l.id as location_id, l.name as location_name
    FROM users u
    JOIN roles r ON u.role_id = r.id
    LEFT JOIN departments d ON u.department_id = d.id
    LEFT JOIN locations l ON u.location_id = l.id
    ORDER BY u.created_at DESC
  `).all();

  return c.json({ status: 'success', data: users.results });
});

// Create new user
userRoutes.post('/', requirePermission('user:add'), async (c) => {
  try {
    const body = await c.req.json();
    const { username, email, password, full_name, employee_id, phone, role_id, department_id, location_id } = body;

    if (!username || !email || !password || !full_name || !role_id) {
      return c.json({ error: 'Bad Request', message: 'Bidang username, email, password, nama lengkap, dan peran wajib diisi' }, 400);
    }

    // Check duplicate
    const existing = await c.env.DB.prepare(`SELECT id FROM users WHERE username = ? OR email = ?`).bind(username, email).first();
    if (existing) {
      return c.json({ error: 'Conflict', message: 'Username atau email sudah digunakan' }, 409);
    }

    const userId = `usr_${uuidv4().substring(0, 8)}`;
    const passHash = await hashPassword(password);

    await c.env.DB.prepare(`
      INSERT INTO users (id, username, email, password_hash, full_name, employee_id, phone, role_id, department_id, location_id, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')
    `).bind(userId, username, email, passHash, full_name, employee_id || null, phone || null, role_id, department_id || null, location_id || null).run();

    await c.env.DB.prepare(`INSERT INTO user_profiles (user_id) VALUES (?)`).bind(userId).run();

    return c.json({ status: 'success', message: 'User berhasil dibuat', data: { id: userId, username, email } }, 201);
  } catch (err: any) {
    return c.json({ error: 'Internal Error', message: err.message }, 500);
  }
});

// Update user
userRoutes.put('/:id', requirePermission('user:edit'), async (c) => {
  try {
    const id = c.req.param('id');
    const body = await c.req.json();
    const { full_name, email, phone, role_id, department_id, location_id, status, password } = body;

    const user = await c.env.DB.prepare(`SELECT id FROM users WHERE id = ?`).bind(id).first();
    if (!user) {
      return c.json({ error: 'Not Found', message: 'User tidak ditemukan' }, 404);
    }

    if (password) {
      const passHash = await hashPassword(password);
      await c.env.DB.prepare(`UPDATE users SET password_hash = ? WHERE id = ?`).bind(passHash, id).run();
    }

    await c.env.DB.prepare(`
      UPDATE users
      SET full_name = COALESCE(?, full_name),
          email = COALESCE(?, email),
          phone = COALESCE(?, phone),
          role_id = COALESCE(?, role_id),
          department_id = COALESCE(?, department_id),
          location_id = COALESCE(?, location_id),
          status = COALESCE(?, status),
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).bind(full_name, email, phone, role_id, department_id, location_id, status, id).run();

    return c.json({ status: 'success', message: 'Data user berhasil diperbarui' });
  } catch (err: any) {
    return c.json({ error: 'Internal Error', message: err.message }, 500);
  }
});

// Delete user
userRoutes.delete('/:id', requirePermission('user:delete'), async (c) => {
  const id = c.req.param('id');
  const user = await c.env.DB.prepare(`SELECT id FROM users WHERE id = ?`).bind(id).first();
  if (!user) {
    return c.json({ error: 'Not Found', message: 'User tidak ditemukan' }, 404);
  }

  await c.env.DB.prepare(`DELETE FROM users WHERE id = ?`).bind(id).run();
  return c.json({ status: 'success', message: 'User berhasil dihapus' });
});

// Get user roles
userRoutes.get('/roles/all', requirePermission('user:view'), async (c) => {
  const roles = await c.env.DB.prepare(`SELECT * FROM roles ORDER BY name ASC`).all();
  return c.json({ status: 'success', data: roles.results });
});

// Get permissions
userRoutes.get('/permissions/all', requirePermission('user:view'), async (c) => {
  const permissions = await c.env.DB.prepare(`SELECT * FROM permissions ORDER BY module ASC, name ASC`).all();
  return c.json({ status: 'success', data: permissions.results });
});

export default userRoutes;