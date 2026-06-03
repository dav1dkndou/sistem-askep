const express = require('express');
const router = express.Router();
const { db } = require('../../helpers');
const auth = require('../../middleware/auth');

/* GET /api/evaluations */
router.get('/', auth, async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT e.*, p.name as nama FROM evaluations e JOIN patients p ON e.patient_id = p.id ORDER BY e.id ASC'
    );
    const evaluations = rows.map(r => ({
      id: r.id, nama: r.nama, patient_id: r.patient_id,
      status: r.status,
      progress: typeof r.progress === 'string' ? JSON.parse(r.progress) : r.progress,
      trenNyeri: typeof r.tren_nyeri === 'string' ? JSON.parse(r.tren_nyeri) : r.tren_nyeri,
    }));
    res.json(evaluations);
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

/* POST /api/evaluations */
router.post('/', auth, async (req, res) => {
  try {
    const { patient_id, status, progress, trenNyeri } = req.body;
    if (!patient_id || !status) {
      return res.status(400).json({ error: 'Patient ID dan status wajib diisi!' });
    }
    const [patients] = await db.query('SELECT * FROM patients WHERE id = ?', [patient_id]);
    if (patients.length === 0) return res.status(404).json({ error: 'Pasien tidak ditemukan' });

    const [result] = await db.query(
      'INSERT INTO evaluations (patient_id, status, progress, tren_nyeri) VALUES (?, ?, ?, ?)',
      [patient_id, status, JSON.stringify(progress || []), JSON.stringify(trenNyeri || [])]
    );

    await db.query(
      'INSERT INTO activity_log (title, description, color) VALUES (?, ?, ?)',
      ['Evaluasi Ditambahkan', `Evaluasi untuk ${patients[0].name} telah dicatat (${status}).`, '#8b5cf6']
    );

    res.status(201).json({
      id: result.insertId, patient_id, nama: patients[0].name,
      status, progress: progress || [], trenNyeri: trenNyeri || [],
    });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

/* GET /api/evaluations/export — MUST be before /:id to avoid route collision */
router.get('/export', auth, async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT e.*, p.name as nama FROM evaluations e JOIN patients p ON e.patient_id = p.id ORDER BY e.id ASC'
    );
    const escapeCsv = (val) => `"${String(val || '').replace(/"/g, '""')}"`;
    const header = 'No,Nama Pasien,Status,Tren Nyeri,Evaluasi Terakhir\n';
    const csvRows = rows.map((e, i) => {
      const progress = typeof e.progress === 'string' ? JSON.parse(e.progress) : (e.progress || []);
      const trenNyeri = typeof e.tren_nyeri === 'string' ? JSON.parse(e.tren_nyeri) : (e.tren_nyeri || []);
      const lastProgress = progress.length > 0 ? progress[progress.length - 1] : { deskripsi: '-' };
      return `${i + 1},${escapeCsv(e.nama)},${escapeCsv(e.status)},${escapeCsv(trenNyeri.join('-'))},${escapeCsv(lastProgress.deskripsi)}`;
    }).join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=evaluasi_pasien.csv');
    res.send(header + csvRows);
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

/* PUT /api/evaluations/:id */
router.put('/:id', auth, async (req, res) => {
  try {
    const [existing] = await db.query('SELECT e.*, p.name as nama FROM evaluations e JOIN patients p ON e.patient_id = p.id WHERE e.id = ?', [req.params.id]);
    if (existing.length === 0) return res.status(404).json({ error: 'Evaluasi tidak ditemukan' });

    const { status, progress, trenNyeri } = req.body;
    await db.query(
      'UPDATE evaluations SET status=COALESCE(?,status), progress=COALESCE(?,progress), tren_nyeri=COALESCE(?,tren_nyeri) WHERE id=?',
      [status || null, progress ? JSON.stringify(progress) : null, trenNyeri ? JSON.stringify(trenNyeri) : null, req.params.id]
    );

    await db.query(
      'INSERT INTO activity_log (title, description, color) VALUES (?, ?, ?)',
      ['Evaluasi Diperbarui', `Evaluasi ${existing[0].nama} telah diperbarui.`, '#8b5cf6']
    );

    res.json({ message: 'Evaluasi berhasil diperbarui' });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

module.exports = router;
