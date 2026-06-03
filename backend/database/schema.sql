-- =============================================================
-- Sistem Askep - Database Schema
-- Server: 103.162.115.123
--
-- Jalankan di server:
--   mysql -u root -p < schema.sql
--   mysql -u root -p < seed.sql
-- =============================================================

-- Buat database
CREATE DATABASE IF NOT EXISTS sistem_askep
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

-- Buat user MySQL untuk aplikasi
CREATE USER IF NOT EXISTS 'askep_user'@'localhost' IDENTIFIED BY 'AskepSecure2026!';
GRANT ALL PRIVILEGES ON sistem_askep.* TO 'askep_user'@'localhost';
FLUSH PRIVILEGES;

USE sistem_askep;

-- =============================================================
-- 1. TABEL USERS
-- =============================================================
CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(50) PRIMARY KEY,
  username VARCHAR(100) NOT NULL UNIQUE,
  email VARCHAR(150) NOT NULL UNIQUE,
  fullname VARCHAR(200) NOT NULL,
  password VARCHAR(64) NOT NULL COMMENT 'SHA-256 hash',
  role ENUM('Perawat', 'Admin', 'Kepala Ruangan') DEFAULT 'Perawat',
  status ENUM('Aktif', 'Nonaktif') DEFAULT 'Aktif',
  total_login INT DEFAULT 0,
  last_login DATETIME NULL,
  created_at DATE NOT NULL,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- =============================================================
