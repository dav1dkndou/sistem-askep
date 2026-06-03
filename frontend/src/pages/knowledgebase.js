import React, { useState, useEffect, useCallback } from 'react';
import '../assets/Knowledge.css';
import { getKnowledgeList, createKnowledge, updateKnowledge, deleteKnowledge } from '../services/api';

const KnowledgeBase = ({ user }) => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [saving, setSaving] = useState(false);
  const [expandedId, setExpandedId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');

  const isAdmin = user?.role === 'Admin';

  const emptyForm = {
    id: '',
    category: 'Fisiologis',
    subcategory: '',
    diagnosis_code: '',
    diagnosis_name: '',
    related_slki: '',
    related_siki: '',
    keywords: '',
    content: '',
  };
  const [form, setForm] = useState(emptyForm);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getKnowledgeList();
      setItems(res.knowledge || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const openCreate = () => {
    setEditItem(null);
    setForm(emptyForm);
    setShowForm(true);
  };

  const openEdit = (item) => {
    setEditItem(item);
    setForm({
      id: item.id,
      category: item.category || '',
      subcategory: item.subcategory || '',
      diagnosis_code: item.diagnosis_code || '',
      diagnosis_name: item.diagnosis_name || '',
      related_slki: (item.related_slki || []).join(', '),
      related_siki: (item.related_siki || []).join(', '),
      keywords: (item.keywords || []).join(', '),
      content: item.content || '',
    });
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditItem(null);
    setForm(emptyForm);
  };

  const handleSave = async () => {
    if (!form.id.trim() || !form.content.trim()) {
      alert('ID dan Konten wajib diisi!');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        ...form,
        related_slki: form.related_slki ? form.related_slki.split(',').map(s => s.trim()).filter(Boolean) : [],
        related_siki: form.related_siki ? form.related_siki.split(',').map(s => s.trim()).filter(Boolean) : [],
        keywords: form.keywords ? form.keywords.split(',').map(s => s.trim()).filter(Boolean) : [],
      };

      if (editItem) {
        await updateKnowledge(editItem.id, payload);
        alert('Knowledge berhasil diupdate & di-re-embed!');
      } else {
        await createKnowledge(payload);
        alert('Knowledge berhasil ditambahkan & di-embed!');
      }
      closeForm();
      fetchData();
    } catch (err) {
      alert(err.message || 'Gagal menyimpan');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (item) => {
    if (!window.confirm(`Hapus knowledge "${item.diagnosis_name || item.id}"?\nData akan di-nonaktifkan dari vector store.`)) return;
    try {
      await deleteKnowledge(item.id);
      fetchData();
    } catch (err) {
      alert(err.message || 'Gagal menghapus');
    }
  };

  const filtered = items.filter(item => {
    if (!searchTerm) return true;
    const s = searchTerm.toLowerCase();
    return (
      (item.id || '').toLowerCase().includes(s) ||
      (item.diagnosis_code || '').toLowerCase().includes(s) ||
      (item.diagnosis_name || '').toLowerCase().includes(s) ||
      (item.category || '').toLowerCase().includes(s) ||
      (item.keywords || []).some(k => k.toLowerCase().includes(s))
    );
  });

  const activeCount = items.filter(i => i.is_active).length;
  const embeddedCount = items.filter(i => i.has_embedding).length;

  return (
    <div className="kb-page">
      {/* Header */}
      <div className="kb-header">
        <div>
          <h2 className="kb-title">Knowledge Base</h2>
          <p className="kb-subtitle">Kelola referensi SDKI/SLKI/SIKI untuk RAG AI</p>
        </div>
        {isAdmin && (
          <button className="kb-btn kb-btn--primary" onClick={openCreate}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            Tambah Knowledge
          </button>
        )}
      </div>

      {/* Stats */}
      <div className="kb-stats">
        <div className="kb-stat">
          <span className="kb-stat-value">{items.length}</span>
          <span className="kb-stat-label">Total</span>
        </div>
        <div className="kb-stat">
          <span className="kb-stat-value kb-stat--green">{activeCount}</span>
          <span className="kb-stat-label">Aktif</span>
        </div>
        <div className="kb-stat">
          <span className="kb-stat-value kb-stat--blue">{embeddedCount}</span>
          <span className="kb-stat-label">Embedded</span>
        </div>
      </div>

      {/* Search */}
      <div className="kb-search">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
        <input
          type="text"
          placeholder="Cari berdasarkan kode, nama diagnosis, atau keyword..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      {/* List */}
      {loading ? (
        <div className="kb-loading">Memuat knowledge base...</div>
      ) : filtered.length === 0 ? (
        <div className="kb-empty">
          {searchTerm ? 'Tidak ada hasil untuk pencarian tersebut.' : 'Knowledge base kosong. Tambahkan referensi baru.'}
        </div>
      ) : (
        <div className="kb-list">
          {filtered.map(item => (
            <div key={item.id} className={`kb-card ${!item.is_active ? 'kb-card--inactive' : ''}`}>
              <div className="kb-card-header" onClick={() => setExpandedId(expandedId === item.id ? null : item.id)}>
                <div className="kb-card-info">
                  <div className="kb-card-top">
                    {item.diagnosis_code && <span className="kb-badge kb-badge--code">{item.diagnosis_code}</span>}
                    <span className="kb-badge kb-badge--cat">{item.category}</span>
                    {item.subcategory && <span className="kb-badge kb-badge--sub">{item.subcategory}</span>}
                    {!item.is_active && <span className="kb-badge kb-badge--inactive">Nonaktif</span>}
                    {item.has_embedding ? (
                      <span className="kb-badge kb-badge--embedded">✓ Embedded</span>
                    ) : (
                      <span className="kb-badge kb-badge--no-embed">✗ No Vector</span>
                    )}
                  </div>
                  <h3 className="kb-card-title">{item.diagnosis_name || item.id}</h3>
                  <div className="kb-card-keywords">
                    {(item.keywords || []).slice(0, 6).map((k, i) => (
                      <span key={i} className="kb-keyword">{k}</span>
                    ))}
                    {(item.keywords || []).length > 6 && <span className="kb-keyword">+{item.keywords.length - 6}</span>}
                  </div>
                </div>
                <svg className={`kb-chevron ${expandedId === item.id ? 'kb-chevron--open' : ''}`} width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="6 9 12 15 18 9"/></svg>
              </div>

              {expandedId === item.id && (
                <div className="kb-card-body">
                  <div className="kb-card-meta">
                    {item.related_slki?.length > 0 && <span><strong>SLKI:</strong> {item.related_slki.join(', ')}</span>}
                    {item.related_siki?.length > 0 && <span><strong>SIKI:</strong> {item.related_siki.join(', ')}</span>}
                    <span><strong>Dibuat:</strong> {item.created_by} — {new Date(item.created_at).toLocaleDateString('id-ID')}</span>
                  </div>
                  <pre className="kb-content">{item.content}</pre>
                  {isAdmin && (
                    <div className="kb-card-actions">
                      <button className="kb-btn kb-btn--sm kb-btn--edit" onClick={() => openEdit(item)}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                        Edit & Re-embed
                      </button>
                      <button className="kb-btn kb-btn--sm kb-btn--delete" onClick={() => handleDelete(item)}>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg>
                        Hapus
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Modal Form */}
      {showForm && (
        <div className="kb-overlay" onClick={closeForm}>
          <div className="kb-modal" onClick={e => e.stopPropagation()}>
            <div className="kb-modal-header">
              <h3>{editItem ? 'Edit Knowledge' : 'Tambah Knowledge Baru'}</h3>
              <button className="kb-modal-close" onClick={closeForm}>×</button>
            </div>
            <div className="kb-modal-body">
              <div className="kb-form-row">
                <div className="kb-form-group">
                  <label>ID <span className="kb-req">*</span></label>
                  <input value={form.id} onChange={e => setForm({...form, id: e.target.value})} disabled={!!editItem} placeholder="mis. pathway-D0010" />
                </div>
                <div className="kb-form-group">
                  <label>Kode Diagnosis</label>
                  <input value={form.diagnosis_code} onChange={e => setForm({...form, diagnosis_code: e.target.value})} placeholder="mis. D.0010" />
                </div>
              </div>
              <div className="kb-form-group">
                <label>Nama Diagnosis</label>
                <input value={form.diagnosis_name} onChange={e => setForm({...form, diagnosis_name: e.target.value})} placeholder="mis. Hipertermi" />
              </div>
              <div className="kb-form-row">
                <div className="kb-form-group">
                  <label>Kategori</label>
                  <select value={form.category} onChange={e => setForm({...form, category: e.target.value})}>
                    <option>Fisiologis</option>
                    <option>Psikologis</option>
                    <option>Perilaku</option>
                    <option>Relasional</option>
                    <option>Lingkungan</option>
                    <option>Panduan</option>
                    <option>Umum</option>
                  </select>
                </div>
                <div className="kb-form-group">
                  <label>Subkategori</label>
                  <input value={form.subcategory} onChange={e => setForm({...form, subcategory: e.target.value})} placeholder="mis. Respirasi, Sirkulasi" />
                </div>
              </div>
              <div className="kb-form-row">
                <div className="kb-form-group">
                  <label>SLKI Terkait <span className="kb-hint">(pisah koma)</span></label>
                  <input value={form.related_slki} onChange={e => setForm({...form, related_slki: e.target.value})} placeholder="mis. L.01001, L.01003" />
                </div>
                <div className="kb-form-group">
                  <label>SIKI Terkait <span className="kb-hint">(pisah koma)</span></label>
                  <input value={form.related_siki} onChange={e => setForm({...form, related_siki: e.target.value})} placeholder="mis. I.01011, I.01014" />
                </div>
              </div>
              <div className="kb-form-group">
                <label>Keywords <span className="kb-hint">(pisah koma, untuk pencarian RAG)</span></label>
                <input value={form.keywords} onChange={e => setForm({...form, keywords: e.target.value})} placeholder="mis. demam, suhu tinggi, hipertermi, panas" />
              </div>
              <div className="kb-form-group">
                <label>Konten Referensi <span className="kb-req">*</span></label>
                <textarea
                  value={form.content}
                  onChange={e => setForm({...form, content: e.target.value})}
                  rows={12}
                  placeholder={"Tulis konten lengkap pathway SDKI/SLKI/SIKI di sini...\n\nContoh:\n[SDKI D.XXXX] Nama Diagnosis\nDefinisi: ...\nPenyebab: ...\nTanda & Gejala: ...\n\n[SLKI L.XXXXX] Nama Luaran\nKriteria Hasil: ...\n\n[SIKI I.XXXXX] Nama Intervensi\nTindakan: ..."}
                />
              </div>
              <div className="kb-form-note">
                💡 Setelah disimpan, konten akan otomatis di-embed menjadi vector untuk pencarian RAG.
                {editItem && ' Data yang diubah akan langsung di-re-embed.'}
              </div>
            </div>
            <div className="kb-modal-footer">
              <button className="kb-btn kb-btn--outline" onClick={closeForm}>Batal</button>
              <button className="kb-btn kb-btn--primary" onClick={handleSave} disabled={saving}>
                {saving ? (editItem ? 'Menyimpan & Re-embedding...' : 'Menyimpan & Embedding...') : (editItem ? 'Simpan & Re-embed' : 'Simpan & Embed')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default KnowledgeBase;
