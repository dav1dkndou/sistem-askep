/**
 * Script: Build Embeddings & Sync to Pinecone
 * ==============================================
 * Jalankan script ini untuk:
 * 1. Initialize Pinecone index (buat jika belum ada)
 * 2. Embed semua knowledge dari MySQL
 * 3. Sync ke Pinecone vector database
 * 4. Test beberapa search query
 *
 * Usage: node scripts/build-embeddings.js
 */

require('dotenv').config();

const { initializeVectorStore, searchRelevantChunks } = require('../services/vector-store');

async function main() {
  console.log('=== Building Embeddings & Syncing to Pinecone ===\n');
  console.log(`Pinecone Index: ${process.env.PINECONE_INDEX_NAME || 'sistem-askep'}`);
  console.log(`Embedding Model: ${process.env.EMBEDDING_MODEL || 'text-embedding-3-small'}\n`);

  // Step 1: Initialize (akan embed + sync ke Pinecone)
  await initializeVectorStore();

  console.log('\n=== Testing Search (via Pinecone) ===\n');

  // Step 2: Test beberapa query
  const testQueries = [
    'Pasien mengeluh sesak napas, batuk berdahak, ronkhi, sputum berlebih',
    'Pasien mengeluh nyeri pada perut post operasi, skala nyeri 7, tampak meringis',
    'Pasien diabetes mellitus, akral dingin, CRT > 3 detik, nadi perifer lemah',
    'Pasien mengeluh lemas, mual, nafsu makan menurun, BB turun 5 kg dalam sebulan',
    'Pasien post operasi, terpasang kateter urin dan infus, luka operasi terbuka',
  ];

  for (const query of testQueries) {
    console.log(`\nQuery: "${query}"`);
    console.log('-'.repeat(60));

    const results = await searchRelevantChunks(query, 3, 0.25);
    if (results.length === 0) {
      console.log('  (tidak ada hasil relevan)');
    } else {
      results.forEach((r, i) => {
        console.log(`  ${i + 1}. [${r.chunk.diagnosis_code || r.chunk.id}] ${r.chunk.diagnosis_name || 'Panduan Umum'} → score: ${r.score.toFixed(4)}`);
      });
    }
  }

  console.log('\n=== Done! Embeddings synced to Pinecone successfully ===');
}

main().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
