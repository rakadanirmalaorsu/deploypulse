import axios from 'axios';

const api = axios.create({ baseURL: `${import.meta.env.VITE_API_URL || ''}/api` });

// Attach the JWT to every request if the user is logged in
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// If the token is expired/invalid, log the user out
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 && localStorage.getItem('token')) {
      localStorage.removeItem('token');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

/** Turns an axios error into a readable message for the UI. */
export function getErrorMessage(err) {
  const data = err.response?.data;
  if (data?.errors?.length) return data.errors.map((e) => e.message).join(', ');
  if (data?.message) return data.message;
  if (err.request && !err.response) return 'Cannot reach the server. Is the backend running?';
  return 'Something went wrong';
}

export const authApi = {
  register: (body) => api.post('/auth/register', body),
  login: (body) => api.post('/auth/login', body),
  me: () => api.get('/auth/me'),
};

export const servicesApi = {
  list: () => api.get('/services'),
  create: (body) => api.post('/services', body),
  update: (id, body) => api.put(`/services/${id}`, body),
  remove: (id, force = false) => api.delete(`/services/${id}`, { params: force ? { force: true } : {} }),
};

export const deploymentsApi = {
  list: (params) => api.get('/deployments', { params }),
  create: (body) => api.post('/deployments', body),
  update: (id, body) => api.put(`/deployments/${id}`, body),
  remove: (id) => api.delete(`/deployments/${id}`),
};

export const incidentsApi = {
  list: (params) => api.get('/incidents', { params }),
  get: (id) => api.get(`/incidents/${id}`),
  create: (body) => api.post('/incidents', body),
  update: (id, body) => api.put(`/incidents/${id}`, body),
  addUpdate: (id, body) => api.post(`/incidents/${id}/updates`, body),
  remove: (id) => api.delete(`/incidents/${id}`),
};

export const metricsApi = { get: (days = 30) => api.get('/metrics', { params: { days } }) };

// Must match server/src/models/constants.js
export const ENVIRONMENTS = ['development', 'staging', 'production'];
export const DEPLOY_STATUSES = ['in_progress', 'success', 'failed', 'rolled_back'];
export const SEVERITIES = ['SEV1', 'SEV2', 'SEV3', 'SEV4'];
export const INCIDENT_STATUSES = ['open', 'investigating', 'monitoring', 'resolved'];
