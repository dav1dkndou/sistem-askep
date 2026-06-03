const express = require('express');
const router = express.Router();
const { db, generateId } = require('../../helpers');
const auth = require('../../middleware/auth');

/* GET /api/patients */
router.get('/', auth, async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM patients ORDER BY created_at DESC');
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

/* GET /api/patients/:id */
router.get('/:id', auth, async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM patients WHERE id = ?', [req.params.id]);
    if (rows.length === 0) return res.status(404).json({ error: 'Pasien tidak ditemukan' });
    res.json(rows[0]);
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

/* POST /api/patients */
router.post('/', auth, async (req, res) => {
  try {
    const { name, age, gender, diagnosis, status } = req.body;
    if (!name || !age || !gender || !diagnosis || !status) {
      return res.status(400).json({ error: 'Semua field wajib diisi!' });
    }
    // Auto-generate ID and RM (use MAX to avoid collision after deletion)
    const [maxRows] = await db.query("SELECT COALESCE(MAX(CAST(SUBSTRING(id, 2) AS UNSIGNED)), 0) as maxNum FROM patients");
    const num = maxRows[0].maxNum + 1;
    const id = 'P' + String(num).padStart(3, '0');
    const rm = 'RM' + String(num).padStart(3, '0');
    const avatar = name.charAt(0).toUpperCase();

    try {
      await db.query(
        'INSERT INTO patients (id, rm, name, age, gender, diagnosis, status, avatar) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [id, rm, name, Number(age), gender, diagnosis, status, avatar]
      );
    } catch (dupErr) {
      if (dupErr.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ error: 'ID atau RM sudah ada, silakan coba lagi' });
      }
      throw dupErr;
    }
    await db.query(
      'INSERT INTO activity_log (title, description, color) VALUES (?, ?, ?)',
      ['Pasien Baru Ditambahkan', `${name} telah didaftarkan ke sistem.`, '#10b981']
    );
    res.status(201).json({ id, rm, name, age: Number(age), gender, diagnosis, status, avatar });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

/* PUT /api/patients/:id */
router.put('/:id', auth, async (req, res) => {
  try {
    const [existing] = await db.query('SELECT * FROM patients WHERE id = ?', [req.params.id]);
    if (existing.length === 0) return res.status(404).json({ error: 'Pasien tidak ditemukan' });

    const { name, age, gender, diagnosis, status } = req.body;
    const updated = {
      name: name || existing[0].name,
      age: age ? Number(age) : existing[0].age,
      gender: gender || existing[0].gender,
      diagnosis: diagnosis || existing[0].diagnosis,
      status: status || existing[0].status,
    };
    updated.avatar = updated.name.charAt(0).toUpperCase();

    await db.query(
      'UPDATE patients SET name=?, age=?, gender=?, diagnosis=?, status=?, avatar=? WHERE id=?',
      [updated.name, updated.age, updated.gender, updated.diagnosis, updated.status, updated.avatar, req.params.id]
    );
    await db.query(
      'INSERT INTO activity_log (title, description, color) VALUES (?, ?, ?)',
      ['Data Pasien Diperbarui', `Data ${updated.name} telah diperbarui.`, '#3b82f6']
    );
    res.json({ id: req.params.id, rm: existing[0].rm, ...updated });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

/* DELETE /api/patients/:id */
router.delete('/:id', auth, async (req, res) => {
  try {
    const [existing] = await db.query('SELECT name FROM patients WHERE id = ?', [req.params.id]);
    if (existing.length === 0) return res.status(404).json({ error: 'Pasien tidak ditemukan' });
    await db.query('DELETE FROM patients WHERE id = ?', [req.params.id]);
    await db.query(
      'INSERT INTO activity_log (title, description, color) VALUES (?, ?, ?)',
      ['Pasien Dihapus', `Data pasien ${existing[0].name} telah dihapus dari sistem.`, '#ef4444']
    );
    res.json({ message: `Pasien ${existing[0].name} berhasil dihapus` });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

module.exports = router;
