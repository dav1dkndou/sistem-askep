/**
 * Vector Store - RAG Engine (Pinecone + MySQL)
 * ==============================================
 * Dual-write architecture:
 * - MySQL  = primary storage (metadata + embedding backup)
 * - Pinecone = vector search engine (semantic similarity)
 * 
 * Sinkronisasi:
 * - Server start → sync MySQL → Pinecone (auto)
 * - Admin CREATE knowledge → INSERT MySQL + UPSERT Pinecone (dual-write)
 * - Admin UPDATE knowledge → UPDATE MySQL + UPSERT Pinecone (dual-write, re-embed)
 * - Admin DELETE knowledge → soft-delete MySQL + DELETE Pinecone (dual-write)
 * - Manual sync → POST /api/knowledge/sync (force re-sync)
 * 
 * Search:
 * - Chatbot & Askep AI → query Pinecone (vector similarity)
 * - Admin list/detail → query MySQL (relational data)
 */

const { Pinecone } = require('@pinecone-database/pinecone');
const { db } = require('../helpers');

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const EMBEDDING_MODEL = process.env.EMBEDDING_MODEL || 'text-embedding-3-small';
const PINECONE_API_KEY = process.env.PINECONE_API_KEY;
const PINECONE_INDEX_NAME = process.env.PINECONE_INDEX_NAME || 'sistem-askep';

// Dimensi embedding sesuai model (text-embedding-3-small = 1536)
const EMBEDDING_DIMENSION = 1536;

let pc = null;           // Pinecone client
let pineconeIndex = null; // Pinecone index reference
let isInitialized = false;

// In-memory cache untuk panduan-umum (dipakai di retrieveContext)
let panduanUmumChunk = null;

/**
 * Panggil OpenAI Embeddings API
 */
async function getEmbeddings(texts) {
  if (!texts || texts.length === 0) return [];

  const response = await fetch('https://api.openai.com/v1/embeddings', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: EMBEDDING_MODEL,
      input: texts,
    }),
  });

  if (!response.ok) {
    const errBody = await response.text();
    throw new Error(`OpenAI Embeddings API error: ${response.status} - ${errBody}`);
  }

  const data = await response.json();
  return data.data
    .sort((a, b) => a.index - b.index)
    .map(item => item.embedding);
}

/**
 * Initialize Pinecone client & index.
 * Jika index belum ada, buat baru.
 * Sync data dari MySQL ke Pinecone.
 */
async function initializeVectorStore() {
  if (isInitialized) return;

  console.log('[RAG] Initializing Pinecone vector store...');

  if (!PINECONE_API_KEY) {
    throw new Error('PINECONE_API_KEY tidak ditemukan di environment variables');
  }

  // Init Pinecone client
  pc = new Pinecone({ apiKey: PINECONE_API_KEY });

  // Cek apakah index sudah ada
  const indexList = await pc.listIndexes();
  const indexNames = (indexList.indexes || []).map(idx => idx.name);

  if (!indexNames.includes(PINECONE_INDEX_NAME)) {
    console.log(`[RAG] Index "${PINECONE_INDEX_NAME}" belum ada, membuat baru...`);
    await pc.createIndex({
      name: PINECONE_INDEX_NAME,
      dimension: EMBEDDING_DIMENSION,
      metric: 'cosine',
      spec: {
        serverless: {
          cloud: 'aws',
          region: 'us-east-1',
        },
      },
    });

    // Tunggu index ready
    console.log('[RAG] Menunggu Pinecone index ready...');
    let ready = false;
    for (let i = 0; i < 60; i++) {
      await new Promise(r => setTimeout(r, 2000));
      const desc = await pc.describeIndex(PINECONE_INDEX_NAME);
      if (desc.status?.ready) {
        ready = true;
        break;
      }
    }
    if (!ready) {
      throw new Error('Pinecone index timeout - tidak ready dalam 2 menit');
    }
    console.log(`[RAG] ✅ Index "${PINECONE_INDEX_NAME}" berhasil dibuat`);
  }

  pineconeIndex = pc.index(PINECONE_INDEX_NAME);

  // Sync data dari MySQL ke Pinecone
  await syncMySQLToPinecone();

  isInitialized = true;
  console.log('[RAG] ✅ Pinecone vector store initialized successfully');
}

/**
 * Sync semua knowledge aktif dari MySQL ke Pinecone.
 * - Embed chunks yang belum punya embedding
 * - Upsert semua ke Pinecone (idempotent)
 * - Hapus dari Pinecone yang sudah non-aktif di MySQL
 */
