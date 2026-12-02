import { Hono } from 'hono';
import { Env } from '../env';
import { auditMiddleware } from '../middleware/audit';

export const storageRoutes = new Hono<{ Bindings: Env }>();

storageRoutes.use('*', auditMiddleware('storage'));

// Bucket category mapping
const BUCKET_CATEGORIES = {
  // Bucket 1: cloudflare-inventory
  inventory: 1,
  hsse: 1,
  material_request: 1,
  // Bucket 2: cloudflare-ctu-pctgl
  pctgl: 2,
  operation_ctu: 2,
  sop: 2,
};

function getBucketConfig(c: any, category: string) {
  const bucketNum = BUCKET_CATEGORIES[category] || 1;

  if (bucketNum === 1) {
    return {
      applicationKeyId: c.env.B2_APPLICATION_KEY_ID_1,
      applicationKey: c.env.B2_APPLICATION_KEY_1,
      bucketId: c.env.B2_BUCKET_ID_1,
      bucketName: c.env.B2_BUCKET_NAME_1,
    };
  } else {
    return {
      applicationKeyId: c.env.B2_APPLICATION_KEY_ID_2,
      applicationKey: c.env.B2_APPLICATION_KEY_2,
      bucketId: c.env.B2_BUCKET_ID_2,
      bucketName: c.env.B2_BUCKET_NAME_2,
    };
  }
}

// Upload PDF document
storageRoutes.post('/upload/pdf', async (c) => {
  try {
    const { file, category } = await c.req.json();
    if (!file || !file.file_name || !file.file_type) {
      return c.json({ error: 'Bad Request', message: 'File details required' }, 400);
    }

    if (file.file_type !== 'application/pdf') {
      return c.json({ error: 'Invalid Type', message: 'Hanya PDF yang diizinkan' }, 400);
    }

    if (file.file_size > 25 * 1024 * 1024) {
      return c.json({ error: 'File Too Large', message: 'Maksimum 25MB allowed' }, 413);
    }

    const file_name = `pdf_${Date.now()}.pdf`;
    const bucket = getBucketConfig(c, category || 'inventory');

    await c.env.DB.prepare(`
      INSERT INTO file_objects (id, file_name, mime_type, file_size, b2_bucket_id, b2_object_key, uploaded_at)
      VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    `).bind(
      `file_${Date.now()}`,
      file_name,
      'application/pdf',
      file.file_size,
      bucket.bucketId,
      `pdfs/${file_name}`,
      new Date().toISOString()
    ).run();

    return c.json({ status: 'success', message: 'PDF berhasil diunggah', file_name: file_name, bucket: bucket.bucketName });
  } catch (err: any) {
    return c.json({ error: 'Internal Error', message: err.message }, 500);
  }
});

// Upload image
storageRoutes.post('/upload/image', async (c) => {
  try {
    const { file, category } = await c.req.json();
    if (!file || !file.file_name || !file.file_type) {
      return c.json({ error: 'Bad Request', message: 'File details required' }, 400);
    }

    if (!file.file_type.startsWith('image/')) {
      return c.json({ error: 'Invalid Type', message: 'Hanya gambar yang diizinkan' }, 400);
    }

    if (file.file_size > 10 * 1024 * 1024) {
      return c.json({ error: 'File Too Large', message: 'Maksimum 10MB allowed' }, 413);
    }

    const ext = file.file_name.split('.').pop() || 'jpg';
    const file_name = `img_${Date.now()}.${ext}`;
    const bucket = getBucketConfig(c, category || 'inventory');

    await c.env.DB.prepare(`
      INSERT INTO file_objects (id, file_name, mime_type, file_size, b2_bucket_id, b2_object_key, uploaded_at)
      VALUES (?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    `).bind(
      `file_${Date.now()}`,
      file_name,
      file.file_type,
      file.file_size,
      bucket.bucketId,
      `images/${file_name}`,
      new Date().toISOString()
    ).run();

    return c.json({ status: 'success', message: 'Gambar berhasil diunggah', file_name: file_name, bucket: bucket.bucketName });
  } catch (err: any) {
    return c.json({ error: 'Internal Error', message: err.message }, 500);
  }
});

