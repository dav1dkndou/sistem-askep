const express = require('express');
const router = express.Router();
const auth = require('../../middleware/auth');
const { searchRelevantChunks } = require('../../services/vector-store');

const OPENAI_API_KEY = process.env.OPENAI_API_KEY;
const OPENAI_MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';

// Threshold tinggi — hanya jawab kalau benar-benar relevan dengan knowledge base
const RELEVANCE_THRESHOLD = 0.35;

/**
 * POST /api/chatbot/message
 * Chatbot MURNI RAG — jawaban HANYA dari knowledge base SDKI/SLKI/SIKI.
 * Jika pertanyaan tidak ditemukan di knowledge base → tolak dengan sopan.
 * LLM hanya dipakai untuk memformat/merangkum teks dari knowledge, BUKAN mengarang.
 */
router.post('/message', auth, async (req, res) => {
  try {
    const { message, history = [] } = req.body;
    if (!message || !message.trim()) {
      return res.status(400).json({ error: 'Pesan tidak boleh kosong' });
    }

    // === STEP 1: RAG Retrieval ===
    const ragResults = await searchRelevantChunks(message, 3, RELEVANCE_THRESHOLD);

    const sources = [];
    ragResults.forEach(r => {
      sources.push({
        id: r.chunk.id,
        diagnosis_code: r.chunk.diagnosis_code,
        diagnosis_name: r.chunk.diagnosis_name,
        score: parseFloat(r.score.toFixed(4)),
      });
    });

    // === SSE Headers ===
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');

    // === STEP 2: Jika TIDAK ada hasil RAG yang relevan → tolak ===
    if (ragResults.length === 0) {
      res.write(`data: ${JSON.stringify({ type: 'sources', sources: [] })}\n\n`);
      const noDataMsg = 'Maaf, saya tidak menemukan informasi yang relevan di knowledge base SDKI/SLKI/SIKI untuk pertanyaan tersebut. Saya hanya dapat menjawab pertanyaan yang berkaitan dengan standar keperawatan yang tersedia dalam database referensi saya.\n\nTopik yang bisa saya bantu:\n• Diagnosis keperawatan (SDKI)\n• Luaran keperawatan (SLKI)\n• Intervensi keperawatan (SIKI)\n• Format penyusunan Askep';
      res.write(`data: ${JSON.stringify({ type: 'chunk', content: noDataMsg })}\n\n`);
      res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
      res.end();
      return;
    }

    // === STEP 3: Ada hasil RAG — gunakan LLM HANYA untuk memformat ===
    const ragContext = ragResults.map(r => r.chunk.text).join('\n\n---\n\n');

    res.write(`data: ${JSON.stringify({ type: 'sources', sources })}\n\n`);

    const systemMessage = `Anda adalah NurseCare AI, asisten yang menjawab pertanyaan perawat HANYA berdasarkan REFERENSI yang diberikan.

ATURAN MUTLAK:
1. Jawab HANYA dari REFERENSI di bawah. JANGAN menambahkan informasi dari luar referensi.
2. Jika referensi tidak mengandung jawaban yang diminta, katakan: "Informasi tersebut tidak tersedia dalam referensi saya."
3. Sebutkan kode standar (D.XXXX, L.XXXXX, I.XXXXX) dari referensi.
4. Jawab dalam Bahasa Indonesia, ringkas dan terstruktur.
5. Gunakan bullet point atau numbering agar mudah dibaca.
6. DILARANG mengarang, berasumsi, atau menambahkan data di luar referensi yang diberikan.

REFERENSI (sumber data SATU-SATUNYA untuk jawaban Anda):
${ragContext}`;

    const messages = [
      { role: 'system', content: systemMessage },
    ];

    // History singkat untuk konteks percakapan
    const recentHistory = history.slice(-6);
    for (const h of recentHistory) {
      messages.push({ role: h.role, content: h.content });
    }

    messages.push({ role: 'user', content: message });

    // === STEP 4: Stream response — LLM hanya merangkum/memformat ===
    const openaiRes = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${OPENAI_API_KEY}`,
      },
      body: JSON.stringify({
        model: OPENAI_MODEL,
        messages,
        temperature: 0.1,  // Sangat rendah — minimize kreativitas, maximize faithfulness
        max_tokens: 1500,
        stream: true,
      }),
    });

    if (!openaiRes.ok) {
      const errBody = await openaiRes.text();
      console.error('OpenAI Chatbot Error:', openaiRes.status, errBody);
      res.write(`data: ${JSON.stringify({ type: 'error', error: 'Gagal mendapatkan respons dari AI' })}\n\n`);
      res.end();
      return;
    }

    const reader = openaiRes.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop();

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed || !trimmed.startsWith('data: ')) continue;
        const data = trimmed.slice(6);
        if (data === '[DONE]') {
          res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
          continue;
        }

        try {
          const parsed = JSON.parse(data);
          const delta = parsed.choices?.[0]?.delta?.content;
          if (delta) {
            res.write(`data: ${JSON.stringify({ type: 'chunk', content: delta })}\n\n`);
          }
        } catch (e) {
          // skip
        }
      }
    }

    // Process remaining buffer after stream ends
    if (buffer.trim()) {
      const trimmed = buffer.trim();
      if (trimmed.startsWith('data: ')) {
        const data = trimmed.slice(6);
        if (data === '[DONE]') {
          res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);
        } else {
          try {
            const parsed = JSON.parse(data);
            const delta = parsed.choices?.[0]?.delta?.content;
            if (delta) {
              res.write(`data: ${JSON.stringify({ type: 'chunk', content: delta })}\n\n`);
            }
          } catch (e) { /* skip */ }
        }
      }
    }

    res.end();
  } catch (err) {
    console.error('Chatbot Error:', err.message);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Server error: ' + err.message });
    } else {
      res.write(`data: ${JSON.stringify({ type: 'error', error: err.message })}\n\n`);
      res.end();
    }
  }
});

module.exports = router;
