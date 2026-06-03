/**
 * OpenAI GPT Service + RAG Pipeline
 * ====================================
 * Modul untuk generate Askep menggunakan OpenAI GPT API
 * dengan Retrieval-Augmented Generation (RAG).
 *
 * Alur RAG:
 * 1. Assessment pasien → Embedding query
 * 2. Vector search → Ambil knowledge chunks paling relevan
 * 3. Chunks relevan → Masukkan ke system prompt sebagai konteks
 * 4. GPT generate askep berdasarkan konteks yang fokus & relevan
 *
 * Keuntungan RAG vs kirim semua referensi:
 * - Lebih hemat token (hanya kirim yang relevan)
 * - Hasil lebih akurat (GPT fokus pada konteks yang tepat)
 * - Scalable (bisa tambah ratusan diagnosis tanpa masalah token limit)
 */

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';

const { retrieveContext } = require('./vector-store');

/**
 * Panggil OpenAI GPT API untuk generate rencana askep (dengan RAG)
 * @param {Object} patient - Data pasien dari database
 * @param {Object} assessment - Assessment dari perawat (subjective, objective, vital)
 * @returns {Object} Plan { nursing_diagnoses, interventions, outcomes, rag_metadata }
 */
async function generateWithGPT(patient, assessment) {
  // === STEP 1: RETRIEVE relevant knowledge chunks ===
  console.log('[RAG] Retrieving relevant SDKI/SLKI/SIKI context...');
  const ragResult = await retrieveContext(patient, assessment, 4);
  console.log(`[RAG] Retrieved ${ragResult.chunks.length} relevant pathways`);

  const vitalText = assessment.vital
    ? `TD: ${assessment.vital.bp || '-'}, Nadi: ${assessment.vital.pulse || '-'}, Suhu: ${assessment.vital.temp || '-'}, RR: ${assessment.vital.resp || '-'}, SpO2: ${assessment.vital.spo2 || '-'}`
    : 'Tidak ada data vital';

  // === STEP 2: BUILD prompt with retrieved context ===
  const systemPrompt = `Anda adalah sistem AI asisten keperawatan yang bertugas membuat Asuhan Keperawatan (Askep) berdasarkan standar keperawatan Indonesia (SDKI, SLKI, SIKI).

ATURAN PENTING:
1. Gunakan HANYA referensi SDKI/SLKI/SIKI yang diberikan di bawah ini sebagai dasar.
2. Diagnosis keperawatan HARUS menggunakan format: "[Masalah] berhubungan dengan [Etiologi] dibuktikan dengan [Tanda & Gejala]"
3. Luaran HARUS merujuk pada kode SLKI yang sesuai.
4. Intervensi HARUS merujuk pada kode SIKI yang sesuai.
5. Semua output dalam Bahasa Indonesia.
6. Berikan 2-3 diagnosis keperawatan yang paling relevan.
7. Berikan 3-5 intervensi per diagnosis.
8. Berikan 1-2 luaran (outcome) per diagnosis.
9. Sesuaikan dengan kondisi spesifik pasien.
10. Prioritaskan diagnosis dari referensi yang diberikan, tapi jika data pasien menunjukkan masalah lain yang jelas, Anda boleh menambahkan diagnosis keperawatan lain yang sesuai standar SDKI.

REFERENSI SDKI/SLKI/SIKI YANG RELEVAN DENGAN KONDISI PASIEN:
(Diambil secara otomatis oleh sistem RAG berdasarkan assessment pasien)

${ragResult.context}`;

  const userPrompt = `Buatkan Asuhan Keperawatan untuk pasien berikut:

DATA PASIEN:
- Nama: ${patient.name}
- Usia: ${patient.age} tahun
- Jenis Kelamin: ${patient.gender}
- Diagnosis Medis: ${patient.diagnosis}
- Ruangan: ${patient.room || '-'}

DATA PENGKAJIAN (ASSESSMENT):
- Data Subjektif: ${assessment.subjective}
- Data Objektif: ${assessment.objective}
- Tanda Vital: ${vitalText}

INSTRUKSI OUTPUT:
Berikan output dalam format JSON VALID (tanpa markdown, tanpa backtick) dengan struktur berikut:
{
  "nursing_diagnoses": [
    {
      "id": 1,
      "diagnosis": "Nama diagnosis lengkap dengan format SDKI",
      "sdki_code": "D.XXXX",
      "related_to": "Etiologi/penyebab",
      "evidenced_by": "Tanda dan gejala yang ditemukan pada pasien",
      "priority": "Tinggi/Sedang/Rendah"
    }
  ],
  "interventions": [
    {
      "id": 1,
      "diagnosis_id": 1,
      "siki_code": "I.XXXXX",
      "intervention": "Tindakan keperawatan spesifik",
      "rationale": "Alasan/rasional ilmiah",
      "frequency": "Frekuensi pelaksanaan"
    }
  ],
  "outcomes": [
    {
      "id": 1,
      "diagnosis_id": 1,
      "slki_code": "L.XXXXX",
      "outcome": "Kriteria hasil yang diharapkan",
      "indicators": ["Indikator 1", "Indikator 2"],
      "timeframe": "Target waktu pencapaian"
    }
  ]
}`;

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${OPENAI_API_KEY}`,
    },
    body: JSON.stringify({
      model: OPENAI_MODEL,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
      temperature: 0.3,
      max_tokens: 4000,
    }),
  });

  if (!response.ok) {
    const errBody = await response.text();
    console.error('OpenAI API Error:', response.status, errBody);
    throw new Error(`OpenAI API error: ${response.status} - ${errBody}`);
  }

  const data = await response.json();
  const content = data.choices[0].message.content.trim();

  // Parse JSON dari response (bersihkan jika ada markdown wrapper)
  let jsonStr = content;
  if (jsonStr.startsWith('```')) {
    jsonStr = jsonStr.replace(/^```(?:json)?\n?/, '').replace(/\n?```$/, '');
  }

  try {
    const plan = JSON.parse(jsonStr);

    // Validasi struktur
    if (!plan.nursing_diagnoses || !plan.interventions || !plan.outcomes) {
      throw new Error('Struktur response tidak lengkap');
    }

    // Tambahkan RAG metadata ke response
    plan.rag_metadata = {
      retrieved_chunks: ragResult.chunks,
      total_chunks_searched: ragResult.chunks.length,
      model: OPENAI_MODEL,
      embedding_model: process.env.EMBEDDING_MODEL || 'text-embedding-3-small',
    };

    return plan;
  } catch (parseErr) {
    console.error('Failed to parse GPT response:', content);
    throw new Error('Gagal memproses response AI. Coba lagi.');
  }
}

module.exports = { generateWithGPT };
