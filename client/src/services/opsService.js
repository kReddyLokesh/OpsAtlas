import { api } from './api';

export const authApi = {
  register: (payload) => api.post('/auth/register', payload).then((r) => r.data),
  login: (payload) => api.post('/auth/login', payload).then((r) => r.data),
  me: () => api.get('/auth/me').then((r) => r.data),
  listUsers: () => api.get('/auth/users').then((r) => r.data)
};

export const dashboardApi = {
  getSummary: () => api.get('/dashboard/summary').then((r) => r.data)
};

export const servicesApi = {
  list: (params) => api.get('/services', { params }).then((r) => r.data),
  get: (id) => api.get(`/services/${id}`).then((r) => r.data),
  create: (payload) => api.post('/services', payload).then((r) => r.data),
  update: (id, payload) => api.patch(`/services/${id}`, payload).then((r) => r.data),
  archive: (id) => api.delete(`/services/${id}`).then((r) => r.data),
  getDependencies: (id) => api.get(`/services/${id}/dependencies`).then((r) => r.data),
  addDependency: (id, payload) => api.post(`/services/${id}/dependencies`, payload).then((r) => r.data)
};

export const dependenciesApi = {
  listAll: () => api.get('/dependencies').then((r) => r.data),
  remove: (id) => api.delete(`/dependencies/${id}`).then((r) => r.data)
};

export const runbooksApi = {
  list: (params) => api.get('/runbooks', { params }).then((r) => r.data),
  get: (id) => api.get(`/runbooks/${id}`).then((r) => r.data),
  create: (payload) => api.post('/runbooks', payload).then((r) => r.data),
  update: (id, payload) => api.patch(`/runbooks/${id}`, payload).then((r) => r.data),
  archive: (id) => api.delete(`/runbooks/${id}`).then((r) => r.data)
};

export const changesApi = {
  list: (params) => api.get('/changes', { params }).then((r) => r.data),
  create: (payload) => api.post('/changes', payload).then((r) => r.data),
  getImpact: (id) => api.get(`/changes/${id}/impact`).then((r) => r.data)
};
