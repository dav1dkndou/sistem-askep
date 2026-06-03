-- =============================================================
-- TABEL KNOWLEDGE BASE (Vector Database untuk RAG)
-- =============================================================
-- Jalankan di server: mysql -u root -p sistem_askep < knowledge-schema.sql
-- =============================================================

USE sistem_askep;

CREATE TABLE IF NOT EXISTS knowledge_base (
  id VARCHAR(100) PRIMARY KEY,
  category VARCHAR(100) NOT NULL DEFAULT 'Fisiologis',
  subcategory VARCHAR(100) NOT NULL DEFAULT 'Umum',
  diagnosis_code VARCHAR(20) NULL COMMENT 'Kode SDKI mis. D.0001',
  diagnosis_name VARCHAR(300) NULL COMMENT 'Nama diagnosis SDKI',
  related_slki JSON NULL COMMENT '["L.01001"]',
  related_siki JSON NULL COMMENT '["I.01011"]',
  keywords JSON NOT NULL COMMENT '["batuk","sputum"]',
  content TEXT NOT NULL COMMENT 'Teks lengkap knowledge chunk',
  embedding JSON NULL COMMENT 'Vector embedding dari OpenAI',
  is_active TINYINT(1) DEFAULT 1,
  created_by VARCHAR(100) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE INDEX idx_knowledge_active ON knowledge_base(is_active);
CREATE INDEX idx_knowledge_category ON knowledge_base(category);
CREATE INDEX idx_knowledge_diagnosis ON knowledge_base(diagnosis_code);
