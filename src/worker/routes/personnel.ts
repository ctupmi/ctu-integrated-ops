import { Hono } from 'hono';
import { Env } from '../env';
import { auditMiddleware } from '../middleware/audit';

export const personnelRoutes = new Hono<{ Bindings: Env }>();

personnelRoutes.use('*', auditMiddleware('personnel'));

// List all personnel
personnelRoutes.get('/', async (c) => {
  const personnel = await c.env.DB.prepare(`
    SELECT p.*, d.name as department_name, l.name as location_name
    FROM personnel p
    LEFT JOIN departments d ON p.department_id = d.id
    LEFT JOIN locations l ON p.location_id = l.id
    ORDER BY p.created_at DESC
  `).all();
  return c.json({ status: 'success', data: personnel.results });
});

// Get personnel by ID
personnelRoutes.get('/:id', async (c) => {
  const id = c.req.param('id');
  const personnel = await c.env.DB.prepare(`
    SELECT p.*, d.name as department_name, l.name as location_name
    FROM personnel p
    LEFT JOIN departments d ON p.department_id = d.id
    LEFT JOIN locations l ON p.location_id = l.id
    WHERE p.id = ?
  `).bind(id).first();
  if (!personnel) return c.json({ error: 'Not Found', message: 'Personnel tidak ditemukan' }, 404);
  return c.json({ status: 'success', data: personnel });
});

// Create personnel
personnelRoutes.post('/', async (c) => {
  try {
    const body = await c.req.json();
    const { employee_id, full_name, position, department_id, location_id, phone, email, status } = body;

    if (!employee_id || !full_name || !position || !department_id || !location_id) {
      return c.json({ error: 'Bad Request', message: 'Bidang employee_id, nama, posisi, departemen, lokasi wajib diisi' }, 400);
    }

    const personnelId = `per_${Date.now()}`;
    await c.env.DB.prepare(`
      INSERT INTO personnel (id, employee_id, full_name, position, department_id, location_id, phone, email, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'active', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).bind(personnelId, employee_id, full_name, position, department_id, location_id, phone || null, email || null, status || 'active').run();

    return c.json({ status: 'success', message: 'Personnel berhasil dibuat', data: { id: personnelId } }, 201);
  } catch (err: any) {
    return c.json({ error: 'Internal Error', message: err.message }, 500);
  }
});

// Update personnel
personnelRoutes.put('/:id', async (c) => {
  try {
    const id = c.req.param('id');
    const body = await c.req.json();
    const { full_name, position, department_id, location_id, phone, email, status } = body;

    const existing = await c.env.DB.prepare(`SELECT id FROM personnel WHERE id = ?`).bind(id).first();
    if (!existing) return c.json({ error: 'Not Found', message: 'Personnel tidak ditemukan' }, 404);

    await c.env.DB.prepare(`
      UPDATE personnel SET full_name = COALESCE(?, full_name),
          position = COALESCE(?, position),
          department_id = COALESCE(?, department_id),
          location_id = COALESCE(?, location_id),
          phone = COALESCE(?, phone),
          email = COALESCE(?, email),
          status = COALESCE(?, status),
          updated_at = CURRENT_TIMESTAMP
      WHERE id = ?
    `).bind(full_name, position, department_id, location_id, phone, email, status, id).run();

    return c.json({ status: 'success', message: 'Data personnel berhasil diperbarui' });
  } catch (err: any) {
    return c.json({ error: 'Internal Error', message: err.message }, 500);
  }
});

// Delete personnel
personnelRoutes.delete('/:id', async (c) => {
  const id = c.req.param('id');
  const existing = await c.env.DB.prepare(`SELECT id FROM personnel WHERE id = ?`).bind(id).first();
  if (!existing) return c.json({ error: 'Not Found', message: 'Personnel tidak ditemukan' }, 404);

  await c.env.DB.prepare(`DELETE FROM personnel WHERE id = ?`).bind(id).run();
  return c.json({ status: 'success', message: 'Personnel berhasil dihapus' });
});

// Get personnel certificates
personnelRoutes.get('/:id/certificates', async (c) => {
  const id = c.req.param('id');
  const certificates = await c.env.DB.prepare(`
    SELECT c.*, f.file_name
    FROM personnel_certificates p
    LEFT JOIN file_objects f ON p.file_object_id = f.id
    WHERE p.personnel_id = ?
  `).bind(id).all();
  return c.json({ status: 'success', data: certificates.results });
});

// Create personnel certificate
personnelRoutes.post('/:id/certificates', async (c) => {
  try {
    const id = c.req.param('id');
    const { certificate_name, certificate_number, issuing_authority, issue_date, expiry_date, file_name } = await c.req.json();

    if (!certificate_name || !issue_date || !expiry_date) {
      return c.json({ error: 'Bad Request', message: 'Nama sertifikat, tanggal rilis, dan tanggal kedaluwarsa wajib diisi' }, 400);
    }

    const fileObjectId = await c.env.DB.prepare(`
      INSERT INTO file_objects (id, file_name, mime_type, file_size, b2_bucket_id, b2_object_key, uploaded_at)
      VALUES (?, 'temp_certificate', 'application/pdf', 0, c.env.B2_BUCKET_ID_1, 'certificates/temp.pdf', CURRENT_TIMESTAMP)
    `).run();

    await c.env.DB.prepare(`
      INSERT INTO personnel_certificates (id, personnel_id, certificate_name, certificate_number, issuing_authority, issue_date, expiry_date, file_object_id, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      `cert_${Date.now()}`,
      id,
      certificate_name,
      certificate_number || null,
      issuing_authority || null,
      issue_date,
      expiry_date,
      fileObjectId,
      file_name || null
    ).run();

    return c.json({ status: 'success', message: 'Sertifikat berhasil ditambahkan', data: { id: `cert_${Date.now()}` } }, 201);
  } catch (err: any) {
    return c.json({ error: 'Internal Error', message: err.message }, 500);
  }
});

// Get training records
personnelRoutes.get('/:id/training', async (c) => {
  const id = c.req.param('id');
  const training = await c.env.DB.prepare(`
    SELECT t.*, t.expiry_date IS NOT NULL AS is_expiring
    FROM training_records t
    WHERE t.personnel_id = ?
    ORDER BY t.training_date DESC
  `).bind(id).all();
  return c.json({ status: 'success', data: training.results });
});

export default personnelRoutes;
