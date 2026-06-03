const express = require('express');
const router = express.Router();
const { db, hashPassword, generateToken, generateId } = require('../../helpers');
const auth = require('../../middleware/auth');

/* POST /api/auth/login */
router.post('/login', async (req, res) => {
  try {
    const { username, password } = req.body;
    if (!username || !password) {
      return res.status(400).json({ error: 'Username dan password wajib diisi!' });
    }
    const [users] = await db.query('SELECT * FROM users WHERE username = ?', [username]);
    if (users.length === 0 || users[0].password !== hashPassword(password)) {
      return res.status(401).json({ error: 'Username atau password salah!' });
    }
    const user = users[0];
    const token = generateToken();
    await db.query('INSERT INTO auth_tokens (token, user_id, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 7 DAY))', [token, user.id]);
    await db.query('UPDATE users SET last_login = NOW(), total_login = total_login + 1 WHERE id = ?', [user.id]);
    await db.query(
      'INSERT INTO activity_log (title, description, color) VALUES (?, ?, ?)',
      ['Login Sistem', `${user.fullname || user.username} berhasil login.`, '#10b981']
    );
    res.json({
      token,
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        fullname: user.fullname,
        role: user.role,
        status: user.status,
        totalLogin: user.total_login + 1,
        createdAt: user.created_at,
        lastLogin: new Date().toISOString(),
      },
    });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

/* POST /api/auth/register */
router.post('/register', async (req, res) => {
  try {
    const { username, email, fullname, password } = req.body;
    if (!username || !email || !fullname || !password) {
      return res.status(400).json({ error: 'Semua field wajib diisi!' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password minimal 6 karakter!' });
    }
    const [existUser] = await db.query('SELECT id FROM users WHERE username = ?', [username]);
    if (existUser.length > 0) {
      return res.status(400).json({ error: 'Username sudah digunakan!' });
    }
    const [existEmail] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
    if (existEmail.length > 0) {
      return res.status(400).json({ error: 'Email sudah digunakan!' });
    }
    const id = generateId('U');
    const now = new Date();
    await db.query(
      'INSERT INTO users (id, username, email, fullname, password, role, status, total_login, last_login, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      [id, username, email, fullname, hashPassword(password), 'Perawat', 'Aktif', 1, now, now.toISOString().split('T')[0]]
    );
    const token = generateToken();
    await db.query('INSERT INTO auth_tokens (token, user_id, expires_at) VALUES (?, ?, DATE_ADD(NOW(), INTERVAL 7 DAY))', [token, id]);
    await db.query(
      'INSERT INTO activity_log (title, description, color) VALUES (?, ?, ?)',
      ['User Baru Terdaftar', `${fullname} mendaftar ke sistem.`, '#3b82f6']
    );
    res.status(201).json({
      token,
      user: {
        id, username, email, fullname,
        role: 'Perawat', status: 'Aktif', totalLogin: 1,
        createdAt: now.toISOString().split('T')[0],
        lastLogin: now.toISOString(),
      },
    });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

/* GET /api/auth/profile */
router.get('/profile', auth, (req, res) => {
  const u = req.user;
  res.json({
    id: u.id, username: u.username, email: u.email, fullname: u.fullname,
    role: u.role, status: u.status, totalLogin: u.total_login,
    createdAt: u.created_at, lastLogin: u.last_login,
  });
});

/* PUT /api/auth/profile */
router.put('/profile', auth, async (req, res) => {
  try {
    const { fullname, email } = req.body;
    const user = req.user;
    if (email) {
      const [exist] = await db.query('SELECT id FROM users WHERE email = ? AND id != ?', [email, user.id]);
      if (exist.length > 0) return res.status(400).json({ error: 'Email sudah digunakan!' });
    }
    await db.query(
      'UPDATE users SET fullname = COALESCE(?, fullname), email = COALESCE(?, email) WHERE id = ?',
      [fullname || null, email || null, user.id]
    );
    await db.query(
      'INSERT INTO activity_log (title, description, color) VALUES (?, ?, ?)',
      ['Edit Profil', `${fullname || user.fullname} memperbarui profil.`, '#8b5cf6']
    );
    res.json({
      message: 'Profil berhasil diperbarui',
      user: { id: user.id, username: user.username, email: email || user.email, fullname: fullname || user.fullname, role: user.role },
    });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

/* PUT /api/auth/password */
router.put('/password', auth, async (req, res) => {
  try {
    const { oldPassword, newPassword } = req.body;
    if (!oldPassword || !newPassword) {
      return res.status(400).json({ error: 'Password lama dan baru wajib diisi!' });
    }
    if (newPassword.length < 6) {
      return res.status(400).json({ error: 'Password baru minimal 6 karakter!' });
    }
    if (req.user.password !== hashPassword(oldPassword)) {
      return res.status(400).json({ error: 'Password lama salah!' });
    }
    await db.query('UPDATE users SET password = ? WHERE id = ?', [hashPassword(newPassword), req.user.id]);
    await db.query(
      'INSERT INTO activity_log (title, description, color) VALUES (?, ?, ?)',
      ['Ubah Password', `${req.user.fullname || req.user.username} mengubah password.`, '#f59e0b']
    );
    res.json({ message: 'Password berhasil diubah' });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

/* POST /api/auth/logout */
router.post('/logout', auth, async (req, res) => {
  try {
    await db.query(
      'INSERT INTO activity_log (title, description, color) VALUES (?, ?, ?)',
      ['Logout Sistem', `${req.user.fullname || req.user.username} telah logout dari sistem.`, '#6b7280']
    );
    await db.query('DELETE FROM auth_tokens WHERE token = ?', [req.token]);
    res.json({ message: 'Berhasil logout' });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

module.exports = router;
