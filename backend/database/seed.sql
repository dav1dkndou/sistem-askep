-- =============================================================
-- Sistem Askep - Seed Data (Data Awal)
-- Jalankan setelah schema.sql
-- =============================================================

USE sistem_askep;

-- =============================================================
-- 1. SEED USERS
-- Password: admin123 (SHA-256 hash)
-- =============================================================
INSERT INTO users (id, username, email, fullname, password, role, status, total_login, last_login, created_at) VALUES
('U001', 'admin', 'admin@sistemaskep.local', 'Administrator Sistem Askep',
 SHA2('admin123', 256), 'Perawat', 'Aktif', 0, NULL, CURDATE());

-- =============================================================
-- Tidak ada data seed lainnya.
-- Semua data pasien, intervensi, implementasi, evaluasi,
-- laporan, dan activity log dibuat secara realtime melalui aplikasi.
-- =============================================================