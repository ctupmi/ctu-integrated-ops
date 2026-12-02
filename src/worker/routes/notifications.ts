import { Hono } from 'hono';
import { Env } from '../env';
import { auditMiddleware } from '../middleware/audit';

export const notificationRoutes = new Hono<{ Bindings: Env }>();

notificationRoutes.use('*', auditMiddleware('notifications'));

// Get notifications for current user
notificationRoutes.get('/', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Unauthorized' }, 401);

  const notifications = await c.env.DB.prepare(`
    SELECT n.*, nr.category
    FROM notifications n
    JOIN notification_recipients nr ON n.id = nr.notification_id
    WHERE nr.user_id = ?
    ORDER BY n.created_at DESC
    LIMIT 50
  `).bind(user.id).all();

  return c.json({ status: 'success', data: notifications.results });
});

// Mark notification as read
notificationRoutes.put('/:id/read', async (c) => {
  const user = c.get('user');
  if (!user) return c.json({ error: 'Unauthorized' }, 401);

  const id = c.req.param('id');
  await c.env.DB.prepare(`
    UPDATE notification_recipients SET is_read = 1, read_at = CURRENT_TIMESTAMP
    WHERE notification_id = ? AND user_id = ?
  `).bind(id, user.id).run();

  return c.json({ status: 'success', message: 'Notifikasi ditandai sudah dibaca' });
});

// Get notification rules
notificationRoutes.get('/rules', async (c) => {
  const rules = await c.env.DB.prepare(`
    SELECT * FROM notification_rules
    ORDER BY module ASC, action ASC
  `).all();
  return c.json({ status: 'success', data: rules.results });
});

// Update notification rule
notificationRoutes.put('/rules/:id', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json();
  const { is_enabled, interval_hours, recipients } = body;

  await c.env.DB.prepare(`
    UPDATE notification_rules
    SET is_enabled = COALESCE(?, is_enabled),
        interval_hours = COALESCE(?, interval_hours),
        recipients = COALESCE(?, recipients),
        updated_at = CURRENT_TIMESTAMP
    WHERE id = ?
  `).bind(is_enabled, interval_hours, recipients ? JSON.stringify(recipients) : null, id).run();

  return c.json({ status: 'success', message: 'Aturan notifikasi diperbarui' });
});

// Get notification types
notificationRoutes.get('/types', async (c) => {
  const types = await c.env.DB.prepare(`
    SELECT * FROM notification_types
    ORDER BY category ASC, type ASC
  `).all();
  return c.json({ status: 'success', data: types.results });
});

export default notificationRoutes;