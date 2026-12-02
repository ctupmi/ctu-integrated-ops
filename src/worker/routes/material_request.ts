import { Hono } from 'hono';
import { Env } from '../env';
import { auditMiddleware } from '../middleware/audit';

export const materialRequestRoutes = new Hono<{ Bindings: Env }>();

materialRequestRoutes.use('*', auditMiddleware('material_request'));

// List material requests
materialRequestRoutes.get('/', async (c) => {
  const { status, crew_id } = c.req.query();
  let query = `
    SELECT mr.*, u.full_name as crew_name, j.job_number, u2.full_name as approver_name
    FROM material_requests mr
    JOIN users u ON mr.crew_id = u.id
    LEFT JOIN jobs j ON mr.job_id = j.id
    LEFT JOIN users u2 ON mr.approved_by = u2.id
    WHERE 1=1
  `;
  const params: string[] = [];

  if (status) {
    query += ' AND mr.status = ?';
    params.push(status);
  }
  if (crew_id) {
    query += ' AND mr.crew_id = ?';
    params.push(crew_id);
  }

  query += ' ORDER BY mr.created_at DESC';
  const requests = await c.env.DB.prepare(query).bind(...params).all();
  return c.json({ status: 'success', data: requests.results });
});

// Get material request with lines
materialRequestRoutes.get('/:id', async (c) => {
  const id = c.req.param('id');
  const request = await c.env.DB.prepare(`
    SELECT mr.*, u.full_name as crew_name, j.job_number, u2.full_name as approver_name
    FROM material_requests mr
    JOIN users u ON mr.crew_id = u.id
    LEFT JOIN jobs j ON mr.job_id = j.id
    LEFT JOIN users u2 ON mr.approved_by = u2.id
    WHERE mr.id = ?
  `).bind(id).first();

  if (!request) return c.json({ error: 'Not Found', message: 'Request tidak ditemukan' }, 404);

  const lines = await c.env.DB.prepare(`
    SELECT mrl.*, i.item_code, i.item_name, i.unit_of_measure
    FROM material_request_lines mrl
    JOIN items i ON mrl.item_id = i.id
    WHERE mrl.material_request_id = ?
  `).bind(id).all();

  return c.json({ status: 'success', data: { ...request, lines: lines.results } });
});

// Create material request
materialRequestRoutes.post('/', async (c) => {
  try {
    const body = await c.req.json();
    const { crew_id, job_id, unit_id, purpose, required_location, required_date, lines } = body;

    if (!crew_id || !purpose || !lines || !lines.length) {
      return c.json({ error: 'Bad Request', message: 'crew_id, purpose, dan lines wajib diisi' }, 400);
    }

    const requestId = `mr_${Date.now()}`;
    const requestNumber = `MR-${new Date().toISOString().slice(0,10).replace(/-/g,'')}-${Date.now().toString().slice(-4)}`;

    await c.env.DB.prepare(`
      INSERT INTO material_requests (id, request_number, crew_id, job_id, unit_id, purpose, required_location, required_date, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).bind(requestId, requestNumber, crew_id, job_id || null, unit_id || null, purpose, required_location || null, required_date || null).run();

    // Create lines
    for (const line of lines) {
      const lineId = `mrl_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      await c.env.DB.prepare(`
        INSERT INTO material_request_lines (id, material_request_id, item_id, requested_quantity, approved_quantity, unit_of_measure, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
      `).bind(lineId, requestId, line.item_id, line.requested_quantity, 0, line.unit_of_measure || 'pcs', 'pending').run();
    }

    return c.json({ status: 'success', message: 'Material request berhasil dibuat', data: { id: requestId, request_number: requestNumber } }, 201);
  } catch (err: any) {
    return c.json({ error: 'Internal Error', message: err.message }, 500);
  }
});

