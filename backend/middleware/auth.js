const { db } = require('../helpers');

async function authMiddleware(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Token tidak ditemukan' });
  }
  const token = authHeader.split(' ')[1];
  try {
    const [rows] = await db.query(
      'SELECT u.* FROM auth_tokens t JOIN users u ON t.user_id = u.id WHERE t.token = ? AND (t.expires_at IS NULL OR t.expires_at > NOW())',
      [token]
    );
    if (rows.length === 0) {
      return res.status(401).json({ error: 'Token tidak valid atau sudah expired' });
    }
    if (rows[0].status === 'Nonaktif') {
      return res.status(403).json({ error: 'Akun Anda telah dinonaktifkan' });
    }
    req.user = rows[0];
    req.token = token;
    next();
  } catch (err) {
    return res.status(500).json({ error: 'Server error' });
  }
}

module.exports = authMiddleware;
