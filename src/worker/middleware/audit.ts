import { Context, Next } from 'hono';
import { Env, UserContext } from '../env';
import { v4 as uuidv4 } from 'uuid';

export function auditMiddleware(module: string) {
  return async (c: Context<{ Bindings: Env }>, next: Next) => {
    const user = c.get('user') as UserContext | undefined;
    const method = c.req.method;

    // Only audit mutating operations (POST, PUT, DELETE)
    if (['GET', 'OPTIONS', 'HEAD'].includes(method)) {
      return await next();
    }

    const path = c.req.path;
    let requestBody: any = null;

    try {
      const contentType = c.req.header('content-type');
      if (contentType && contentType.includes('application/json')) {
        requestBody = await c.req.raw.clone().json();
        // Mask passwords in audit log
        if (requestBody.password) requestBody.password = '***';
        if (requestBody.password_hash) requestBody.password_hash = '***';
      }
    } catch {
      // Body clone error fallback
    }

    await next();

    // Log after successful response or error state
    try {
      const status = c.res.status;
      if (status >= 200 && status < 400 && c.env.DB) {
        let action = 'UNKNOWN';
        if (method === 'POST') action = 'CREATE';
        if (method === 'PUT' || method === 'PATCH') action = 'UPDATE';
        if (method === 'DELETE') action = 'DELETE';

        const recordId = c.req.param('id') || requestBody?.id || null;
        const ip = c.req.header('cf-connecting-ip') || c.req.header('x-forwarded-for') || '127.0.0.1';
        const userAgent = c.req.header('user-agent') || 'Unknown';

        await c.env.DB.prepare(`
          INSERT INTO audit_logs (id, user_id, action, module, record_id, new_values, ip_address, user_agent)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        `).bind(
          uuidv4(),
          user?.id || null,
          action,
          module,
          recordId,
          requestBody ? JSON.stringify(requestBody) : null,
          ip,
          userAgent
        ).run();
      }
    } catch (err) {
      console.error('[Audit Log Error]:', err);
    }
  };
}