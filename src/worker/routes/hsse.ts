import { Hono } from 'hono';
import { Env } from '../env';
import { auditMiddleware } from '../middleware/audit';

export const hsseRoutes = new Hono<{ Bindings: Env }>();

hsseRoutes.use('*', auditMiddleware('hsse'));

// List all HSSE observations
hsseRoutes.get('/', async (c) => {
  const observations = await c.env.DB.prepare(`
    SELECT o.*, l.name as location_name, u.name as unit_name, u2.full_name as reporter_name
    FROM hsse_observations o
    LEFT JOIN locations l ON o.location_id = l.id
    LEFT JOIN units u ON o.unit_id = u.id
    LEFT JOIN users u2 ON o.reporter_id = u2.id
    ORDER BY o.observation_date DESC
  `).all();
  return c.json({ status: 'success', data: observations.results });
});

// Get observation by ID
hsseRoutes.get('/:id', async (c) => {
  const id = c.req.param('id');
  const observation = await c.env.DB.prepare(`
    SELECT o.*, l.name as location_name, u.name as unit_name, u2.full_name as reporter_name
    FROM hsse_observations o
    LEFT JOIN locations l ON o.location_id = l.id
    LEFT JOIN units u ON o.unit_id = u.id
    LEFT JOIN users u2 ON o.reporter_id = u2.id
    WHERE o.id = ?
  `).bind(id).first();
  if (!observation) return c.json({ error: 'Not Found', message: 'Observasi tidak ditemukan' }, 404);
  return c.json({ status: 'success', data: observation });
});

// Create HSSE observation
hsseRoutes.post('/', async (c) => {
  try {
    const body = await c.req.json();
    const { location_id, unit_id, observation_type, description, risk_level, reporter_id } = body;

    if (!location_id || !unit_id || !observation_type || !description) {
      return c.json({ error: 'Bad Request', message: 'location_id, unit_id, observation_type, dan description wajib diisi' }, 400);
    }

    const observationId = `obs_${Date.now()}`;
    await c.env.DB.prepare(`
      INSERT INTO hsse_observations (id, location_id, unit_id, observation_type, description, risk_level, reporter_id, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'open', CURRENT_TIMESTAMP)
    `).bind(observationId, location_id, unit_id, observation_type, description, risk_level || 'low', reporter_id || c.get('user').id).run();

    return c.json({ status: 'success', message: 'Observasi berhasil dibuat', data: { id: observationId } }, 201);
  } catch (err: any) {
    return c.json({ error: 'Internal Error', message: err.message }, 500);
  }
});

// Update observation
hsseRoutes.put('/:id', async (c) => {
  try {
    const id = c.req.param('id');
    const body = await c.req.json();
    const { location_id, unit_id, observation_type, description, risk_level, status, closed_date, closed_by } = body;

    const existing = await c.env.DB.prepare(`SELECT id FROM hsse_observations WHERE id = ?`).bind(id).first();
    if (!existing) return c.json({ error: 'Not Found', message: 'Observasi tidak ditemukan' }, 404);

    await c.env.DB.prepare(`
      UPDATE hsse_observations SET location_id = COALESCE(?, location_id),
        unit_id = COALESCE(?, unit_id),
        observation_type = COALESCE(?, observation_type),
        description = COALESCE(?, description),
        risk_level = COALESCE(?, risk_level),
        status = COALESCE(?, status),
        closed_date = COALESCE(?, closed_date),
        closed_by = COALESCE(?, closed_by),
        updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).bind(location_id, unit_id, observation_type, description, risk_level, status, closed_date, closed_by, id).run();

    return c.json({ status: 'success', message: 'Observasi berhasil diperbarui' });
  } catch (err: any) {
    return c.json({ error: 'Internal Error', message: err.message }, 500);
  }
});

// Get incidents
hsseRoutes.get('/incidents', async (c) => {
  const incidents = await c.env.DB.prepare(`
    SELECT i.*, p.full_name as personnel_name, l.name as location_name, u.name as unit_name
    FROM incidents i
    LEFT JOIN personnel p ON i.personnel_id = p.id
    LEFT JOIN locations l ON i.location_id = l.id
    LEFT JOIN units u ON i.unit_id = u.id
    ORDER BY i.incident_date DESC
  `).all();
  return c.json({ status: 'success', data: incidents.results });
});

// Create incident
hsseRoutes.post('/incidents', async (c) => {
  try {
    const body = await c.req.json();
    const { personnel_id, location_id, unit_id, incident_type, incident_date, description, root_cause, immediate_action, severity, reported_by } = body;

    if (!personnel_id || !incident_type || !incident_date || !description) {
      return c.json({ error: 'Bad Request', message: 'personnel_id, incident_type, incident_date, dan description wajib diisi' }, 400);
    }

    const incidentId = `inc_${Date.now()}`;
    await c.env.DB.prepare(`
      INSERT INTO incidents (id, incident_type, personnel_id, location_id, unit_id, incident_date, description, root_cause, immediate_action, severity, reported_by, status, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', CURRENT_TIMESTAMP)
    `).bind(incidentId, incident_type, personnel_id, location_id, unit_id, incident_date, description, root_cause || null, immediate_action || null, severity || 'low', reported_by || c.get('user').id).run();

    return c.json({ status: 'success', message: 'Insiden berhasil dicatat', data: { id: incidentId } }, 201);
  } catch (err: any) {
    return c.json({ error: 'Internal Error', message: err.message }, 500);
  }
});

// Get incidents by type
hsseRoutes.get('/incidents/:type', async (c) => {
  const incidentType = c.req.param('type');
  const incidents = await c.env.DB.prepare(`
    SELECT i.*, p.full_name as personnel_name, l.name as location_name, u.name as unit_name
    FROM incidents i
    LEFT JOIN personnel p ON i.personnel_id = p.id
    LEFT JOIN locations l ON i.location_id = l.id
    LEFT JOIN units u ON i.unit_id = u.id
    WHERE i.incident_type = ?
    ORDER BY i.incident_date DESC
  `).bind(incidentType).all();
  return c.json({ status: 'success', data: incidents.results });
});

// Get incidents by personnel
hsseRoutes.get('/incidents/personnel/:id', async (c) => {
  const personnelId = c.req.param('id');
  const incidents = await c.env.DB.prepare(`
    SELECT i.*, p.full_name as personnel_name, l.name as location_name, u.name as unit_name
    FROM incidents i
    LEFT JOIN personnel p ON i.personnel_id = p.id
    LEFT JOIN locations l ON i.location_id = l.id
    LEFT JOIN units u ON i.unit_id = u.id
    WHERE i.personnel_id = ?
    ORDER BY i.incident_date DESC
  `).bind(personnelId).all();
  return c.json({ status: 'success', data: incidents.results });
});

export default hsseRoutes;