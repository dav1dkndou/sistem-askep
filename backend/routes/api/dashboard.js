const express = require('express');
const router = express.Router();
const { db } = require('../../helpers');
const auth = require('../../middleware/auth');

function timeAgo(date) {
  const diff = Date.now() - new Date(date).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'Baru saja';
  if (mins < 60) return `${mins} menit yang lalu`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} jam yang lalu`;
  const days = Math.floor(hours / 24);
  return `${days} hari yang lalu`;
}

/* GET /api/dashboard/stats */
router.get('/stats', auth, async (req, res) => {
  try {
    const [[{ cnt: totalPatients }]] = await db.query('SELECT COUNT(*) as cnt FROM patients');
    const [[{ cnt: askepCount }]] = await db.query('SELECT COUNT(*) as cnt FROM askep_plans');
    const [[{ cnt: implCount }]] = await db.query('SELECT COUNT(*) as cnt FROM implementations');
    const [[{ cnt: reportCount }]] = await db.query('SELECT COUNT(*) as cnt FROM reports');

    // Hitung trend: data 7 hari terakhir vs 7 hari sebelumnya
    const [[{ cnt: patientsThisWeek }]] = await db.query('SELECT COUNT(*) as cnt FROM patients WHERE created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)');
    const [[{ cnt: patientsLastWeek }]] = await db.query('SELECT COUNT(*) as cnt FROM patients WHERE created_at >= DATE_SUB(NOW(), INTERVAL 14 DAY) AND created_at < DATE_SUB(NOW(), INTERVAL 7 DAY)');
    const [[{ cnt: askepThisWeek }]] = await db.query('SELECT COUNT(*) as cnt FROM askep_plans WHERE created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)');
    const [[{ cnt: askepLastWeek }]] = await db.query('SELECT COUNT(*) as cnt FROM askep_plans WHERE created_at >= DATE_SUB(NOW(), INTERVAL 14 DAY) AND created_at < DATE_SUB(NOW(), INTERVAL 7 DAY)');
    const [[{ cnt: implThisWeek }]] = await db.query('SELECT COUNT(*) as cnt FROM implementations WHERE created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)');
    const [[{ cnt: implLastWeek }]] = await db.query('SELECT COUNT(*) as cnt FROM implementations WHERE created_at >= DATE_SUB(NOW(), INTERVAL 14 DAY) AND created_at < DATE_SUB(NOW(), INTERVAL 7 DAY)');
    const [[{ cnt: reportThisWeek }]] = await db.query('SELECT COUNT(*) as cnt FROM reports WHERE created_at >= DATE_SUB(NOW(), INTERVAL 7 DAY)');
    const [[{ cnt: reportLastWeek }]] = await db.query('SELECT COUNT(*) as cnt FROM reports WHERE created_at >= DATE_SUB(NOW(), INTERVAL 14 DAY) AND created_at < DATE_SUB(NOW(), INTERVAL 7 DAY)');

    function calcTrend(current, previous) {
      if (previous === 0 && current === 0) return { trend: '0%', trendType: 'neutral' };
      if (previous === 0) return { trend: '+100%', trendType: 'positive' };
      const pct = Math.round(((current - previous) / previous) * 100);
      if (pct > 0) return { trend: `+${pct}%`, trendType: 'positive' };
      if (pct < 0) return { trend: `${pct}%`, trendType: 'negative' };
      return { trend: '0%', trendType: 'neutral' };
    }

    res.json({
      stats: [
        { title: 'Total Pasien', value: totalPatients, desc: 'Pasien terdaftar', ...calcTrend(patientsThisWeek, patientsLastWeek), color: '#10b981' },
        { title: 'Askep Aktif', value: askepCount, desc: 'Rencana sedang berjalan', ...calcTrend(askepThisWeek, askepLastWeek), color: '#3b82f6' },
        { title: 'Implementasi', value: implCount, desc: 'Tindakan selesai', ...calcTrend(implThisWeek, implLastWeek), color: '#f59e0b' },
        { title: 'Laporan', value: reportCount, desc: 'Laporan tersedia', ...calcTrend(reportThisWeek, reportLastWeek), color: '#8b5cf6' },
      ],
    });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

/* GET /api/dashboard/activities */
router.get('/activities', auth, async (req, res) => {
  try {
    const [rows] = await db.query('SELECT * FROM activity_log ORDER BY created_at DESC LIMIT 10');
    const activities = rows.map(a => ({
      title: a.title,
      desc: a.description,
      time: a.created_at,
      color: a.color,
      timeAgo: timeAgo(a.created_at),
    }));
    res.json(activities);
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

module.exports = router;
