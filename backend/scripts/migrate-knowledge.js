/**
 * Migrate knowledge-chunks.js → MySQL + Pinecone
 * ==================================================
 * Jalankan: node scripts/migrate-knowledge.js
 * 
 * Alur:
 * 1. Insert data ke MySQL knowledge_base table
 * 2. Generate embeddings via OpenAI
 * 3. Auto-sync ke Pinecone (via initializeVectorStore)
 */

require('dotenv').config();
const { db } = require('../helpers');
const KNOWLEDGE_CHUNKS = require('../data/knowledge-chunks');
const { getEmbeddings, initializeVectorStore } = require('../services/vector-store');

async function migrate() {
  console.log(`[MIGRATE] Memulai migrasi ${KNOWLEDGE_CHUNKS.length} knowledge chunks ke MySQL...`);

  // Cek apakah sudah ada data
  const [existing] = await db.query('SELECT COUNT(*) as cnt FROM knowledge_base');
  if (existing[0].cnt > 0) {
    console.log(`[MIGRATE] ⚠️ Tabel knowledge_base sudah berisi ${existing[0].cnt} data.`);
    const readline = require('readline');
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const answer = await new Promise(resolve => rl.question('Lanjutkan? Data duplikat akan di-skip (y/n): ', resolve));
    rl.close();
    if (answer.toLowerCase() !== 'y') {
      console.log('[MIGRATE] Dibatalkan.');
      process.exit(0);
    }
  }

  // Embed semua chunks sekaligus (batch)
  console.log('[MIGRATE] Generating embeddings untuk semua chunks...');
  const texts = KNOWLEDGE_CHUNKS.map(c => {
    const kw = (c.keywords || []).join(' ');
    return `${c.diagnosis_name || ''} ${kw} ${c.text}`;
  });
  const embeddings = await getEmbeddings(texts);
  console.log(`[MIGRATE] ✅ ${embeddings.length} embeddings generated.`);

  let inserted = 0;
  let skipped = 0;

  for (let i = 0; i < KNOWLEDGE_CHUNKS.length; i++) {
    const c = KNOWLEDGE_CHUNKS[i];
    const embedding = embeddings[i];

    try {
      await db.query(
        `INSERT INTO knowledge_base (id, category, subcategory, diagnosis_code, diagnosis_name, related_slki, related_siki, keywords, content, embedding, created_by)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          c.id,
          c.category || 'Umum',
          c.subcategory || 'Umum',
          c.diagnosis_code || null,
          c.diagnosis_name || null,
          JSON.stringify(c.related_slki || []),
          JSON.stringify(c.related_siki || []),
          JSON.stringify(c.keywords || []),
          c.text,
          JSON.stringify(embedding),
          'system-migration',
        ]
      );
      inserted++;
      console.log(`  ✅ ${c.id} - ${c.diagnosis_name || c.id}`);
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') {
        skipped++;
        console.log(`  ⏭️ ${c.id} - sudah ada, skip`);
      } else {
        console.error(`  ❌ ${c.id} - ERROR:`, err.message);
      }
    }
  }

  console.log(`\n[MIGRATE] Selesai! Inserted: ${inserted}, Skipped: ${skipped}, Total: ${KNOWLEDGE_CHUNKS.length}`);

  // Sync ke Pinecone
  console.log('\n[MIGRATE] Syncing ke Pinecone vector database...');
  await initializeVectorStore();
  console.log('[MIGRATE] ✅ Semua data berhasil di-sync ke Pinecone!');

  process.exit(0);
}

migrate().catch(err => {
  console.error('[MIGRATE] Fatal error:', err);
  process.exit(1);
});
