import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { logger } from 'hono/logger';
import { Env } from './env';
import { authRoutes } from './routes/auth';
import { userRoutes } from './routes/user';
import { unitRoutes } from './routes/units';
import { maintenanceRoutes } from './routes/maintenance';
import { inventoryRoutes } from './routes/inventory';
import { storageRoutes } from './routes/storage';
import { materialRequestRoutes } from './routes/material_request';
import { dashboardRoutes } from './routes/dashboard';
import { fuelRoutes } from './routes/fuel';
import { notificationRoutes } from './routes/notifications';
import { documentRoutes } from './routes/documents';
import { ppeRoutes } from './routes/ppe';
import { personnelRoutes } from './routes/personnel';
import { hsseRoutes } from './routes/hsse';

const app = new Hono<{ Bindings: Env }>();

app.use('*', logger());
app.use('*', cors({
  origin: '*',
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
  allowHeaders: ['Content-Type', 'Authorization'],
  maxAge: 600,
  credentials: true,
}));

app.get('/api/health', (c) => {
  return c.json({
    status: 'ok',
    app: c.env.APP_NAME || 'CTU Integrated Operations Management System',
    environment: c.env.ENVIRONMENT || 'development',
    timestamp: new Date().toISOString()
  });
});

// Public routes (no auth)
app.route('/api/auth', authRoutes);

// Protected routes
app.route('/api/users', userRoutes);
app.route('/api/units', unitRoutes);
app.route('/api/maintenance', maintenanceRoutes);
app.route('/api/inventory', inventoryRoutes);
app.route('/api/storage', storageRoutes);
app.route('/api/material-requests', materialRequestRoutes);
app.route('/api/dashboard', dashboardRoutes);
app.route('/api/fuel', fuelRoutes);
app.route('/api/notifications', notificationRoutes);
app.route('/api/documents', documentRoutes);
app.route('/api/ppe', ppeRoutes);
app.route('/api/personnel', personnelRoutes);
app.route('/api/hsse', hsseRoutes);

export default {
  fetch: app.fetch,
  async scheduled(event: ScheduledEvent, env: Env, ctx: ExecutionContext) {
    ctx.waitUntil((async () => {
      console.log(`[CRON] Scheduled archive execution triggered at ${new Date().toISOString()}`);
      // Archive processing logic goes here
    })());
  }
};