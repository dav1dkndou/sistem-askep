/**
 * Knowledge Admin API Routes
 * ============================
 * CRUD knowledge base untuk admin.
 * Auto-embed saat create/update.
 */

const express = require('express');
const router = express.Router();
const authMiddleware = require('../../middleware/auth');
const { addKnowledge, updateKnowledge, deleteKnowledge, getAllKnowledge, getKnowledgeById, forceSyncToPinecone, getSyncStatus } = require('../../services/vector-store');

// Semua route butuh auth
router.use(authMiddleware);

// Middleware: hanya Admin yang boleh akses
function adminOnly(req, res, next) {
  if (req.user.role !== 'Admin') {
    return res.status(403).json({ error: 'Hanya Admin yang dapat mengelola knowledge base' });
  }
  next();
}

/**
 * GET /api/knowledge/sync-status
 * Cek status sinkronisasi MySQL vs Pinecone (admin only)
 */
router.get('/sync-status', adminOnly, async (req, res) => {
  try {
    const status = await getSyncStatus();
    res.json(status);
  } catch (err) {
    console.error('[Knowledge] Sync status error:', err.message);
    res.status(500).json({ error: 'Gagal cek sync status: ' + err.message });
  }
});

/**
 * POST /api/knowledge/sync
 * Force re-sync MySQL → Pinecone (admin only)
 */
router.post('/sync', adminOnly, async (req, res) => {
  try {
    const result = await forceSyncToPinecone();
    res.json({ message: 'Sinkronisasi MySQL → Pinecone berhasil', ...result });
  } catch (err) {
    console.error('[Knowledge] Sync error:', err.message);
    res.status(500).json({ error: 'Gagal sinkronisasi: ' + err.message });
  }
});

/**
 * GET /api/knowledge
 * List semua knowledge (untuk admin)
 */
router.get('/', async (req, res) => {
  try {
    const rows = await getAllKnowledge();
    // Parse JSON fields untuk frontend
    const data = rows.map(r => ({
      ...r,
      related_slki: typeof r.related_slki === 'string' ? JSON.parse(r.related_slki || '[]') : (r.related_slki || []),
      related_siki: typeof r.related_siki === 'string' ? JSON.parse(r.related_siki || '[]') : (r.related_siki || []),
      keywords: typeof r.keywords === 'string' ? JSON.parse(r.keywords || '[]') : (r.keywords || []),
    }));
    res.json({ knowledge: data });
  } catch (err) {
    console.error('[Knowledge] GET list error:', err.message);
    res.status(500).json({ error: 'Gagal mengambil data knowledge' });
  }
});

/**
 * GET /api/knowledge/:id
 * Detail satu knowledge
 */
router.get('/:id', async (req, res) => {
  try {
    const row = await getKnowledgeById(req.params.id);
    if (!row) return res.status(404).json({ error: 'Knowledge tidak ditemukan' });
    const data = {
      ...row,
      related_slki: typeof row.related_slki === 'string' ? JSON.parse(row.related_slki || '[]') : (row.related_slki || []),
      related_siki: typeof row.related_siki === 'string' ? JSON.parse(row.related_siki || '[]') : (row.related_siki || []),
      keywords: typeof row.keywords === 'string' ? JSON.parse(row.keywords || '[]') : (row.keywords || []),
    };
    res.json({ knowledge: data });
  } catch (err) {
    console.error('[Knowledge] GET detail error:', err.message);
    res.status(500).json({ error: 'Gagal mengambil data knowledge' });
  }
});

/**
 * POST /api/knowledge
 * Tambah knowledge baru (admin only) — auto embed
 */
router.post('/', adminOnly, async (req, res) => {
  try {
    const { id, category, subcategory, diagnosis_code, diagnosis_name, related_slki, related_siki, keywords, content } = req.body;

    if (!id || !content) {
      return res.status(400).json({ error: 'Field id dan content wajib diisi' });
    }

    // Cek duplikat
    const existing = await getKnowledgeById(id);
    if (existing) {
      return res.status(409).json({ error: `Knowledge dengan id "${id}" sudah ada` });
    }

    const result = await addKnowledge({
      id,
      category,
      subcategory,
      diagnosis_code,
      diagnosis_name,
      related_slki: related_slki || [],
      related_siki: related_siki || [],
      keywords: keywords || [],
      content,
      created_by: req.user.username,
    });

    res.status(201).json({ message: 'Knowledge berhasil ditambahkan & di-embed', ...result });
  } catch (err) {
    console.error('[Knowledge] POST error:', err.message);
    res.status(500).json({ error: 'Gagal menambahkan knowledge: ' + err.message });
  }
});

/**
 * PUT /api/knowledge/:id
 * Update knowledge (admin only) — auto re-embed
 */
router.put('/:id', adminOnly, async (req, res) => {
  try {
    const existing = await getKnowledgeById(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Knowledge tidak ditemukan' });
    }

    const { category, subcategory, diagnosis_code, diagnosis_name, related_slki, related_siki, keywords, content } = req.body;

    if (!content) {
      return res.status(400).json({ error: 'Field content wajib diisi' });
    }

    const result = await updateKnowledge(req.params.id, {
      category: category || existing.category,
      subcategory: subcategory || existing.subcategory,
      diagnosis_code: diagnosis_code !== undefined ? diagnosis_code : existing.diagnosis_code,
      diagnosis_name: diagnosis_name !== undefined ? diagnosis_name : existing.diagnosis_name,
      related_slki: related_slki || [],
      related_siki: related_siki || [],
      keywords: keywords || [],
      content,
    });

    res.json({ message: 'Knowledge berhasil diupdate & di-re-embed', ...result });
  } catch (err) {
    console.error('[Knowledge] PUT error:', err.message);
    res.status(500).json({ error: 'Gagal mengupdate knowledge: ' + err.message });
  }
});

/**
 * DELETE /api/knowledge/:id
 * Soft delete knowledge (admin only)
 */
router.delete('/:id', adminOnly, async (req, res) => {
  try {
    const existing = await getKnowledgeById(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Knowledge tidak ditemukan' });
    }

    const result = await deleteKnowledge(req.params.id);
    res.json({ message: 'Knowledge berhasil dihapus dari knowledge base', ...result });
  } catch (err) {
    console.error('[Knowledge] DELETE error:', err.message);
    res.status(500).json({ error: 'Gagal menghapus knowledge' });
  }
});

module.exports = router;