async function syncMySQLToPinecone() {
  const [activeRows] = await db.query(
    'SELECT * FROM knowledge_base WHERE is_active = 1'
  );

  if (activeRows.length === 0) {
    console.log('[RAG] Knowledge base kosong. Jalankan migration: npm run migrate-knowledge');
    return;
  }

  console.log(`[RAG] Syncing ${activeRows.length} knowledge chunks ke Pinecone...`);

  // --- STEP 1: Embed chunks yang belum punya embedding ---
  const needEmbed = activeRows.filter(r => !r.embedding);
  if (needEmbed.length > 0) {
    console.log(`[RAG] Embedding ${needEmbed.length} chunks yang belum punya vector...`);
    const texts = needEmbed.map(r => {
      const kw = typeof r.keywords === 'string' ? JSON.parse(r.keywords || '[]') : (r.keywords || []);
      return `${r.diagnosis_name || ''} ${kw.join(' ')} ${r.content}`;
    });
    const embeddings = await getEmbeddings(texts);

    for (let i = 0; i < needEmbed.length; i++) {
      needEmbed[i]._embedding = embeddings[i];
      await db.query(
        'UPDATE knowledge_base SET embedding = ? WHERE id = ?',
        [JSON.stringify(embeddings[i]), needEmbed[i].id]
      );
    }
    console.log(`[RAG] ✅ ${needEmbed.length} chunks berhasil di-embed`);
  }

  // --- STEP 2: Upsert semua active rows ke Pinecone ---
  const batchSize = 100;
  let upsertedCount = 0;

  for (let i = 0; i < activeRows.length; i += batchSize) {
    const batch = activeRows.slice(i, i + batchSize);
    const vectors = [];

    for (const row of batch) {
      let embedding;
      if (row._embedding) {
        embedding = row._embedding;
      } else if (row.embedding) {
        embedding = typeof row.embedding === 'string' ? JSON.parse(row.embedding) : row.embedding;
      } else {
        console.warn(`[RAG] ⚠️ Skipping row ${row.id} — no embedding available`);
        continue;
      }

      if (!Array.isArray(embedding) || embedding.length !== EMBEDDING_DIMENSION) {
        console.warn(`[RAG] ⚠️ Skipping row ${row.id} — invalid embedding (length: ${embedding?.length})`);
        continue;
      }

      vectors.push({
        id: row.id,
        values: embedding,
        metadata: buildPineconeMetadata(row),
      });
    }

    if (vectors.length > 0) {
      await pineconeIndex.upsert({ records: vectors });
      upsertedCount += vectors.length;
      console.log(`[RAG] Upserted batch ${Math.floor(i / batchSize) + 1}: ${vectors.length} vectors`);
    }
  }

  // --- STEP 3: Cleanup — hapus dari Pinecone yang sudah non-aktif ---
  const [inactiveRows] = await db.query(
    'SELECT id FROM knowledge_base WHERE is_active = 0'
  );
  if (inactiveRows.length > 0) {
    const inactiveIds = inactiveRows.map(r => r.id);
    try {
      await pineconeIndex.deleteMany({ ids: inactiveIds });
      console.log(`[RAG] 🗑️ Deleted ${inactiveIds.length} inactive vectors dari Pinecone`);
    } catch (err) {
      console.warn(`[RAG] ⚠️ Gagal cleanup inactive vectors:`, err.message);
    }
  }

  // --- STEP 4: Cache panduan-umum ---
  const panduanRow = activeRows.find(r => r.id === 'panduan-umum');
  if (panduanRow) {
    panduanUmumChunk = rowToChunk(panduanRow);
  }

  // --- Verifikasi ---
  try {
    const stats = await pineconeIndex.describeIndexStats();
    console.log(`[RAG] ✅ Sync selesai: ${upsertedCount} upserted, Pinecone total: ${stats.totalRecordCount} vectors`);
  } catch {
    console.log(`[RAG] ✅ Sync selesai: ${upsertedCount} vectors upserted`);
  }
}

/**
 * Force re-sync MySQL → Pinecone (dipanggil dari admin endpoint)
 */
async function forceSyncToPinecone() {
  if (!pineconeIndex) {
    throw new Error('Pinecone belum initialized. Tunggu server start selesai.');
  }
  console.log('[RAG] Force re-sync MySQL → Pinecone...');
  await syncMySQLToPinecone();
  
  const stats = await pineconeIndex.describeIndexStats();
  return {
    synced: true,
    pinecone_vectors: stats.totalRecordCount,
    index_name: PINECONE_INDEX_NAME,
  };
}

/**
 * Get sync status — perbandingan MySQL vs Pinecone
 */