// Approve/Reject material request
materialRequestRoutes.put('/:id/approve', async (c) => {
  try {
    const id = c.req.param('id');
    const body = await c.req.json();
    const { action, comments, line_approvals } = body; // action: 'approve', 'reject', 'return_for_revision'
    const user = c.get('user');

    const request = await c.env.DB.prepare(`SELECT * FROM material_requests WHERE id = ?`).bind(id).first();
    if (!request) return c.json({ error: 'Not Found', message: 'Request tidak ditemukan' }, 404);

    await c.env.DB.prepare(`
      UPDATE material_requests SET status = ?, approval_comments = ?, approved_by = ?, approved_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?
    `).bind(action === 'approve' ? 'approved' : action === 'reject' ? 'rejected' : 'returned_for_revision', comments || null, user.id, id).run();

    // Create approval record
    const approvalId = `ma_${Date.now()}`;
    await c.env.DB.prepare(`
      INSERT INTO material_approvals (id, material_request_id, approver_id, action, comments, created_at)
      VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    `).bind(approvalId, id, user.id, action, comments || null).run();

    // Update line approvals if provided
    if (line_approvals && Array.isArray(line_approvals)) {
      for (const la of line_approvals) {
        await c.env.DB.prepare(`
          UPDATE material_request_lines SET approved_quantity = ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
        `).bind(la.approved_quantity, la.status || (action === 'approve' ? 'approved' : 'rejected'), la.id).run();
      }
    }

    return c.json({ status: 'success', message: `Request ${action === 'approve' ? 'disetujui' : action === 'reject' ? 'ditolak' : 'dikembalikan untuk revisi'}` });
  } catch (err: any) {
    return c.json({ error: 'Internal Error', message: err.message }, 500);
  }
});

// Issue materials (by Materialman)
materialRequestRoutes.post('/:id/issue', async (c) => {
  try {
    const id = c.req.param('id');
    const body = await c.req.json();
    const { lines, warehouse_id, issued_by } = body;
    const user = c.get('user');

    const request = await c.env.DB.prepare(`SELECT * FROM material_requests WHERE id = ?`).bind(id).first();
    if (!request) return c.json({ error: 'Not Found', message: 'Request tidak ditemukan' }, 404);

    if (request.status !== 'approved') {
      return c.json({ error: 'Bad Request', message: 'Hanya request yang disetujui yang bisa di-issue' }, 400);
    }

    // Create issue records and update stock
    for (const line of lines) {
      const issueId = `mi_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      await c.env.DB.prepare(`
        INSERT INTO material_issues (id, issue_number, material_request_id, item_id, issued_quantity, warehouse_id, issued_by, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
      `).bind(issueId, `MI-${Date.now()}`, id, line.item_id, line.issued_quantity, warehouse_id, user.id).run();

      // Update stock balance
      await c.env.DB.prepare(`
        UPDATE stock_balances SET quantity = quantity - ?, available_quantity = available_quantity - ?, last_updated = CURRENT_TIMESTAMP
        WHERE warehouse_id = ? AND item_id = ?
      `).bind(line.issued_quantity, line.issued_quantity, warehouse_id, line.item_id).run();

      // Update request line
      await c.env.DB.prepare(`
        UPDATE material_request_lines SET issued_quantity = issued_quantity + ?, status = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?
      `).bind(line.issued_quantity, line.issued_quantity >= line.approved_quantity ? 'issued' : 'partial', line.id).run();
    }

    // Check if all lines are fully issued
    const remaining = await c.env.DB.prepare(`
      SELECT COUNT(*) as count FROM material_request_lines
      WHERE material_request_id = ? AND issued_quantity < approved_quantity
    `).bind(id).first();

    if (remaining.count === 0) {
      await c.env.DB.prepare(`
        UPDATE material_requests SET status = 'completed', updated_at = CURRENT_TIMESTAMP WHERE id = ?
      `).bind(id).run();
    } else {
      await c.env.DB.prepare(`
        UPDATE material_requests SET status = 'issued', updated_at = CURRENT_TIMESTAMP WHERE id = ?
      `).bind(id).run();
    }

    return c.json({ status: 'success', message: 'Material berhasil di-issue' });
  } catch (err: any) {
    return c.json({ error: 'Internal Error', message: err.message }, 500);
  }
});

// Confirm receipt (by Crew)
materialRequestRoutes.post('/:id/confirm', async (c) => {
  try {
    const id = c.req.param('id');
    const { confirmed_by } = await c.req.json();
    const user = c.get('user');

    await c.env.DB.prepare(`
      UPDATE material_requests SET status = 'completed', confirmed_by = ?, confirmed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP WHERE id = ?
    `).bind(user.id, id).run();

    return c.json({ status: 'success', message: 'Penerimaan material dikonfirmasi' });
  } catch (err: any) {
    return c.json({ error: 'Internal Error', message: err.message }, 500);
  }
});

export default materialRequestRoutes;