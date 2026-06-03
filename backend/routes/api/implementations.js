const express = require('express');
const router = express.Router();
const { db, generateId } = require('../../helpers');
const auth = require('../../middleware/auth');

/* GET /api/implementations/pending */
router.get('/pending', auth, async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT i.*, p.name as patient_name FROM interventions i JOIN patients p ON i.patient_id = p.id WHERE i.status = ? ORDER BY i.scheduled_time ASC',
      ['pending']
    );
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

/* GET /api/implementations/completed */
router.get('/completed', auth, async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT im.*, p.name as patient_name FROM implementations im JOIN patients p ON im.patient_id = p.id ORDER BY im.implementation_time DESC'
    );
    // Parse vital_signs JSON if needed
    const parsed = rows.map(r => ({
      ...r,
      vital_signs: typeof r.vital_signs === 'string' ? JSON.parse(r.vital_signs) : (r.vital_signs || {}),
    }));
    res.json(parsed);
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

/* GET /api/implementations/:id */
router.get('/:id', auth, async (req, res) => {
  try {
    const { id } = req.params;
    // Check pending first
    const [pending] = await db.query(
      'SELECT i.*, p.name as patient_name FROM interventions i JOIN patients p ON i.patient_id = p.id WHERE i.id = ?', [id]
    );
    if (pending.length > 0) return res.json(pending[0]);
    // Check completed
    const [completed] = await db.query(
      'SELECT im.*, p.name as patient_name FROM implementations im JOIN patients p ON im.patient_id = p.id WHERE im.id = ?', [id]
    );
    if (completed.length > 0) {
      const item = completed[0];
      item.vital_signs = typeof item.vital_signs === 'string' ? JSON.parse(item.vital_signs) : (item.vital_signs || {});
      return res.json(item);
    }
    return res.status(404).json({ error: 'Implementasi tidak ditemukan' });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

/* POST /api/implementations */
router.post('/', auth, async (req, res) => {
  try {
    const { intervention_id, implementation_note, patient_response, vital_signs, complications, next_action, nurse_name, implementation_time } = req.body;
    if (!intervention_id || !implementation_note) {
      return res.status(400).json({ error: 'Intervention ID dan catatan implementasi wajib diisi!' });
    }
    const [pendingRows] = await db.query(
      'SELECT i.*, p.name as patient_name FROM interventions i JOIN patients p ON i.patient_id = p.id WHERE i.id = ? AND i.status = ?',
      [intervention_id, 'pending']
    );
    if (pendingRows.length === 0) {
      return res.status(404).json({ error: 'Intervensi pending tidak ditemukan' });
    }
    const pending = pendingRows[0];
    const implId = generateId('IMP');
    const implTime = implementation_time || new Date().toISOString();

    await db.query(
      'INSERT INTO implementations (id, intervention_id, patient_id, intervention, implementation_note, patient_response, vital_signs, complications, next_action, nurse_name, implementation_time, status) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)',
      [implId, intervention_id, pending.patient_id, pending.intervention, implementation_note,
       patient_response || '', JSON.stringify(vital_signs || {}), complications || '', next_action || '',
       nurse_name || req.user.fullname || req.user.username, implTime, 'completed']
    );
    // Mark intervention as completed
    await db.query('UPDATE interventions SET status = ? WHERE id = ?', ['completed', intervention_id]);

    await db.query(
      'INSERT INTO activity_log (title, description, color) VALUES (?, ?, ?)',
      ['Implementasi Selesai', `Tindakan keperawatan ${pending.patient_name} telah diselesaikan.`, '#f59e0b']
    );

    const impl = {
      id: implId, patient_id: pending.patient_id, patient_name: pending.patient_name,
      intervention: pending.intervention, implementation_note,
      patient_response: patient_response || '', vital_signs: vital_signs || {},
      nurse_name: nurse_name || req.user.fullname || req.user.username,
      implementation_time: implTime, status: 'completed',
    };
    res.status(201).json({ message: 'Implementasi berhasil disimpan!', implementation: impl });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

/* PUT /api/implementations/:id */
router.put('/:id', auth, async (req, res) => {
  try {
    const [existing] = await db.query('SELECT * FROM implementations WHERE id = ?', [req.params.id]);
    if (existing.length === 0) return res.status(404).json({ error: 'Implementasi tidak ditemukan' });

    const { implementation_note, patient_response, vital_signs, nurse_name } = req.body;
    await db.query(
      'UPDATE implementations SET implementation_note=COALESCE(?,implementation_note), patient_response=COALESCE(?,patient_response), vital_signs=COALESCE(?,vital_signs), nurse_name=COALESCE(?,nurse_name) WHERE id=?',
      [implementation_note || null, patient_response || null, vital_signs ? JSON.stringify(vital_signs) : null, nurse_name || null, req.params.id]
    );
    const [updated] = await db.query(
      'SELECT im.*, p.name as patient_name FROM implementations im JOIN patients p ON im.patient_id = p.id WHERE im.id = ?', [req.params.id]
    );
    await db.query(
      'INSERT INTO activity_log (title, description, color) VALUES (?, ?, ?)',
      ['Implementasi Diperbarui', `Implementasi untuk pasien ${updated[0].patient_name} telah diperbarui.`, '#f59e0b']
    );
    res.json({ message: 'Implementasi berhasil diperbarui', implementation: updated[0] });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

module.exports = router;
