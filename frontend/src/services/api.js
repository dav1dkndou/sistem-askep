// Production: gunakan path relatif (/api) agar Nginx proxy ke backend
// Development: langsung ke IP:port backend
const API_BASE = process.env.NODE_ENV === 'production'
  ? '/api'
  : 'http://103.162.115.123:5000/api';

function getStorage() {
  // If 'askep_remember' flag is set, use localStorage; otherwise sessionStorage
  return localStorage.getItem('askep_remember') === 'true' ? localStorage : sessionStorage;
}

function getToken() {
  return localStorage.getItem('askep_token') || sessionStorage.getItem('askep_token');
}

function setToken(token) {
  getStorage().setItem('askep_token', token);
}

function removeToken() {
  localStorage.removeItem('askep_token');
  sessionStorage.removeItem('askep_token');
}

function getStoredUser() {
  const u = localStorage.getItem('askep_user') || sessionStorage.getItem('askep_user');
  return u ? JSON.parse(u) : null;
}

function setStoredUser(user) {
  getStorage().setItem('askep_user', JSON.stringify(user));
}

function removeStoredUser() {
  localStorage.removeItem('askep_user');
  sessionStorage.removeItem('askep_user');
}

export function setRememberMe(remember) {
  if (remember) {
    localStorage.setItem('askep_remember', 'true');
  } else {
    localStorage.removeItem('askep_remember');
  }
}

async function request(path, options = {}) {
  const token = getToken();
  const headers = { 'Content-Type': 'application/json', ...options.headers };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (res.status === 401) {
    removeToken();
    removeStoredUser();
    window.location.href = '/';
    throw new Error('Sesi telah berakhir, silakan login kembali');
  }
  // Handle CSV/blob responses
  const contentType = res.headers.get('content-type');
  if (contentType && contentType.includes('text/csv')) {
    if (!res.ok) throw new Error('Export gagal');
    return res.blob();
  }
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Terjadi kesalahan');
  return data;
}

/* ============ AUTH ============ */
export async function login(username, password) {
  const data = await request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
  setToken(data.token);
  setStoredUser(data.user);
  return data.user;
}

export async function register(username, email, fullname, password) {
  const data = await request('/auth/register', {
    method: 'POST',
    body: JSON.stringify({ username, email, fullname, password }),
  });
  setToken(data.token);
  setStoredUser(data.user);
  return data.user;
}

export async function getProfile() {
  return request('/auth/profile');
}

export async function updateProfile(fullname, email) {
  const data = await request('/auth/profile', {
    method: 'PUT',
    body: JSON.stringify({ fullname, email }),
  });
  const user = getStoredUser();
  if (user) {
    if (fullname) user.fullname = fullname;
    if (email) user.email = email;
    setStoredUser(user);
  }
  return data;
}

export async function changePassword(oldPassword, newPassword) {
  return request('/auth/password', {
    method: 'PUT',
    body: JSON.stringify({ oldPassword, newPassword }),
  });
}

export async function logout() {
  try { await request('/auth/logout', { method: 'POST' }); } catch (e) { /* ignore */ }
  removeToken();
  removeStoredUser();
  localStorage.removeItem('askep_remember');
}

/* ============ PATIENTS ============ */
export async function getPatients() {
  return request('/patients');
}

export async function getPatient(id) {
  return request(`/patients/${id}`);
}

