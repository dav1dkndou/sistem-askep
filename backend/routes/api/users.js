/**
 * User Management API Routes (Admin Only)
 * ==========================================
 * CRUD users, ubah role, aktifkan/nonaktifkan user.
 */

const express = require('express');
const router = express.Router();
const { db, hashPassword, generateId } = require('../../helpers');
const auth = require('../../middleware/auth');

// Semua route butuh auth
router.use(auth);

// Middleware: hanya Admin
function adminOnly(req, res, next) {
  if (req.user.role !== 'Admin') {
    return res.status(403).json({ error: 'Hanya Admin yang dapat mengelola user' });
  }
  next();
}

/**
 * GET /api/users
 * List semua user (admin only)
 */
router.get('/', adminOnly, async (req, res) => {
  try {
    const [rows] = await db.query(
      `SELECT id, username, email, fullname, role, status, total_login, last_login, created_at
       FROM users ORDER BY created_at ASC`
    );
    res.json({ users: rows });
  } catch (err) {
    console.error('[Users] GET list error:', err.message);
    res.status(500).json({ error: 'Gagal mengambil data user' });
  }
});

/**
 * GET /api/users/stats
 * Statistik user (admin only)
 */
router.get('/stats', adminOnly, async (req, res) => {
  try {
    const [[{ total }]] = await db.query('SELECT COUNT(*) as total FROM users');
    const [[{ aktif }]] = await db.query("SELECT COUNT(*) as aktif FROM users WHERE status = 'Aktif'");
    const [[{ admin_count }]] = await db.query("SELECT COUNT(*) as admin_count FROM users WHERE role = 'Admin'");
    const [[{ perawat_count }]] = await db.query("SELECT COUNT(*) as perawat_count FROM users WHERE role = 'Perawat'");
    const [[{ kepala_count }]] = await db.query("SELECT COUNT(*) as kepala_count FROM users WHERE role = 'Kepala Ruangan'");
    res.json({ total, aktif, nonaktif: total - aktif, admin_count, perawat_count, kepala_count });
  } catch (err) {
    res.status(500).json({ error: 'Gagal mengambil statistik user' });
  }
});

/**
 * POST /api/users
 * Tambah user baru (admin only)
 */
