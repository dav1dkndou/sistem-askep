const express = require('express');
const router = express.Router();
const { db, generateId } = require('../../helpers');
const auth = require('../../middleware/auth');
const { generateWithGPT } = require('../../services/openai');

/* POST /api/askep/generate - Generate Askep dengan OpenAI GPT */
router.post('/generate', auth, async (req, res) => {
  try {
    const { patient_id, assessment } = req.body;
    if (!patient_id || !assessment || !assessment.subjective || !assessment.objective) {
      return res.status(400).json({ error: 'Data pasien dan assessment (subjective + objective) wajib diisi!' });
    }
    const [patients] = await db.query('SELECT * FROM patients WHERE id = ?', [patient_id]);
    if (patients.length === 0) return res.status(404).json({ error: 'Pasien tidak ditemukan' });

    const plan = await generateWithGPT(patients[0], assessment);

    // Ekstrak RAG metadata (jika ada) untuk response
    const ragMetadata = plan.rag_metadata || null;
    // Hapus rag_metadata dari plan sebelum kirim (opsional, bisa juga disertakan)
    // delete plan.rag_metadata;

    res.json({
      plan,
      confidence: 92,
      rag: ragMetadata ? {
        retrieved_pathways: ragMetadata.retrieved_chunks,
        method: 'RAG (Retrieval-Augmented Generation)',
        embedding_model: ragMetadata.embedding_model,
      } : null,
    });
  } catch (err) {
    console.error('Generate Askep Error:', err.message);
    res.status(500).json({ error: 'Gagal generate askep: ' + err.message });
  }
});

/* POST /api/askep/save */
router.post('/save', auth, async (req, res) => {
  try {
    const { patient_id, assessment, plan } = req.body;
    if (!patient_id || !plan) {
      return res.status(400).json({ error: 'Data pasien dan rencana wajib diisi!' });
    }
    const [patients] = await db.query('SELECT * FROM patients WHERE id = ?', [patient_id]);
    if (patients.length === 0) return res.status(404).json({ error: 'Pasien tidak ditemukan' });

    const patient = patients[0];
    const id = generateId('ASK');
    await db.query(
      'INSERT INTO askep_plans (id, patient_id, assessment_subjective, assessment_objective, plan_data, created_by) VALUES (?, ?, ?, ?, ?, ?)',
      [id, patient_id, assessment?.subjective || '', assessment?.objective || '', JSON.stringify(plan), req.user.username]
    );

    // Add pending interventions from plan
    if (plan.interventions) {
      for (const intv of plan.interventions) {
        const intId = generateId('INT');
        await db.query(
          'INSERT INTO interventions (id, patient_id, plan_id, intervention, frequency, scheduled_time, priority, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
          [intId, patient_id, id, intv.intervention, intv.frequency, new Date(Date.now() + 3600000), 'Sedang', 'pending']
        );
      }
    }

    await db.query(
      'INSERT INTO activity_log (title, description, color) VALUES (?, ?, ?)',
      ['Askep AI Plan Dibuat', `Rencana asuhan untuk ${patient.name} selesai dianalisis.`, '#3b82f6']
    );

    const savedPlan = {
      id, patient_id, patient_name: patient.name,
      assessment: assessment || {}, plan,
      created_by: req.user.username, created_at: new Date().toISOString(),
    };
    res.status(201).json({ message: 'Rencana asuhan berhasil disimpan!', plan: savedPlan });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

/* GET /api/askep */
router.get('/', auth, async (req, res) => {
  try {
    const [rows] = await db.query(
      'SELECT a.*, p.name as patient_name FROM askep_plans a JOIN patients p ON a.patient_id = p.id ORDER BY a.created_at DESC'
    );
    const plans = rows.map(r => ({
      id: r.id, patient_id: r.patient_id, patient_name: r.patient_name,
      assessment: { subjective: r.assessment_subjective, objective: r.assessment_objective },
      plan: typeof r.plan_data === 'string' ? JSON.parse(r.plan_data) : r.plan_data,
      created_by: r.created_by, created_at: r.created_at,
    }));
    res.json(plans);
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

/* PUT /api/askep/intervention/:id - Edit intervention in saved plan */
router.put('/intervention/:id', auth, async (req, res) => {
  try {
    const { id } = req.params;
    const { intervention, rationale, frequency } = req.body;

    // Also update the interventions table if it exists there
    const [interventionRows] = await db.query('SELECT * FROM interventions WHERE id = ?', [id]);
    if (interventionRows.length > 0) {
      const updates = [];
      const values = [];
      if (intervention) { updates.push('intervention = ?'); values.push(intervention); }
      if (frequency) { updates.push('frequency = ?'); values.push(frequency); }
      if (updates.length > 0) {
        values.push(id);
        await db.query(`UPDATE interventions SET ${updates.join(', ')} WHERE id = ?`, values);
      }
    }

    // Search in askep_plans JSON
    const [plans] = await db.query('SELECT * FROM askep_plans');
    for (const plan of plans) {
      const planData = typeof plan.plan_data === 'string' ? JSON.parse(plan.plan_data) : plan.plan_data;
      if (planData && planData.interventions) {
        const intv = planData.interventions.find(i => String(i.id) === String(id));
        if (intv) {
          if (intervention) intv.intervention = intervention;
          if (rationale) intv.rationale = rationale;
          if (frequency) intv.frequency = frequency;
          await db.query('UPDATE askep_plans SET plan_data = ? WHERE id = ?', [JSON.stringify(planData), plan.id]);
          await db.query(
            'INSERT INTO activity_log (title, description, color) VALUES (?, ?, ?)',
            ['Intervensi Diperbarui', `Intervensi pada rencana asuhan telah diperbarui.`, '#8b5cf6']
          );
          return res.json({ message: 'Intervensi berhasil diperbarui', intervention: intv });
        }
      }
    }
    return res.status(404).json({ error: 'Intervensi tidak ditemukan' });
  } catch (err) {
    res.status(500).json({ error: 'Server error: ' + err.message });
  }
});

module.exports = router;