async function getSyncStatus() {
  const [activeRows] = await db.query(
    'SELECT COUNT(*) as cnt FROM knowledge_base WHERE is_active = 1'
  );
  const [embeddedRows] = await db.query(
    'SELECT COUNT(*) as cnt FROM knowledge_base WHERE is_active = 1 AND embedding IS NOT NULL'
  );

  let pineconeCount = 0;
  let pineconeReady = false;
  try {
    if (pineconeIndex) {
      const stats = await pineconeIndex.describeIndexStats();
      pineconeCount = stats.totalRecordCount || 0;
      pineconeReady = true;
    }
  } catch (err) {
    console.warn('[RAG] getSyncStatus Pinecone error:', err.message);
  }

  const mysqlActive = activeRows[0].cnt;
  const mysqlEmbedded = embeddedRows[0].cnt;

  return {
    mysql: {
      active_knowledge: mysqlActive,
      with_embedding: mysqlEmbedded,
      without_embedding: mysqlActive - mysqlEmbedded,
    },
    pinecone: {
      connected: pineconeReady,
      total_vectors: pineconeCount,
      index_name: PINECONE_INDEX_NAME,
    },
    in_sync: pineconeReady && mysqlEmbedded === pineconeCount,
  };
}

/**
 * Build metadata object untuk Pinecone (reusable)
 */
function buildPineconeMetadata(row) {
  return {
    category: row.category || 'Umum',
    subcategory: row.subcategory || 'Umum',
    diagnosis_code: row.diagnosis_code || '',
    diagnosis_name: row.diagnosis_name || '',
    related_slki: JSON.stringify(
      typeof row.related_slki === 'string' ? JSON.parse(row.related_slki || '[]') : (row.related_slki || [])
    ),
    related_siki: JSON.stringify(
      typeof row.related_siki === 'string' ? JSON.parse(row.related_siki || '[]') : (row.related_siki || [])
    ),
    keywords: JSON.stringify(
      typeof row.keywords === 'string' ? JSON.parse(row.keywords || '[]') : (row.keywords || [])
    ),
    content: (row.content || '').substring(0, 39000), // Pinecone metadata limit ~40KB
  };
}

/**
 * Convert DB row ke chunk object
 */
function rowToChunk(row) {
  return {
    id: row.id,
    category: row.category,
    subcategory: row.subcategory,
    diagnosis_code: row.diagnosis_code,
    diagnosis_name: row.diagnosis_name,
    related_slki: typeof row.related_slki === 'string' ? JSON.parse(row.related_slki || '[]') : (row.related_slki || []),
    related_siki: typeof row.related_siki === 'string' ? JSON.parse(row.related_siki || '[]') : (row.related_siki || []),
    keywords: typeof row.keywords === 'string' ? JSON.parse(row.keywords || '[]') : (row.keywords || []),
    text: row.content,
  };
}

/**
 * Convert Pinecone match ke chunk object
 */
function matchToChunk(match) {
  const m = match.metadata || {};
  return {
    id: match.id,
    category: m.category || '',
    subcategory: m.subcategory || '',
    diagnosis_code: m.diagnosis_code || '',
    diagnosis_name: m.diagnosis_name || '',
    related_slki: typeof m.related_slki === 'string' ? JSON.parse(m.related_slki || '[]') : (m.related_slki || []),
    related_siki: typeof m.related_siki === 'string' ? JSON.parse(m.related_siki || '[]') : (m.related_siki || []),
    keywords: typeof m.keywords === 'string' ? JSON.parse(m.keywords || '[]') : (m.keywords || []),
    text: m.content || '',
  };
}

// ===== CRUD Operations (dual-write: MySQL + Pinecone) =====

/**
 * Tambah knowledge baru → embed → INSERT MySQL + UPSERT Pinecone
 */
