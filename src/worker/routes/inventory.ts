import { Hono } from 'hono';
import { Env } from '../env';
import { auditMiddleware } from '../middleware/audit';

export const inventoryRoutes = new Hono<{ Bindings: Env }>();

inventoryRoutes.use('*', auditMiddleware('inventory'));

// List all inventory items
inventoryRoutes.get('/items', async (c) => {
  const items = await c.env.DB.prepare(`
    SELECT i.*, c.name as category_name
    FROM items i
    LEFT JOIN categories c ON i.category_id = c.id
    ORDER BY i.item_code ASC
  `).all();
  return c.json({ status: 'success', data: items.results });
});

// Get item details
inventoryRoutes.get('/items/:id', async (c) => {
  const id = c.req.param('id');
  const item = await c.env.DB.prepare(`
    SELECT i.*, c.name as category_name
    FROM items i
    LEFT JOIN categories c ON i.category_id = c.id
    WHERE i.id = ?
  `).bind(id).first();
  if (!item) return c.json({ error: 'Not Found', message: 'Item tidak ditemukan' }, 404);
  return c.json({ status: 'success', data: item });
});

// Create new item
inventoryRoutes.post('/items', async (c) => {
  try {
    const body = await c.req.json();
    const { item_code, item_name, category_id, unit_of_measure, minimum_stock, reorder_level } = body;

    if (!item_code || !item_name) {
      return c.json({ error: 'Bad Request', message: 'Kode item dan nama item wajib diisi' }, 400);
    }

    const itemId = `item_${Date.now()}`;
    await c.env.DB.prepare(`
      INSERT INTO items (id, item_code, item_name, category_id, unit_of_measure, minimum_stock, reorder_level, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).bind(itemId, item_code, item_name, category_id || null, unit_of_measure || null, minimum_stock || 0, reorder_level || 0).run();

    return c.json({ status: 'success', message: 'Item berhasil dibuat', data: { id: itemId } }, 201);
  } catch (err: any) {
    return c.json({ error: 'Internal Error', message: err.message }, 500);
  }
});

// Adjust stock
inventoryRoutes.post('/stock-adjust', async (c) => {
  try {
    const body = await c.req.json();
    const { item_id, warehouse_id, adjustment_type, quantity, reason, reference_no } = body;

    if (!item_id || !warehouse_id || !adjustment_type) {
      return c.json({ error: 'Bad Request', message: 'item_id, warehouse_id, dan adjustment_type wajib diisi' }, 400);
    }

    // Record stock adjustment in stock_transactions
    await c.env.DB.prepare(`
      INSERT INTO stock_transactions (id, item_id, warehouse_id, adjustment_type, quantity, reason, reference_no, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).bind(`stk_${Date.now()}`, item_id, warehouse_id, adjustment_type, quantity, reason || null, reference_no || null).run();

    return c.json({ status: 'success', message: 'Stock adjustment berhasil dicatat' }, 201);
  } catch (err: any) {
    return c.json({ error: 'Internal Error', message: err.message }, 500);
  }
});

// Get stock balance
inventoryRoutes.get('/stock-balance', async (c) => {
  const balances = await c.env.DB.prepare(`
    SELECT sb.*, i.item_code, i.item_name, c.name as category_name, u.unit_of_measure
    FROM stock_balances sb
    JOIN items i ON sb.item_id = i.id
    LEFT JOIN categories c ON i.category_id = c.id
    LEFT JOIN units u ON sb.warehouse_id IN (SELECT id FROM warehouses)
    ORDER BY i.item_code ASC
  `).all();
  return c.json({ status: 'success', data: balances.results });
});

export default inventoryRoutes;