export async function createPatient(data) {
  return request('/patients', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updatePatient(id, data) {
  return request(`/patients/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function deletePatient(id) {
  return request(`/patients/${id}`, { method: 'DELETE' });
}

/* ============ ASKEP AI PLAN ============ */
export async function generateAskepPlan(patient_id, assessment) {
  return request('/askep/generate', {
    method: 'POST',
    body: JSON.stringify({ patient_id, assessment }),
  });
}

export async function saveAskepPlan(patient_id, assessment, plan) {
  return request('/askep/save', {
    method: 'POST',
    body: JSON.stringify({ patient_id, assessment, plan }),
  });
}

export async function getAskepPlans() {
  return request('/askep');
}

export async function editIntervention(id, data) {
  return request(`/askep/intervention/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

/* ============ IMPLEMENTATIONS ============ */
export async function getPendingInterventions() {
  return request('/implementations/pending');
}

export async function getCompletedImplementations() {
  return request('/implementations/completed');
}

export async function getImplementationDetail(id) {
  return request(`/implementations/${id}`);
}

export async function saveImplementation(data) {
  return request('/implementations', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function editImplementation(id, data) {
  return request(`/implementations/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

/* ============ EVALUATIONS ============ */
export async function getEvaluations() {
  return request('/evaluations');
}

export async function createEvaluation(data) {
  return request('/evaluations', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateEvaluation(id, data) {
  return request(`/evaluations/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function exportEvaluations() {
  return request('/evaluations/export');
}

/* ============ REPORTS ============ */
export async function getReports() {
  return request('/reports');
}

export async function getReportDetail(id) {
  return request(`/reports/${id}`);
}

export async function createReport(data) {
  return request('/reports', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function exportReports() {
  return request('/reports/export/csv');
}

/* ============ DASHBOARD ============ */
export async function getDashboardStats() {
  return request('/dashboard/stats');
}

export async function getDashboardActivities() {
  return request('/dashboard/activities');
}

/* ============ CHATBOT ============ */
export async function sendChatMessage(message, history, onChunk, onSources, onDone, onError) {
  const token = getToken();
  const res = await fetch(`${API_BASE}/chatbot/message`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': token ? `Bearer ${token}` : '',
    },
    body: JSON.stringify({ message, history }),
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Gagal mengirim pesan');
  }

  const reader = res.body.getReader();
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
      try {
        const data = JSON.parse(trimmed.slice(6));
        if (data.type === 'chunk' && onChunk) onChunk(data.content);
        else if (data.type === 'sources' && onSources) onSources(data.sources);
        else if (data.type === 'done' && onDone) onDone();
        else if (data.type === 'error' && onError) onError(data.error);
      } catch (e) { /* skip */ }
    }
  }

  // Process any remaining data in the buffer after stream ends
  if (buffer && buffer.trim()) {
    const trimmed = buffer.trim();
    if (trimmed.startsWith('data: ')) {
      try {
        const data = JSON.parse(trimmed.slice(6));
        if (data.type === 'chunk' && onChunk) onChunk(data.content);
        else if (data.type === 'sources' && onSources) onSources(data.sources);
        else if (data.type === 'done' && onDone) onDone();
        else if (data.type === 'error' && onError) onError(data.error);
      } catch (e) { /* skip */ }
    }
  }
}

/* ============ KNOWLEDGE BASE (Admin) ============ */
export async function getKnowledgeList() {
  return request('/knowledge');
}

export async function getKnowledgeDetail(id) {
  return request(`/knowledge/${id}`);
}

export async function createKnowledge(data) {
  return request('/knowledge', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateKnowledge(id, data) {
  return request(`/knowledge/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function deleteKnowledge(id) {
  return request(`/knowledge/${id}`, { method: 'DELETE' });
}

/* ============ USER MANAGEMENT (Admin) ============ */
export async function getUserList() {
  return request('/users');
}

export async function getUserStats() {
  return request('/users/stats');
}

export async function createUser(data) {
  return request('/users', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

export async function updateUser(id, data) {
  return request(`/users/${id}`, {
    method: 'PUT',
    body: JSON.stringify(data),
  });
}

export async function resetUserPassword(id, newPassword) {
  return request(`/users/${id}/reset-password`, {
    method: 'PUT',
    body: JSON.stringify({ newPassword }),
  });
}

export async function deleteUser(id) {
  return request(`/users/${id}`, { method: 'DELETE' });
}

/* ============ UTILS ============ */
export function downloadBlob(blob, filename) {
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.URL.revokeObjectURL(url);
}

export { getToken, getStoredUser, removeToken, removeStoredUser };
