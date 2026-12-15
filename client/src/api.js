import axios from 'axios';

const BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000';

// wake a sleeping backend while the user is still typing their login
fetch(BASE + '/health').catch(() => {});

const api = axios.create({ baseURL: BASE + '/api' });

api.interceptors.request.use((c) => {
  const t = localStorage.getItem('token');
  if (t) c.headers.Authorization = 'Bearer ' + t;
  return c;
});

// GET with offline fallback (USP 2)
export async function cachedGet(url) {
  try {
    const { data } = await api.get(url);
    localStorage.setItem('cache:' + url, JSON.stringify(data));
    return { data, offline: false };
  } catch (e) {
    if (!e.response) {
      const c = localStorage.getItem('cache:' + url);
      if (c) return { data: JSON.parse(c), offline: true };
    }
    throw e;
  }
}

export default api;