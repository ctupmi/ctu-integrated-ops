import { Hono } from 'hono';
import { Env } from '../env';
import { auditMiddleware } from '../middleware/audit';

export const documentRoutes = new Hono<{ Bindings: Env }>();

documentRoutes.use('*', auditMiddleware('document'));

// Bucket category mapping for documents
const DOCUMENT_BUCKET_CATEGORIES = {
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
  const bucketNum = DOCUMENT_BUCKET_CATEGORIES[category] || 1;

  if (bucketNum === 1) {
    return {
      bucketId: c.env.B2_BUCKET_ID_1,
      bucketName: c.env.B2_BUCKET_NAME_1,
    };
  } else {
    return {
      bucketId: c.env.B2_BUCKET_ID_2,
      bucketName: c.env.B2_BUCKET_NAME_2,
    };
  }
}

// List documents
documentRoutes.get('/', async (c) => {
  const documents = await c.env.DB.prepare(`
    SELECT d.*, dc.name as category_name, u.full_name as uploaded_by_name, fo.b2_bucket_id
    FROM documents d
    LEFT JOIN document_categories dc ON d.category_id = dc.id
    LEFT JOIN users u ON d.uploaded_by = u.id
    LEFT JOIN file_objects fo ON d.file_object_id = fo.id
    ORDER BY d.created_at DESC
  `).all();
  return c.json({ status: 'success', data: documents.results });
});

// Create document record
documentRoutes.post('/', async (c) => {
  try {
    const body = await c.req.json();
    const { title, category_id, file_object_id, document_type, version, effective_date, expiry_date, linked_to_type, linked_to_id, uploaded_by, notes } = body;

    if (!title || !file_object_id || !uploaded_by) {
      return c.json({ error: 'Bad Request', message: 'Title, file, dan uploaded_by wajib diisi' }, 400);
    }

    const docId = `doc_${Date.now()}`;
    await c.env.DB.prepare(`
      INSERT INTO documents (id, title, category_id, file_object_id, document_type, version, effective_date, expiry_date, linked_to_type, linked_to_id, uploaded_by, notes, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
    `).bind(docId, title, category_id || null, file_object_id, document_type || null, version || null, effective_date || null, expiry_date || null, linked_to_type || null, linked_to_id || null, uploaded_by, notes || null).run();

    return c.json({ status: 'success', message: 'Dokumen berhasil tercatat', data: { id: docId } }, 201);
  } catch (err: any) {
    return c.json({ error: 'Internal Error', message: err.message }, 500);
  }
});

// Download document
documentRoutes.get('/download/:id', async (c) => {
  const id = c.req.param('id');
  const doc = await c.env.DB.prepare(`
    SELECT d.*, fo.b2_object_key, fo.b2_bucket_id
    FROM documents d
    JOIN file_objects fo ON d.file_object_id = fo.id
    WHERE d.id = ?
  `).bind(id).first();

  if (!doc) return c.json({ error: 'Not Found', message: 'Dokumen tidak ditemukan' }, 404);

  // Determine bucket name from bucket_id
  let bucketName = c.env.B2_BUCKET_NAME_1;
  if (doc.b2_bucket_id === c.env.B2_BUCKET_ID_2) {
    bucketName = c.env.B2_BUCKET_NAME_2;
  }

  // Generate download URL
  const downloadUrl = `https://f001.backblazeb2.com/file/${bucketName}/${doc.b2_object_key}`;

  return c.json({ status: 'success', download_url: downloadUrl, bucket: bucketName });
});

export default documentRoutes;