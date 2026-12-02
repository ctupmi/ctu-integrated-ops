import { Hono } from 'hono';
import { Env } from '../env';
import { auditMiddleware } from '../middleware/audit';

export const dashboardRoutes = new Hono<{ Bindings: Env }>();

dashboardRoutes.use('*', auditMiddleware('dashboard'));

// Get operational dashboard data
dashboardRoutes.get('/overview', async (c) => {
  try {
    // Get counts for dashboard overview
    const [
      units, assets, pending_maintenance, overdue_maintenance,
      expiring_certificates, low_stock_items, recent_activities,
      pctgl_utilization, ppe_distribution_status, fuel_stats
    ] = await Promise.all([
      // Units count
      c.env.DB.prepare(`
        SELECT id, unit_code, unit_name, operational_status
        FROM units
        ORDER BY unit_code
      `).all(),

      // Assets count
      c.env.DB.prepare(`
        SELECT id, asset_tag, asset_name, operational_status
        FROM assets
        ORDER BY asset_tag
      `).all(),

      // Pending maintenance count
      c.env.DB.prepare(`
        SELECT COUNT(*) as count
        FROM maintenance_orders
        WHERE status IN ('pending', 'in_progress', 'planned')
      `).first(),

      // Overdue maintenance count
      c.env.DB.prepare(`
        SELECT COUNT(*) as count
        FROM maintenance_orders
        WHERE status != 'completed' AND
          (next_due_date IS NULL OR next_due_date < date('now'))
      `).first(),

      // Expiring certificates (next 30 days)
      c.env.DB.prepare(`
        SELECT COUNT(*) as count
        FROM personnel_certificates
        WHERE expiry_date IS NOT NULL
          AND expiry_date >= date('now')
          AND expiry_date <= date('now', '+30 days')
      `).first(),

      // Low stock items
      c.env.DB.prepare(`
        SELECT sb.*, i.item_name, i.item_code
        FROM stock_balances sb
        JOIN items i ON sb.item_id = i.id
        WHERE sb.available_quantity <= i.minimum_stock
      `).all(),

      // Recent operational activities
      c.env.DB.prepare(`
        SELECT action_type, entity_id, entity_name, performed_by, timestamp, notes
        FROM audit_logs
        WHERE action_type LIKE '%create%' OR action_type LIKE '%update%'
        ORDER BY timestamp DESC
        LIMIT 10
      `).all(),

      // PCTGL utilization
      c.env.DB.prepare(`
        SELECT ps.string_number, u.unit_code,
               ps.operational_status,
               ps.total_running_hours,
               ps.total_operating_hours,
               pi.result as latest_inspection_result
        FROM pctgl_strings ps
        LEFT JOIN units u ON ps.current_unit_id = u.id
        LEFT JOIN string_inspections pi ON ps.id = pi.string_id
        ORDER BY ps.string_number
      `).all(),

      // PPE distribution status
      c.env.DB.prepare(`
        SELECT pd.status, COUNT(*) as count
        FROM ppe_distributions pd
        GROUP BY pd.status
      `).all(),

      // Fuel stats summary
      c.env.DB.prepare(`
        SELECT COUNT(*) as total_transactions,
               SUM(ft.fuel_volume) as total_volume,
               AVG(ft.fuel_volume) as avg_volume
        FROM fuel_transactions ft
      `).first()
    ]);

    return c.json({ status: 'success', data: {
      units: units.results?.length || 0,
      assets: assets.results?.length || 0,
      pending_maintenance: pending_maintenance?.count || 0,
      overdue_maintenance: overdue_maintenance?.count || 0,
      expiring_certificates: expiring_certificates?.count || 0,
      low_stock_items: low_stock_items.results?.length || 0,
      recent_activities: recent_activities.results?.length || 0,
      pctgl_utilization: pctgl_utilization.results || [],
      ppe_distribution_status: ppe_distribution_status.results || [],
      fuel_stats: fuel_stats || {}
    }});
  } catch (err: any) {
    return c.json({ error: 'Internal Error', message: err.message }, 500);
  }
});

// Get dashboard filtered by user role
dashboardRoutes.get('/overview/:role', async (c) => {
  const role = c.req.param('role');
  // Similar to overview but filtered based on role permissions
  // Will return base dashboard data that respects user permissions
  return c.json({ status: 'success', data: {}, role });
});

export default dashboardRoutes;