-- 2. TABEL AUTH TOKENS
-- =============================================================
CREATE TABLE IF NOT EXISTS auth_tokens (
  token VARCHAR(64) PRIMARY KEY,
  user_id VARCHAR(50) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  expires_at TIMESTAMP NULL,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- =============================================================
-- 3. TABEL PATIENTS (Pasien)
-- =============================================================
CREATE TABLE IF NOT EXISTS patients (
  id VARCHAR(50) PRIMARY KEY,
  rm VARCHAR(20) NOT NULL UNIQUE COMMENT 'Nomor Rekam Medis',
  name VARCHAR(200) NOT NULL,
  age INT NOT NULL,
  gender ENUM('Laki-laki', 'Perempuan') NOT NULL,
  diagnosis VARCHAR(300) NOT NULL,
  status ENUM('Rawat Inap', 'Rawat Jalan', 'Pulang') NOT NULL,
  avatar CHAR(1) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- =============================================================
-- 4. TABEL ASKEP PLANS (Rencana Asuhan Keperawatan)
-- =============================================================
CREATE TABLE IF NOT EXISTS askep_plans (
  id VARCHAR(50) PRIMARY KEY,
  patient_id VARCHAR(50) NOT NULL,
  assessment_subjective TEXT NULL,
  assessment_objective TEXT NULL,
  plan_data JSON NOT NULL COMMENT 'Diagnosa, intervensi, outcome dalam JSON',
  created_by VARCHAR(100) NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- =============================================================
-- 5. TABEL INTERVENTIONS (Intervensi / Tindakan Pending)
-- =============================================================
CREATE TABLE IF NOT EXISTS interventions (
  id VARCHAR(50) PRIMARY KEY,
  patient_id VARCHAR(50) NOT NULL,
  plan_id VARCHAR(50) NULL,
  intervention TEXT NOT NULL,
  frequency VARCHAR(100) NULL,
  scheduled_time DATETIME NULL,
  priority ENUM('Tinggi', 'Sedang', 'Rendah') DEFAULT 'Sedang',
  status ENUM('pending', 'completed', 'cancelled') DEFAULT 'pending',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE,
  FOREIGN KEY (plan_id) REFERENCES askep_plans(id) ON DELETE SET NULL
) ENGINE=InnoDB;

-- =============================================================
-- 6. TABEL IMPLEMENTATIONS (Implementasi / Tindakan Selesai)
-- =============================================================
CREATE TABLE IF NOT EXISTS implementations (
  id VARCHAR(50) PRIMARY KEY,
  intervention_id VARCHAR(50) NULL,
  patient_id VARCHAR(50) NOT NULL,
  intervention TEXT NOT NULL COMMENT 'Nama tindakan',
  implementation_note TEXT NOT NULL,
  patient_response TEXT NULL,
  vital_signs JSON NULL COMMENT '{"blood_pressure":"130/80","pulse":"88",...}',
  complications TEXT NULL,
  next_action TEXT NULL,
  nurse_name VARCHAR(200) NULL,
  implementation_time DATETIME NOT NULL,
  status ENUM('completed', 'revised') DEFAULT 'completed',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (intervention_id) REFERENCES interventions(id) ON DELETE SET NULL,
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- =============================================================
-- 7. TABEL EVALUATIONS (Evaluasi Pasien)
-- =============================================================
CREATE TABLE IF NOT EXISTS evaluations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id VARCHAR(50) NOT NULL,
  status ENUM('membaik', 'monitoring', 'memburuk') NOT NULL,
  progress JSON NOT NULL COMMENT '[{"hari":"Hari 1","deskripsi":"...","status":"done"}]',
  tren_nyeri JSON NOT NULL COMMENT '[8,6,4,3]',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- =============================================================
-- 8. TABEL REPORTS (Laporan Keperawatan)
-- =============================================================
CREATE TABLE IF NOT EXISTS reports (
  id INT AUTO_INCREMENT PRIMARY KEY,
  patient_id VARCHAR(50) NOT NULL,
  nama VARCHAR(200) NOT NULL,
  diagnosa VARCHAR(300) NOT NULL,
  implementasi TEXT NOT NULL,
  evaluasi TEXT NOT NULL,
  status ENUM('membaik', 'stabil', 'memburuk') NOT NULL,
  tanggal DATE NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (patient_id) REFERENCES patients(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- =============================================================
-- 9. TABEL ACTIVITY LOG
-- =============================================================
CREATE TABLE IF NOT EXISTS activity_log (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  color VARCHAR(10) DEFAULT '#3b82f6',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- =============================================================
-- 10. TABEL KNOWLEDGE BASE (RAG Vector Store)
-- =============================================================
CREATE TABLE IF NOT EXISTS knowledge_base (
  id VARCHAR(100) PRIMARY KEY,
  category VARCHAR(100) NOT NULL DEFAULT 'Fisiologis',
  subcategory VARCHAR(100) NOT NULL DEFAULT 'Umum',
  diagnosis_code VARCHAR(20) NULL,
  diagnosis_name VARCHAR(300) NULL,
  related_slki JSON NULL,
  related_siki JSON NULL,
  keywords JSON NOT NULL,
  content TEXT NOT NULL,
  embedding JSON NULL COMMENT 'Vector embedding dari OpenAI text-embedding-3-small',
  is_active TINYINT(1) DEFAULT 1,
  created_by VARCHAR(100) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX idx_kb_category (category),
  INDEX idx_kb_diagnosis (diagnosis_code),
  INDEX idx_kb_active (is_active)
) ENGINE=InnoDB;

-- =============================================================
-- INDEXES untuk performa query
-- =============================================================
CREATE INDEX idx_patients_status ON patients(status);
CREATE INDEX idx_patients_name ON patients(name);
CREATE INDEX idx_interventions_patient ON interventions(patient_id);
CREATE INDEX idx_interventions_status ON interventions(status);
CREATE INDEX idx_implementations_patient ON implementations(patient_id);
CREATE INDEX idx_evaluations_patient ON evaluations(patient_id);
CREATE INDEX idx_reports_patient ON reports(patient_id);
CREATE INDEX idx_reports_status ON reports(status);
CREATE INDEX idx_activity_log_created ON activity_log(created_at DESC);
CREATE INDEX idx_auth_tokens_user ON auth_tokens(user_id);