async function addKnowledge(data) {
  const { id, category, subcategory, diagnosis_code, diagnosis_name, related_slki, related_siki, keywords, content, created_by } = data;

  // STEP 1: Embed via OpenAI
  const embeddingText = `${diagnosis_name || ''} ${(keywords || []).join(' ')} ${content}`;
  const [embedding] = await getEmbeddings([embeddingText]);

  // STEP 2: Simpan ke MySQL (primary store)
  await db.query(
    `INSERT INTO knowledge_base (id, category, subcategory, diagnosis_code, diagnosis_name, related_slki, related_siki, keywords, content, embedding, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      category || 'Umum',
      subcategory || 'Umum',
      diagnosis_code || null,
      diagnosis_name || null,
      JSON.stringify(related_slki || []),
      JSON.stringify(related_siki || []),
      JSON.stringify(keywords || []),
      content,
      JSON.stringify(embedding),
      created_by || null,
    ]
  );

  // STEP 3: Upsert ke Pinecone (vector store)
  let syncedToPinecone = true;
  try {
    await pineconeIndex.upsert({ records: [{
      id,
      values: embedding,
      metadata: {
        category: category || 'Umum',
        subcategory: subcategory || 'Umum',
        diagnosis_code: diagnosis_code || '',
        diagnosis_name: diagnosis_name || '',
        related_slki: JSON.stringify(related_slki || []),
        related_siki: JSON.stringify(related_siki || []),
        keywords: JSON.stringify(keywords || []),
        content: (content || '').substring(0, 39000),
      },
    }] });
    console.log(`[RAG] ✅ Knowledge added (MySQL + Pinecone): ${id} — ${diagnosis_name || id}`);
  } catch (pineconeErr) {
    syncedToPinecone = false;
    // MySQL sudah berhasil, Pinecone gagal → log warning, akan di-sync nanti
    console.error(`[RAG] ⚠️ Knowledge added to MySQL, but Pinecone upsert failed: ${pineconeErr.message}`);
    console.error(`[RAG] ⚠️ Run POST /api/knowledge/sync to fix`);
  }

  return { id, embedded: true, synced_to_pinecone: syncedToPinecone };
}

/**
 * Update knowledge → re-embed → UPDATE MySQL + UPSERT Pinecone
 */
async function updateKnowledge(id, data) {
  const { category, subcategory, diagnosis_code, diagnosis_name, related_slki, related_siki, keywords, content } = data;

  // STEP 1: Re-embed via OpenAI
  const embeddingText = `${diagnosis_name || ''} ${(keywords || []).join(' ')} ${content}`;
  const [embedding] = await getEmbeddings([embeddingText]);

  // STEP 2: Update MySQL
  await db.query(
    `UPDATE knowledge_base SET
      category = ?, subcategory = ?, diagnosis_code = ?, diagnosis_name = ?,
      related_slki = ?, related_siki = ?, keywords = ?, content = ?, embedding = ?
     WHERE id = ?`,
    [
      category, subcategory, diagnosis_code || null, diagnosis_name || null,
      JSON.stringify(related_slki || []),
      JSON.stringify(related_siki || []),
      JSON.stringify(keywords || []),
      content,
      JSON.stringify(embedding),
      id,
    ]
  );

  // STEP 3: Upsert ke Pinecone (overwrite vector + metadata)
  let syncedToPinecone = true;
  try {
    await pineconeIndex.upsert({ records: [{
      id,
      values: embedding,
      metadata: {
        category: category || 'Umum',
        subcategory: subcategory || 'Umum',
        diagnosis_code: diagnosis_code || '',
        diagnosis_name: diagnosis_name || '',
        related_slki: JSON.stringify(related_slki || []),
        related_siki: JSON.stringify(related_siki || []),
        keywords: JSON.stringify(keywords || []),
        content: (content || '').substring(0, 39000),
      },
    }] });
    console.log(`[RAG] ✅ Knowledge updated & re-embedded (MySQL + Pinecone): ${id}`);
  } catch (pineconeErr) {
    syncedToPinecone = false;
    console.error(`[RAG] ⚠️ MySQL updated, but Pinecone upsert failed: ${pineconeErr.message}`);
  }

  return { id, re_embedded: true, synced_to_pinecone: syncedToPinecone };
}

/**
 * Hapus knowledge → soft-delete MySQL + DELETE dari Pinecone
 */
async function deleteKnowledge(id) {
  // STEP 1: Soft delete di MySQL
  await db.query('UPDATE knowledge_base SET is_active = 0 WHERE id = ?', [id]);

  // STEP 2: Hard delete dari Pinecone
  let removedFromPinecone = true;
  try {
    await pineconeIndex.deleteMany({ ids: [id] });
    console.log(`[RAG] ✅ Knowledge deleted (MySQL soft-delete + Pinecone removed): ${id}`);
  } catch (err) {
    removedFromPinecone = false;
    console.warn(`[RAG] ⚠️ MySQL deactivated, but Pinecone delete failed (${id}):`, err.message);
  }

  return { id, deleted: true, removed_from_pinecone: removedFromPinecone };
}

/**
 * Get semua knowledge (untuk admin list) - dari MySQL
 */
async function getAllKnowledge() {
  const [rows] = await db.query(
    `SELECT id, category, subcategory, diagnosis_code, diagnosis_name, 
            related_slki, related_siki, keywords, content, is_active, 
            created_by, created_at, updated_at,
            (embedding IS NOT NULL) as has_embedding
     FROM knowledge_base 
     ORDER BY is_active DESC, category, subcategory, diagnosis_code`
  );
  return rows;
}

/**
 * Get satu knowledge by id - dari MySQL
 */
async function getKnowledgeById(id) {
  const [rows] = await db.query(
    `SELECT id, category, subcategory, diagnosis_code, diagnosis_name, 
            related_slki, related_siki, keywords, content, is_active, 
            created_by, created_at, updated_at
     FROM knowledge_base WHERE id = ?`,
    [id]
  );
  return rows[0] || null;
}

// ===== Search Operations (via Pinecone) =====

/**
 * Cari knowledge chunks yang paling relevan menggunakan Pinecone
 */
async function searchRelevantChunks(query, topK = 3, threshold = 0.3) {
  if (!isInitialized) {
    await initializeVectorStore();
  }

  // Embed query via OpenAI
  const [queryEmbedding] = await getEmbeddings([query]);

  // Query Pinecone
  const queryResult = await pineconeIndex.query({
    vector: queryEmbedding,
    topK: topK + 2, // ambil lebih untuk filter threshold
    includeMetadata: true,
  });

  const results = [];
  for (const match of (queryResult.matches || [])) {
    if (match.score >= threshold) {
      results.push({
        chunk: matchToChunk(match),
        score: match.score,
      });
    }
  }

  return results.slice(0, topK);
}

/**
 * Build search query dari assessment pasien
 */
function buildSearchQuery(patient, assessment) {
  const parts = [];
  if (patient.diagnosis) parts.push(`Diagnosis medis: ${patient.diagnosis}`);
  if (assessment.subjective) parts.push(`Data subjektif: ${assessment.subjective}`);
  if (assessment.objective) parts.push(`Data objektif: ${assessment.objective}`);
  if (assessment.vital) {
    const v = assessment.vital;
    const vp = [];
    if (v.bp) vp.push(`TD ${v.bp}`);
    if (v.pulse) vp.push(`Nadi ${v.pulse}`);
    if (v.temp) vp.push(`Suhu ${v.temp}`);
    if (v.resp) vp.push(`RR ${v.resp}`);
    if (v.spo2) vp.push(`SpO2 ${v.spo2}`);
    if (vp.length > 0) parts.push(`Tanda vital: ${vp.join(', ')}`);
  }
  return parts.join('. ');
}

/**
 * Retrieve context untuk generate askep (RAG pipeline)
 */
async function retrieveContext(patient, assessment, topK = 4) {
  const query = buildSearchQuery(patient, assessment);
  console.log(`[RAG] Search query: "${query.substring(0, 100)}..."`);

  const results = await searchRelevantChunks(query, topK, 0.25);

  console.log(`[RAG] Found ${results.length} relevant chunks (Pinecone):`);
  results.forEach((r, i) => {
    console.log(`  ${i + 1}. [${r.chunk.id}] ${r.chunk.diagnosis_name || r.chunk.id} (score: ${r.score.toFixed(4)})`);
  });

  // Tambahkan panduan umum jika belum ada di results
  const hasPanduan = results.some(r => r.chunk.id === 'panduan-umum');
  if (!hasPanduan && panduanUmumChunk) {
    results.push({ chunk: panduanUmumChunk, score: 0 });
  } else if (!hasPanduan && !panduanUmumChunk) {
    // Fallback: fetch dari MySQL
    const [rows] = await db.query(
      'SELECT * FROM knowledge_base WHERE id = ? AND is_active = 1',
      ['panduan-umum']
    );
    if (rows[0]) {
      panduanUmumChunk = rowToChunk(rows[0]);
      results.push({ chunk: panduanUmumChunk, score: 0 });
    }
  }

  const contextParts = results
    .filter(r => r.chunk.id !== 'panduan-umum')
    .map(r => r.chunk.text);

  if (panduanUmumChunk) {
    contextParts.push(panduanUmumChunk.text);
  }

  return {
    context: contextParts.join('\n\n---\n\n'),
    chunks: results.map(r => ({
      id: r.chunk.id,
      diagnosis_code: r.chunk.diagnosis_code,
      diagnosis_name: r.chunk.diagnosis_name,
      score: r.score,
    })),
  };
}

module.exports = {
  initializeVectorStore,
  searchRelevantChunks,
  retrieveContext,
  buildSearchQuery,
  addKnowledge,
  updateKnowledge,
  deleteKnowledge,
  getAllKnowledge,
  getKnowledgeById,
  getEmbeddings,
  forceSyncToPinecone,
  getSyncStatus,
};
