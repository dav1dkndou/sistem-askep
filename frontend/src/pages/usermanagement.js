import React, { useState, useEffect, useCallback } from 'react';
import '../assets/UserManagement.css';
import { getUserList, getUserStats, createUser, updateUser, resetUserPassword, deleteUser } from '../services/api';

const ROLES = ['Perawat', 'Admin', 'Kepala Ruangan'];
const STATUSES = ['Aktif', 'Nonaktif'];

const roleBadge = {
  Admin: 'um-badge--admin',
  Perawat: 'um-badge--perawat',
  'Kepala Ruangan': 'um-badge--kepala',
};

const UserManagement = ({ user }) => {
  const [users, setUsers] = useState([]);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterRole, setFilterRole] = useState('');
  const [filterStatus, setFilterStatus] = useState('');

  // Modals
  const [showForm, setShowForm] = useState(false);
  const [editItem, setEditItem] = useState(null);
  const [showResetPw, setShowResetPw] = useState(null);
  const [saving, setSaving] = useState(false);

  const emptyForm = { username: '', email: '', fullname: '', password: '', role: 'Perawat', status: 'Aktif' };
  const [form, setForm] = useState(emptyForm);
  const [resetPwValue, setResetPwValue] = useState('');

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [usersRes, statsRes] = await Promise.all([getUserList(), getUserStats()]);
      setUsers(usersRes.users || []);
      setStats(statsRes);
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
      username: item.username,
      email: item.email || '',
      fullname: item.fullname || '',
      password: '',
      role: item.role || 'Perawat',
      status: item.status || 'Aktif',
    });
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditItem(null);
    setForm(emptyForm);
  };

  const handleSave = async () => {
    if (!editItem && (!form.username.trim() || !form.password.trim())) {
      alert('Username dan password wajib diisi!');
      return;
    }
    if (!form.fullname.trim() || !form.email.trim()) {
      alert('Nama lengkap dan email wajib diisi!');
      return;
    }

    setSaving(true);
    try {
      if (editItem) {
        await updateUser(editItem.id, {
          fullname: form.fullname,
          email: form.email,
          role: form.role,
          status: form.status,
        });
        alert('User berhasil diperbarui!');
      } else {
        await createUser({
          username: form.username,
          email: form.email,
          fullname: form.fullname,
          password: form.password,
          role: form.role,
        });
        alert('User berhasil ditambahkan!');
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
    if (item.id === user?.id) {
      alert('Anda tidak dapat menghapus akun sendiri!');
      return;
    }
    if (!window.confirm(`Hapus user "${item.fullname || item.username}"?\nSemua sesi login user akan dihapus.`)) return;
    try {
      await deleteUser(item.id);
      fetchData();
    } catch (err) {
      alert(err.message || 'Gagal menghapus');
    }
  };

  const handleResetPassword = async () => {
    if (!resetPwValue || resetPwValue.length < 6) {
      alert('Password baru minimal 6 karakter!');
      return;
    }
    setSaving(true);
    try {
      await resetUserPassword(showResetPw.id, resetPwValue);
      alert(`Password ${showResetPw.username} berhasil direset! User harus login ulang.`);
      setShowResetPw(null);
      setResetPwValue('');
    } catch (err) {
      alert(err.message || 'Gagal reset password');
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (item) => {
    if (item.id === user?.id) {
      alert('Anda tidak dapat menonaktifkan akun sendiri!');
      return;
    }
    const newStatus = item.status === 'Aktif' ? 'Nonaktif' : 'Aktif';
    if (!window.confirm(`${newStatus === 'Nonaktif' ? 'Nonaktifkan' : 'Aktifkan'} user "${item.fullname || item.username}"?`)) return;
    try {
      await updateUser(item.id, { status: newStatus });
      fetchData();
    } catch (err) {
      alert(err.message || 'Gagal mengubah status');
    }
  };

  const filtered = users.filter(u => {
    const s = searchTerm.toLowerCase();
    const matchSearch = !searchTerm || (
      (u.username || '').toLowerCase().includes(s) ||
      (u.fullname || '').toLowerCase().includes(s) ||
      (u.email || '').toLowerCase().includes(s)
    );
    const matchRole = !filterRole || u.role === filterRole;
    const matchStatus = !filterStatus || u.status === filterStatus;
    return matchSearch && matchRole && matchStatus;
  });

  return (
    <div className="um-page">
      {/* Header */}
      <div className="um-header">
        <div>
          <h2 className="um-title">Manajemen User</h2>
          <p className="um-subtitle">Kelola akun pengguna sistem</p>
        </div>
        <button className="um-btn um-btn--primary" onClick={openCreate}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Tambah User
        </button>
      </div>

      {/* Stats */}
      {stats && (
        <div className="um-stats">
          <div className="um-stat">
            <span className="um-stat-value">{stats.total}</span>
            <span className="um-stat-label">Total User</span>
          </div>
          <div className="um-stat">
            <span className="um-stat-value um-stat--green">{stats.aktif}</span>
            <span className="um-stat-label">Aktif</span>
          </div>
          <div className="um-stat">
            <span className="um-stat-value um-stat--red">{stats.nonaktif}</span>
            <span className="um-stat-label">Nonaktif</span>
          </div>
          <div className="um-stat">
            <span className="um-stat-value um-stat--purple">{stats.admin_count}</span>
            <span className="um-stat-label">Admin</span>
          </div>
          <div className="um-stat">
            <span className="um-stat-value um-stat--blue">{stats.perawat_count}</span>
            <span className="um-stat-label">Perawat</span>
          </div>
          <div className="um-stat">
            <span className="um-stat-value um-stat--orange">{stats.kepala_count}</span>
            <span className="um-stat-label">Kepala Ruangan</span>
          </div>
        </div>
      )}

      {/* Filter bar */}
      <div className="um-filters">
        <div className="um-search">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input
            type="text"
            placeholder="Cari username, nama, atau email..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
          />
        </div>
        <select className="um-filter-select" value={filterRole} onChange={e => setFilterRole(e.target.value)}>
          <option value="">Semua Role</option>
          {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
        </select>
        <select className="um-filter-select" value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
          <option value="">Semua Status</option>
          {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>

      {/* Table */}
      {loading ? (
        <div className="um-loading">Memuat data user...</div>
      ) : filtered.length === 0 ? (
        <div className="um-empty">Tidak ada user ditemukan.</div>
      ) : (
        <div className="um-table-wrap">
          <table className="um-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Login</th>
                <th>Bergabung</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(u => (
                <tr key={u.id} className={u.status === 'Nonaktif' ? 'um-row--inactive' : ''}>
                  <td>
                    <div className="um-user-cell">
                      <div className="um-avatar" style={{ background: u.id === user?.id ? '#6366f1' : '#64748b' }}>
                        {(u.fullname || u.username || '?').charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div className="um-user-name">
                          {u.fullname || u.username}
                          {u.id === user?.id && <span className="um-badge um-badge--you">Anda</span>}
                        </div>
                        <div className="um-user-username">@{u.username}</div>
                      </div>
                    </div>
                  </td>
                  <td className="um-email">{u.email || '-'}</td>
                  <td><span className={`um-badge ${roleBadge[u.role] || ''}`}>{u.role}</span></td>
                  <td>
                    <span className={`um-badge ${u.status === 'Aktif' ? 'um-badge--aktif' : 'um-badge--nonaktif'}`}>
                      {u.status}
                    </span>
                  </td>
                  <td className="um-login-count">{u.total_login || 0}×</td>
                  <td className="um-date">{u.created_at ? new Date(u.created_at).toLocaleDateString('id-ID') : '-'}</td>
                  <td>
                    <div className="um-actions">
                      <button className="um-act-btn um-act--edit" title="Edit" onClick={() => openEdit(u)}>
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
                      </button>
                      <button className="um-act-btn um-act--key" title="Reset Password" onClick={() => { setShowResetPw(u); setResetPwValue(''); }}>
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 11-7.778 7.778 5.5 5.5 0 017.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/></svg>
                      </button>
                      <button
                        className={`um-act-btn ${u.status === 'Aktif' ? 'um-act--deactivate' : 'um-act--activate'}`}
                        title={u.status === 'Aktif' ? 'Nonaktifkan' : 'Aktifkan'}
                        onClick={() => toggleStatus(u)}
                        disabled={u.id === user?.id}
                      >
                        {u.status === 'Aktif' ? (
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg>
                        ) : (
                          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                        )}
                      </button>
                      <button
                        className="um-act-btn um-act--delete"
                        title="Hapus"
                        onClick={() => handleDelete(u)}
                        disabled={u.id === user?.id}
                      >
                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2"/></svg>
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal: Create/Edit User */}
      {showForm && (
        <div className="um-overlay" onClick={closeForm}>
          <div className="um-modal" onClick={e => e.stopPropagation()}>
            <div className="um-modal-header">
              <h3>{editItem ? 'Edit User' : 'Tambah User Baru'}</h3>
              <button className="um-modal-close" onClick={closeForm}>×</button>
            </div>
            <div className="um-modal-body">
              {!editItem && (
                <div className="um-form-group">
                  <label>Username <span className="um-req">*</span></label>
                  <input value={form.username} onChange={e => setForm({...form, username: e.target.value})} placeholder="username" />
                </div>
              )}
              {editItem && (
                <div className="um-form-group">
                  <label>Username</label>
                  <input value={form.username} disabled />
                </div>
              )}
              <div className="um-form-row">
                <div className="um-form-group">
                  <label>Nama Lengkap <span className="um-req">*</span></label>
                  <input value={form.fullname} onChange={e => setForm({...form, fullname: e.target.value})} placeholder="Nama Lengkap" />
                </div>
                <div className="um-form-group">
                  <label>Email <span className="um-req">*</span></label>
                  <input type="email" value={form.email} onChange={e => setForm({...form, email: e.target.value})} placeholder="email@contoh.com" />
                </div>
              </div>
              {!editItem && (
                <div className="um-form-group">
                  <label>Password <span className="um-req">*</span></label>
                  <input type="password" value={form.password} onChange={e => setForm({...form, password: e.target.value})} placeholder="Minimal 6 karakter" />
                </div>
              )}
              <div className="um-form-row">
                <div className="um-form-group">
                  <label>Role</label>
                  <select
                    value={form.role}
                    onChange={e => setForm({...form, role: e.target.value})}
                    disabled={editItem && editItem.id === user?.id}
                  >
                    {ROLES.map(r => <option key={r} value={r}>{r}</option>)}
                  </select>
                  {editItem && editItem.id === user?.id && (
                    <span className="um-hint">Tidak dapat mengubah role sendiri</span>
                  )}
                </div>
                {editItem && (
                  <div className="um-form-group">
                    <label>Status</label>
                    <select
                      value={form.status}
                      onChange={e => setForm({...form, status: e.target.value})}
                      disabled={editItem.id === user?.id}
                    >
                      {STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                    {editItem.id === user?.id && (
                      <span className="um-hint">Tidak dapat menonaktifkan diri sendiri</span>
                    )}
                  </div>
                )}
              </div>
            </div>
            <div className="um-modal-footer">
              <button className="um-btn um-btn--outline" onClick={closeForm}>Batal</button>
              <button className="um-btn um-btn--primary" onClick={handleSave} disabled={saving}>
                {saving ? 'Menyimpan...' : (editItem ? 'Simpan Perubahan' : 'Tambah User')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Reset Password */}
      {showResetPw && (
        <div className="um-overlay" onClick={() => setShowResetPw(null)}>
          <div className="um-modal um-modal--sm" onClick={e => e.stopPropagation()}>
            <div className="um-modal-header">
              <h3>Reset Password</h3>
              <button className="um-modal-close" onClick={() => setShowResetPw(null)}>×</button>
            </div>
            <div className="um-modal-body">
              <p className="um-reset-info">
                Reset password untuk <strong>{showResetPw.fullname || showResetPw.username}</strong> (@{showResetPw.username}).
                User akan dipaksa login ulang.
              </p>
              <div className="um-form-group">
                <label>Password Baru <span className="um-req">*</span></label>
                <input
                  type="password"
                  value={resetPwValue}
                  onChange={e => setResetPwValue(e.target.value)}
                  placeholder="Minimal 6 karakter"
                />
              </div>
            </div>
            <div className="um-modal-footer">
              <button className="um-btn um-btn--outline" onClick={() => setShowResetPw(null)}>Batal</button>
              <button className="um-btn um-btn--warning" onClick={handleResetPassword} disabled={saving}>
                {saving ? 'Mereset...' : 'Reset Password'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserManagement;
