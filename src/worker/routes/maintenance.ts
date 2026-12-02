import { Hono } from 'hono';
import { Env } from '../env';
import { auditMiddleware } from '../middleware/audit';

export const maintenanceRoutes = new Hono<{ Bindings: Env }>();

maintenanceRoutes.use('*', auditMiddleware('maintenance'));

// List maintenance orders
maintenanceRoutes.get('/orders', async (c) => {
  const { status, unit_id } = c.req.query();
  let query = `
    SELECT mo.*, u.unit_code, u.unit_name, u1.full_name as technician_name, u2.full_name as supervisor_name
    FROM maintenance_orders mo
    LEFT JOIN units u ON mo.unit_id = u.id
    LEFT JOIN users u1 ON mo.technician_id = u1.id
    LEFT JOIN users u2 ON mo.supervisor_id = u2.id
    WHERE 1=1
  `;
  const params: string[] = [];

  if (status) {
    query += ' AND mo.status = ?';
    params.push(status);
  }
  if (unit_id) {
    query += ' AND mo.unit_id = ?';
    params.push(unit_id);
  }

  query += ' ORDER BY mo.scheduled_date ASC, mo.created_at DESC';
  const orders = await c.env.DB.prepare(query).bind(...params).all();
  return c.json({ status: 'success', data: orders.results });
});

// Create maintenance order
maintenanceRoutes.post('/orders', async (c) => {
  try {
    const body = await c.req.json();
    const { maintenance_plan_id, unit_id, maintenance_type, description, technician_id, supervisor_id, scheduled_date, status, priority } = body;

    if (!maintenance_plan_id || !unit_id) {
      return c.json({ error: 'Bad Request', message: 'maintenance_plan_id dan unit_id wajib diisi' }, 400);
    }

    const orderId = `mord_${Date.now()}`;
    await c.env.DB.prepare(`
      INSERT INTO maintenance_orders (id, maintenance_plan_id, unit_id, maintenance_type, description, technician_id, supervisor_id, scheduled_date, status, priority, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).bind(orderId, maintenance_plan_id, unit_id, maintenance_type || null, description || null, technician_id || null, supervisor_id || null, scheduled_date || null, status || 'pending', priority || 'medium').run();

    return c.json({ status: 'success', message: 'Work order berhasil dibuat', data: { id: orderId } }, 201);
  } catch (err: any) {
    return c.json({ error: 'Internal Error', message: err.message }, 500);
  }
});

// Complete maintenance order
maintenanceRoutes.put('/orders/:id/complete', async (c) => {
  try {
    const id = c.req.param('id');
    const { completed_date, completion_notes, downtime_hours, cost, parts_used } = body;

    await c.env.DB.prepare(`
      UPDATE maintenance_orders SET status = 'completed', completed_date = ?, completion_notes = ?, downtime_hours = ?, cost = ?, parts_used = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
    `).bind(completed_date || null, completion_notes || null, downtime_hours || null, cost || null, parts_used ? JSON.stringify(parts_used) : null, id).run();

    return c.json({ status: 'success', message: 'Work order selesai' });
  } catch (err: any) {
    return c.json({ error: 'Internal Error', message: err.message }, 500);
  }
});

// Function tests
maintenanceRoutes.get('/function-tests', async (c) => {
  const tests = await c.env.DB.prepare(`
    SELECT ft.*, mo.unit_id, u.unit_code, u.unit_name
    FROM function_tests ft
    LEFT JOIN maintenance_orders mo ON ft.maintenance_order_id = mo.id
    LEFT JOIN units u ON mo.unit_id = u.id
    ORDER BY ft.due_date ASC
  `).all();
  return c.json({ status: 'success', data: tests.results });
});

export default maintenanceRoutes;