// Download document
storageRoutes.get('/download/:id', async (c) => {
  try {
    const documentId = c.req.param('id');
    const doc = await c.env.DB.prepare(`SELECT * FROM documents WHERE id = ?`).bind(documentId).first();
    if (!doc) {
      return c.json({ error: 'Not Found', message: 'Dokumen tidak ditemukan' }, 404);
    }

    const file = await c.env.DB.prepare(`
      SELECT file_name, b2_object_key, b2_bucket_id
      FROM file_objects
      WHERE id = ?
    `).bind(doc.file_object_id).first();

    if (!file) {
      return c.json({ error: 'Not Found', message: 'File tidak ditemukan' }, 404);
    }

    // Determine bucket name from bucket_id
    let bucketName = c.env.B2_BUCKET_NAME_1;
    if (file.b2_bucket_id === c.env.B2_BUCKET_ID_2) {
      bucketName = c.env.B2_BUCKET_NAME_2;
    }

    const downloadUrl = `https://f001.backblazeb2.com/file/${bucketName}/${file.b2_object_key}`;

    return c.json({ status: 'success', download_url: downloadUrl, bucket: bucketName });
  } catch (err: any) {
    return c.json({ error: 'Internal Error', message: err.message }, 500);
  }
});

// List documents
storageRoutes.get('/documents', async (c) => {
  try {
    const documents = await c.env.DB.prepare(`
      SELECT d.id, d.title, d.content_type, d.file_size, f.file_name, f.uploaded_at, f.b2_bucket_id
      FROM documents d
      JOIN file_objects f ON d.file_object_id = f.id
      ORDER BY d.created_at DESC
    `).all();

    return c.json({ status: 'success', data: documents.results });
  } catch (err: any) {
    return c.json({ error: 'Internal Error', message: err.message }, 500);
  }
});

// Delete document
storageRoutes.delete('/documents/:id', async (c) => {
  try {
    const documentId = c.req.param('id');
    const doc = await c.env.DB.prepare(`SELECT * FROM documents WHERE id = ?`).bind(documentId).first();
    if (!doc) {
      return c.json({ error: 'Not Found', message: 'Dokumen tidak ditemukan' }, 404);
    }

    await c.env.DB.prepare(`DELETE FROM documents WHERE id = ?`).bind(documentId).run();
    await c.env.DB.prepare(`DELETE FROM file_objects WHERE id = ?`).bind(doc.file_object_id).run();

    return c.json({ status: 'success', message: 'Dokumen berhasil dihapus' });
  } catch (err: any) {
    return c.json({ error: 'Internal Error', message: err.message }, 500);
  }
});

// Archive queue management
storageRoutes.get('/archive/jobs', async (c) => {
  const jobs = await c.env.DB.prepare(`
    SELECT aj.*, fo.file_name, fo.b2_object_key
    FROM archive_jobs aj
    LEFT JOIN file_objects fo ON aj.file_object_id = fo.id
    ORDER BY aj.created_at DESC
  `).all();
  return c.json({ status: 'success', data: jobs.results });
});

// Create archive job
storageRoutes.post('/archive/jobs', async (c) => {
  try {
    const { file_object_id, destination_bucket } = await c.req.json();

    const jobId = `archive_${Date.now()}`;
    await c.env.DB.prepare(`
      INSERT INTO archive_jobs (id, file_object_id, destination_bucket, status, created_at)
      VALUES (?, ?, ?, 'pending', CURRENT_TIMESTAMP)
    `).bind(jobId, file_object_id, destination_bucket || c.env.B2_BUCKET_ID_1).run();

    return c.json({ status: 'success', message: 'Archive job created', data: { id: jobId } }, 201);
  } catch (err: any) {
    return c.json({ error: 'Internal Error', message: err.message }, 500);
  }
});

// Retry archive job
storageRoutes.post('/archive/jobs/:id/retry', async (c) => {
  const id = c.req.param('id');
  await c.env.DB.prepare(`
    UPDATE archive_jobs SET status = 'pending', attempts = 0, error_message = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = ?
  `).bind(id).run();
  return c.json({ status: 'success', message: 'Archive job queued for retry' });
});

export default storageRoutes;