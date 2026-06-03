const express = require('express');
const router = express.Router();
const { db } = require('../../helpers');
const auth = require('../../middleware/auth');

/* GET /api/reports */
router.get('/', auth, async (req, res) => {
  try {
    const [reports] = await db.query('SELECT * FROM reports ORDER BY id ASC');
    const [[{ cnt: totalPasien }]] = await db.query('SELECT COUNT(*) as cnt FROM patients');
    const [[{ cnt: totalImpl }]] = await db.query('SELECT COUNT(*) as cnt FROM implementations');
    const [[{ cnt: totalDiagnosa }]] = await db.query('SELECT COUNT(*) as cnt FROM askep_plans');

    const membaik = reports.filter(r => r.status === 'membaik').length;
    const stabil = reports.filter(r => r.status === 'stabil').length;
    const memburuk = reports.filter(r => r.status === 'memburuk').length;

    // Top diagnoses dari database
    const [topDiag] = await db.query(
      `SELECT diagnosa AS kategori, COUNT(*) AS jumlah FROM reports GROUP BY diagnosa ORDER BY jumlah DESC LIMIT 5`
    );

    // Weekly trend: jumlah laporan per minggu (4 minggu terakhir)
    const [weeklyRows] = await db.query(
      `SELECT YEARWEEK(tanggal, 1) AS yw, COUNT(*) AS cnt FROM reports WHERE tanggal >= DATE_SUB(CURDATE(), INTERVAL 6 WEEK) GROUP BY yw ORDER BY yw ASC LIMIT 6`
    );
    const weeklyTrend = weeklyRows.map(r => r.cnt);

    res.json({
      reports,
      summary: {
        totalPasien,
        totalDiagnosa,
        totalImplementasi: totalImpl,
        membaik, stabil, memburuk,
        topDiagnoses: topDiag,
        weeklyTrend,
      },
    });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

/* POST /api/reports */
router.post('/', auth, async (req, res) => {
  try {
    const { patient_id, diagnosa, implementasi, evaluasi, status } = req.body;
    if (!patient_id || !diagnosa || !status) {
      return res.status(400).json({ error: 'Patient ID, diagnosa, dan status wajib diisi!' });
    }
    const [patients] = await db.query('SELECT * FROM patients WHERE id = ?', [patient_id]);
    if (patients.length === 0) return res.status(404).json({ error: 'Pasien tidak ditemukan' });

    const tanggal = new Date().toISOString().split('T')[0];
    const [result] = await db.query(
      'INSERT INTO reports (patient_id, nama, diagnosa, implementasi, evaluasi, status, tanggal) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [patient_id, patients[0].name, diagnosa, implementasi || '', evaluasi || '', status, tanggal]
    );

    await db.query(
      'INSERT INTO activity_log (title, description, color) VALUES (?, ?, ?)',
      ['Laporan Dibuat', `Laporan keperawatan untuk ${patients[0].name} telah dibuat.`, '#8b5cf6']
    );

    res.status(201).json({
      id: result.insertId, patient_id, nama: patients[0].name,
      diagnosa, implementasi: implementasi || '', evaluasi: evaluasi || '',
      status, tanggal,
    });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

/* GET /api/reports/export/csv — MUST be before /:id to avoid route collision */
router.get('/export/csv', auth, async (req, res) => {
  try {
    const [reports] = await db.query('SELECT * FROM reports ORDER BY id ASC');
    const escapeCsv = (val) => `"${String(val || '').replace(/"/g, '""')}"`;
    const header = 'No,Nama,Diagnosa,Implementasi,Evaluasi,Status,Tanggal\n';
    const rows = reports.map((r, i) =>
      `${i + 1},${escapeCsv(r.nama)},${escapeCsv(r.diagnosa)},${escapeCsv(r.implementasi)},${escapeCsv(r.evaluasi)},${escapeCsv(r.status)},${escapeCsv(r.tanggal)}`
    ).join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=laporan_keperawatan.csv');
    res.send(header + rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

/* GET /api/reports/:id */
router.get('/:id', auth, async (req, res) => {
  try {
    const [reportRows] = await db.query('SELECT * FROM reports WHERE id = ?', [req.params.id]);
    if (reportRows.length === 0) return res.status(404).json({ error: 'Laporan tidak ditemukan' });
    const report = reportRows[0];

    const [patientRows] = await db.query('SELECT * FROM patients WHERE id = ?', [report.patient_id]);
    const [evalRows] = await db.query(
      'SELECT e.*, p.name as nama FROM evaluations e JOIN patients p ON e.patient_id = p.id WHERE e.patient_id = ?', [report.patient_id]
    );
    const [implRows] = await db.query(
      'SELECT * FROM implementations WHERE patient_id = ?', [report.patient_id]
    );

    const evaluation = evalRows.length > 0 ? {
      id: evalRows[0].id, nama: evalRows[0].nama, patient_id: evalRows[0].patient_id,
      status: evalRows[0].status, progress: evalRows[0].progress, trenNyeri: evalRows[0].tren_nyeri,
    } : null;

    res.json({
      report, patient: patientRows[0] || null,
      evaluation, implementations: implRows,
    });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

module.exports = router;
