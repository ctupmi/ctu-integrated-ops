import { Hono } from 'hono';
import { Env } from '../env';
import { auditMiddleware } from '../middleware/audit';

export const fuelRoutes = new Hono<{ Bindings: Env }>();

fuelRoutes.use('*', auditMiddleware('fuel'));

// Get fuel transactions
fuelRoutes.get('/transactions', async (c) => {
  const transactions = await c.env.DB.prepare(`
    SELECT ft.*, u.unit_code, u.unit_name
    FROM fuel_transactions ft
    LEFT JOIN units u ON ft.unit_id = u.id
    ORDER BY ft.fuel_date DESC
  `).all();
  return c.json({ status: 'success', data: transactions.results });
});

// Create fuel transaction
fuelRoutes.post('/transactions', async (c) => {
  try {
    const body = await c.req.json();
    const { unit_id, fuel_date, fuel_volume, engine_hours, odometer, location, cost_per_liter, notes } = body;

    if (!unit_id || !fuel_date || !fuel_volume) {
      return c.json({ error: 'Bad Request', message: 'unit_id, fuel_date, dan fuel_volume wajib diisi' }, 400);
    }

    const fuelId = `fuel_${Date.now()}`;
    await c.env.DB.prepare(`
      INSERT INTO fuel_transactions (id, unit_id, fuel_date, fuel_volume, engine_hours, odometer, location, cost_per_liter, notes, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    `).bind(fuelId, unit_id, fuel_date, fuel_volume, engine_hours || null, odometer || null, location || null, cost_per_liter || null, notes || null).run();

    return c.json({ status: 'success', message: 'Transaksi fuel berhasil dicatat', data: { id: fuelId } }, 201);
  } catch (err: any) {
    return c.json({ error: 'Internal Error', message: err.message }, 500);
  }
};

// Monthly fuel report
fuelRoutes.get('/report/monthly', async (c) => {
  const { year, month } = c.req.query();
  const yearVal = year || new Date().getFullYear();
  const monthVal = month || new Date().getMonth() + 1;

  const report = await c.env.DB.prepare(`
    SELECT u.unit_code, u.unit_name,
           SUM(ft.fuel_volume) as total_volume,
           AVG(ft.fuel_volume) as avg_volume,
           COUNT(*) as transaction_count,
           SUM(ft.fuel_volume * ft.cost_per_liter) as total_cost
    FROM fuel_transactions ft
    JOIN units u ON ft.unit_id = u.id
    WHERE strftime('%Y', ft.fuel_date) = ? AND strftime('%m', ft.fuel_date) = ?
    GROUP BY u.id, u.unit_code, u.unit_name
    ORDER BY u.unit_code
  `).bind(yearVal.toString(), monthVal.toString().padStart(2, '0')).all();

  return c.json({ status: 'success', data: report.results, period: `${yearVal}-${monthVal.toString().padStart(2, '0')}` });
});

// Get fuel consumption by unit
fuelRoutes.get('/unit/:unitId', async (c) => {
  const unitId = c.req.param('unitId');

  const report = await c.env.DB.prepare(`
    SELECT ft.*, (ft.fuel_volume * COALESCE(ft.cost_per_liter, 0)) as cost,
           (CASE WHEN ft.engine_hours > 0 THEN ft.fuel_volume / ft.engine_hours ELSE 0 END) as consumption_per_engine_hour,
           (CASE WHEN ft.odometer > 0 THEN ft.fuel_volume / ft.odometer ELSE 0 END) as consumption_per_km
    FROM fuel_transactions ft
    WHERE ft.unit_id = ?
    ORDER BY ft.fuel_date DESC
  `).bind(unitId).all();

  return c.json({ status: 'success', data: report.results });
});

export default fuelRoutes;