router.post('/', adminOnly, async (req, res) => {
  try {
    const { username, email, fullname, password, role } = req.body;

    if (!username || !email || !fullname || !password) {
      return res.status(400).json({ error: 'Username, email, nama lengkap, dan password wajib diisi' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password minimal 6 karakter' });
    }

    // Cek duplikat username
    const [existUser] = await db.query('SELECT id FROM users WHERE username = ?', [username]);
    if (existUser.length > 0) {
      return res.status(409).json({ error: 'Username sudah digunakan' });
    }

    // Cek duplikat email
    const [existEmail] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existEmail.length > 0) {
      return res.status(409).json({ error: 'Email sudah digunakan' });
    }

    const validRoles = ['Perawat', 'Admin', 'Kepala Ruangan'];
    const userRole = validRoles.includes(role) ? role : 'Perawat';

    const id = generateId('U');
    const now = new Date();

    await db.query(
      `INSERT INTO users (id, username, email, fullname, password, role, status, total_login, last_login, created_at)
       VALUES (?, ?, ?, ?, ?, ?, 'Aktif', 0, NULL, ?)`,
      [id, username, email, fullname, hashPassword(password), userRole, now.toISOString().split('T')[0]]
    );

    await db.query(
      'INSERT INTO activity_log (title, description, color) VALUES (?, ?, ?)',
      ['User Baru Ditambahkan', `Admin menambahkan user ${fullname} (${userRole}).`, '#10b981']
    );

    res.status(201).json({
      message: 'User berhasil ditambahkan',
      user: { id, username, email, fullname, role: userRole, status: 'Aktif' },
    });
  } catch (err) {
    console.error('[Users] POST error:', err.message);
    res.status(500).json({ error: 'Gagal menambahkan user: ' + err.message });
  }
});

/**
 * PUT /api/users/:id
 * Update user (admin only) — ubah role, fullname, email, status
 */
router.put('/:id', adminOnly, async (req, res) => {
  try {
    const [existing] = await db.query('SELECT * FROM users WHERE id = ?', [req.params.id]);
    if (existing.length === 0) {
      return res.status(404).json({ error: 'User tidak ditemukan' });
    }

    const user = existing[0];
    const { fullname, email, role, status } = req.body;

    // Cegah admin menurunkan dirinya sendiri
    if (req.params.id === req.user.id && role && role !== 'Admin') {
      return res.status(400).json({ error: 'Anda tidak dapat mengubah role sendiri dari Admin' });
    }

    // Cegah admin menonaktifkan dirinya sendiri
    if (req.params.id === req.user.id && status === 'Nonaktif') {
      return res.status(400).json({ error: 'Anda tidak dapat menonaktifkan akun sendiri' });
    }

    // Cek duplikat email jika diubah
    if (email && email !== user.email) {
      const [existEmail] = await db.query('SELECT id FROM users WHERE email = ? AND id != ?', [email, req.params.id]);
      if (existEmail.length > 0) {
        return res.status(409).json({ error: 'Email sudah digunakan oleh user lain' });
      }
    }

    const validRoles = ['Perawat', 'Admin', 'Kepala Ruangan'];
    const newRole = (role && validRoles.includes(role)) ? role : user.role;
    const validStatuses = ['Aktif', 'Nonaktif'];
    const newStatus = (status && validStatuses.includes(status)) ? status : user.status;

    await db.query(
      `UPDATE users SET fullname = ?, email = ?, role = ?, status = ? WHERE id = ?`,
      [
        fullname || user.fullname,
        email || user.email,
        newRole,
        newStatus,
        req.params.id,
      ]
    );

    // Jika user dinonaktifkan, hapus semua token (force logout)
    if (newStatus === 'Nonaktif' && user.status === 'Aktif') {
      await db.query('DELETE FROM auth_tokens WHERE user_id = ?', [req.params.id]);
    }

    await db.query(
      'INSERT INTO activity_log (title, description, color) VALUES (?, ?, ?)',
      ['User Diperbarui', `Admin memperbarui data user ${fullname || user.fullname} (role: ${newRole}).`, '#3b82f6']
    );

    res.json({
      message: 'User berhasil diperbarui',
      user: {
        id: req.params.id,
        username: user.username,
        email: email || user.email,
        fullname: fullname || user.fullname,
        role: newRole,
        status: newStatus,
      },
    });
  } catch (err) {
    console.error('[Users] PUT error:', err.message);
    res.status(500).json({ error: 'Gagal memperbarui user: ' + err.message });
  }
});

/**
 * PUT /api/users/:id/reset-password
 * Reset password user (admin only)
 */
router.put('/:id/reset-password', adminOnly, async (req, res) => {
  try {
    const [existing] = await db.query('SELECT * FROM users WHERE id = ?', [req.params.id]);
    if (existing.length === 0) {
      return res.status(404).json({ error: 'User tidak ditemukan' });
    }

    const { newPassword } = req.body;
    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ error: 'Password baru minimal 6 karakter' });
    }

    await db.query('UPDATE users SET password = ? WHERE id = ?', [hashPassword(newPassword), req.params.id]);

    // Hapus semua token user (force re-login)
    await db.query('DELETE FROM auth_tokens WHERE user_id = ?', [req.params.id]);

    await db.query(
      'INSERT INTO activity_log (title, description, color) VALUES (?, ?, ?)',
      ['Password Direset', `Admin mereset password user ${existing[0].fullname || existing[0].username}.`, '#f59e0b']
    );

    res.json({ message: `Password user ${existing[0].username} berhasil direset` });
  } catch (err) {
    console.error('[Users] Reset password error:', err.message);
    res.status(500).json({ error: 'Gagal mereset password' });
  }
});

/**
 * DELETE /api/users/:id
 * Hapus user (admin only) — hard delete
 */
router.delete('/:id', adminOnly, async (req, res) => {
  try {
    // Cegah admin menghapus dirinya sendiri
    if (req.params.id === req.user.id) {
      return res.status(400).json({ error: 'Anda tidak dapat menghapus akun sendiri' });
    }

    const [existing] = await db.query('SELECT * FROM users WHERE id = ?', [req.params.id]);
    if (existing.length === 0) {
      return res.status(404).json({ error: 'User tidak ditemukan' });
    }

    // Hapus tokens dulu
    await db.query('DELETE FROM auth_tokens WHERE user_id = ?', [req.params.id]);
    // Hapus user
    await db.query('DELETE FROM users WHERE id = ?', [req.params.id]);

    await db.query(
      'INSERT INTO activity_log (title, description, color) VALUES (?, ?, ?)',
      ['User Dihapus', `Admin menghapus user ${existing[0].fullname || existing[0].username}.`, '#ef4444']
    );

    res.json({ message: `User ${existing[0].username} berhasil dihapus` });
  } catch (err) {
    console.error('[Users] DELETE error:', err.message);
    res.status(500).json({ error: 'Gagal menghapus user' });
  }
});

module.exports = router;
