import axios from 'axios';

const api = axios.create({
  baseURL: (import.meta.env.VITE_API_URL || 'http://localhost:5000') + '/api',
});

api.interceptors.request.use((c) => {
  const t = localStorage.getItem('token');
  if (t) c.headers.Authorization = 'Bearer ' + t;
  return c;
});

// expired or invalid session: log out cleanly
api.interceptors.response.use(
  (r) => r,
  (e) => {
    if (e.response?.status === 401 && localStorage.getItem('token')) {
      localStorage.clear();
      window.location.href = '/login';
    }
    return Promise.reject(e);
  }
);

// GET with offline fallback (USP 2)
export async function cachedGet(url) {
  try {
    const { data } = await api.get(url, { timeout: 8000 });
    localStorage.setItem('cache:' + url, JSON.stringify({ data, at: Date.now() }));
    return { data, offline: false };
  } catch (e) {
    if (!e.response) {
      const raw = localStorage.getItem('cache:' + url);
      if (raw) {
        const c = JSON.parse(raw);
        const wrapped = c && typeof c === 'object' && 'at' in c && 'data' in c;
        return { data: wrapped ? c.data : c, offline: true, cachedAt: wrapped ? c.at : null };
      }
    }
    throw e;
  }
}

export default api;