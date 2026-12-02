import { Hono } from 'hono';
import { Env } from '../env';
import { auditMiddleware } from '../middleware/audit';
import { requirePermission } from '../middleware/auth';

export const unitRoutes = new Hono<{ Bindings: Env }>();

unitRoutes.use('*', auditMiddleware('unit'));

// Get all units
unitRoutes.get('/', requirePermission('unit:view'), async (c) => {
  const units = await c.env.DB.prepare(`
    SELECT u.*, l.name as location_name, l.code as location_code
    FROM units u
    LEFT JOIN locations l ON u.location_id = l.id
    ORDER BY u.unit_code ASC
  `).all();
  return c.json({ status: 'success', data: units.results });
});

// Get unit by ID
unitRoutes.get('/:id', async (c) => {
  const id = c.req.param('id');
  const unit = await c.env.DB.prepare(`
    SELECT u.*, l.name as location_name, l.code as location_code
    FROM units u
    LEFT JOIN locations l ON u.location_id = l.id
    WHERE u.id = ?
  `).bind(id).first();
  if (!unit) return c.json({ error: 'Not Found', message: 'Unit tidak ditemukan' }, 404);
  return c.json({ status: 'success', data: unit });
});

// Create unit
unitRoutes.post('/', requirePermission('unit:add'), async (c) => {
  try {
    const body = await c.req.json();
    const { unit_code, unit_name, unit_type, location_id, description, operational_status, active_indicator } = body;

    if (!unit_code || !unit_name) {
      return c.json({ error: 'Bad Request', message: 'Kode unit dan nama unit wajib diisi' }, 400);
    }

    const unitId = `unit_${Date.now()}`;
    await c.env.DB.prepare(`
      INSERT INTO units (id, unit_code, unit_name, unit_type, location_id, description, operational_status, active_indicator, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).bind(unitId, unit_code, unit_name, unit_type || null, location_id || null, description || null, operational_status || 'operational', active_indicator || 1).run();

    return c.json({ status: 'success', message: 'Unit berhasil dibuat', data: { id: unitId } }, 201);
  } catch (err: any) {
    return c.json({ error: 'Internal Error', message: err.message }, 500);
  }
});

// Update unit
unitRoutes.put('/:id', requirePermission('unit:edit'), async (c) => {
  try {
    const id = c.req.param('id');
    const body = await c.req.json();
    const { unit_name, unit_type, location_id, description, operational_status, active_indicator } = body;

    const existing = await c.env.DB.prepare(`SELECT id FROM units WHERE id = ?`).bind(id).first();
    if (!existing) return c.json({ error: 'Not Found', message: 'Unit tidak ditemukan' }, 404);

    await c.env.DB.prepare(`
      UPDATE units SET unit_name = COALESCE(?, unit_name), unit_type = COALESCE(?, unit_type),
        location_id = COALESCE(?, location_id), description = COALESCE(?, description),
        operational_status = COALESCE(?, operational_status), active_indicator = COALESCE(?, active_indicator),
        updated_at = CURRENT_TIMESTAMP WHERE id = ?
    `).bind(unit_name, unit_type, location_id, description, operational_status, active_indicator, id).run();

    return c.json({ status: 'success', message: 'Unit berhasil diperbarui' });
  } catch (err: any) {
    return c.json({ error: 'Internal Error', message: err.message }, 500);
  }
});

// Delete unit
unitRoutes.delete('/:id', requirePermission('unit:delete'), async (c) => {
  const id = c.req.param('id');
  const existing = await c.env.DB.prepare(`SELECT id FROM units WHERE id = ?`).bind(id).first();
  if (!existing) return c.json({ error: 'Not Found', message: 'Unit tidak ditemukan' }, 404);

  await c.env.DB.prepare(`DELETE FROM units WHERE id = ?`).bind(id).run();
  return c.json({ status: 'success', message: 'Unit berhasil dihapus' });
});

// Get unit assets
unitRoutes.get('/:id/assets', async (c) => {
  const unitId = c.req.param('id');
  const assets = await c.env.DB.prepare(`
    SELECT a.* FROM assets a WHERE a.unit_id = ? ORDER BY a.asset_tag ASC
  `).bind(unitId).all();
  return c.json({ status: 'success', data: assets.results });
});

export default unitRoutes;