import { Hono } from 'hono';
import { Env } from '../env';
import { auditMiddleware } from '../middleware/audit';

export const ppeRoutes = new Hono<{ Bindings: Env }>();

ppeRoutes.use('*', auditMiddleware('ppe'));

// Get PPE types
ppeRoutes.get('/types', async (c) => {
  const types = await c.env.DB.prepare(`SELECT * FROM ppe_types ORDER BY name ASC`).all();
  return c.json({ status: 'success', data: types.results });
});

// Get PPE receipts
ppeRoutes.get('/receipts', async (c) => {
  const receipts = await c.env.DB.prepare(`
    SELECT pr.*, u.full_name as issued_by_name, w.warehouse_name
    FROM ppe_receipts pr
    JOIN users u ON pr.received_by = u.id
    LEFT JOIN warehouses w ON pr.warehouse_id = w.id
    ORDER BY pr.receipt_date DESC
  `).all();
  return c.json({ status: 'success', data: receipts.results });
});

// Get PPE distributions
ppeRoutes.get('/distributions', async (c) => {
  const distributions = await c.env.DB.prepare(`
    SELECT pd.*, u1.full_name as issued_name, u2.full_name as acknowledged_name,
           w.warehouse_name
    FROM ppe_distributions pd
    JOIN users u1 ON pd.issued_by = u1.id
    LEFT JOIN users u2 ON pd.recipient_acknowledgement_uid = u2.id
    LEFT JOIN warehouses w ON pd.warehouse_id = w.id
    ORDER BY pd.handover_date DESC
  `).all();
  return c.json({ status: 'success', data: distributions.results });
});

// Create PPE receipt
ppeRoutes.post('/receipts', async (c) => {
  try {
    const body = await c.req.json();
    const { ppe_type_id, warehouse_id, brand, specifications, size, quantity, supplier_or_reference, received_by, notes } = body;

    if (!ppe_type_id || !warehouse_id || !quantity || !received_by) {
      return c.json({ error: 'Bad Request', message: 'ppe_type_id, warehouse_id, quantity, dan received_by wajib diisi' }, 400);
    }

    const receiptNumber = `PR-${Date.now()}`;
    await c.env.DB.prepare(`
      INSERT INTO ppe_receipts (receipt_number, receipt_date, ppe_type_id, brand, specifications, size, quantity, warehouse_id, supplier_or_reference, received_by, notes, created_at)
      VALUES (?, CURRENT_DATE, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    `).bind(receiptNumber, ppe_type_id, brand, specifications || null, size, quantity, warehouse_id, supplier_or_reference || null, received_by, notes || null).run();

    return c.json({ status: 'success', message: 'PPE receipt berhasil dibuat', data: { receipt_number: receiptNumber } }, 201);
  } catch (err: any) {
    return c.json({ error: 'Internal Error', message: err.message }, 500);
  }
});

// Create PPE distribution
ppeRoutes.post('/distributions', async (c) => {
  try {
    const body = await c.req.json();
    const { personnel_id, ppe_type_id, brand, specifications, size, quantity, handover_date, warehouse_id, recipient_acknowledgement_uid, notes } = body;

    if (!personnel_id || !ppe_type_id || !quantity || !handover_date || !warehouse_id) {
      return c.json({ error: 'Bad Request', message: 'personnel_id, ppe_type_id, quantity, handover_date, dan warehouse_id wajib diisi' }, 400);
    }

    const distributionNumber = `PD-${Date.now()}`;
    await c.env.DB.prepare(`
      INSERT INTO ppe_distributions (distribution_number, personnel_id, ppe_type_id, brand, specifications, size, quantity, handover_date, warehouse_id, recipient_acknowledgement_uid, notes, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    `).bind(distributionNumber, personnel_id, ppe_type_id, brand, specifications || null, size, quantity, handover_date, warehouse_id, recipient_acknowledgement_uid || null, notes || null).run();

    // Create stock transaction for PPE distribution
    await c.env.DB.prepare(`
      INSERT INTO stock_transactions (id, transaction_type, warehouse_id, item_id, quantity, reference_type, reference_id, created_at)
      VALUES (?, 'ppe_distribution', ?, ?, ?, 'ppe_distribution', ?, CURRENT_TIMESTAMP)
    `).bind(`stk_${Date.now()}`, ppe_type_id, warehouse_id, quantity, distributionNumber).run();

    return c.json({ status: 'success', message: 'PPE distribution berhasil dibuat', data: { distribution_number: distributionNumber } }, 201);
  } catch (err: any) {
    return c.json({ error: 'Internal Error', message: err.message }, 500);
  }
});

// Get PPE distribution history for personnel
ppeRoutes.get('/distributions/:id', async (c) => {
  const personnelId = c.req.param('id');
  const distributions = await c.env.DB.prepare(`
    SELECT pd.*, u.full_name as issued_name, w.warehouse_name
    FROM ppe_distributions pd
    JOIN users u ON pd.issued_by = u.id
    LEFT JOIN warehouses w ON pd.warehouse_id = w.id
    WHERE pd.personnel_id = ?
    ORDER BY pd.handover_date DESC
  `).bind(personnelId).all();
  return c.json({ status: 'success', data: distributions.results });
});

// Get PPE personnel history
ppeRoutes.get('/personnel/:id/history', async (c) => {
  const personnelId = c.req.param('id');
  const history = await c.env.DB.prepare(`
    SELECT pph.*, pt.name as ppe_type_name
    FROM ppe_personnel_history pph
    JOIN ppe_types pt ON pph.ppe_type_id = pt.id
    WHERE pph.personnel_id = ?
    ORDER BY pph.created_at DESC
  `).bind(personnelId).all();
  return c.json({ status: 'success', data: history.results });
});

export default ppeRoutes;