import axios from 'axios';
import { useAuthStore } from '../store/auth';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/itmanager/api';

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Add auth token to requests
api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Handle 401 errors
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      useAuthStore.getState().logout();
      window.location.href = '/itmanager/login';
    }
    return Promise.reject(error);
  }
);

// Auth API
export const authApi = {
  login: (email: string, password: string) =>
    api.post('/auth/login', { email, password }),
  refresh: (refreshToken: string) =>
    api.post('/auth/refresh', { refreshToken }),
  me: () => api.get('/auth/me'),
};

// Dashboard API
export const dashboardApi = {
  getPriorityInbox: (params?: { teamId?: string; filter?: string; limit?: number }) =>
    api.get('/dashboard/priority-inbox', { params }),
  getKpi: (params?: { teamId?: string }) =>
    api.get('/dashboard/kpi', { params }),
  getUpcoming: (params?: { days?: number }) =>
    api.get('/dashboard/upcoming', { params }),
  getCalendar: (params: { year: number; month: number; teamId?: string }) =>
    api.get('/dashboard/calendar', { params }),
};

// Tasks API
export const tasksApi = {
  getAll: (params?: Record<string, any>) =>
    api.get('/tasks', { params }),
  getById: (id: string) =>
    api.get(`/tasks/${id}`),
  create: (data: any) =>
    api.post('/tasks', data),
  update: (id: string, data: any) =>
    api.patch(`/tasks/${id}`, data),
  updateProgress: (id: string, data: any) =>
    api.patch(`/tasks/${id}/progress`, data),
  delete: (id: string) =>
    api.delete(`/tasks/${id}`),
  addComment: (id: string, content: string) =>
    api.post(`/tasks/${id}/comments`, { content }),
  addChecklistItem: (id: string, item: string) =>
    api.post(`/tasks/${id}/checklist`, { item }),
  toggleChecklistItem: (taskId: string, itemId: string) =>
    api.patch(`/tasks/${taskId}/checklist/${itemId}/toggle`),
};

// Teams API
export const teamsApi = {
  getAll: () => api.get('/teams'),
  getById: (id: string) => api.get(`/teams/${id}`),
  getWorkload: (id: string) => api.get(`/teams/${id}/workload`),
};

// Telegram API
export const telegramApi = {
  getStatus: () => api.get('/telegram/status'),
  generateLinkCode: () => api.post('/telegram/link'),
  unlink: () => api.delete('/telegram/link'),
  sendTest: () => api.post('/telegram/test'),
  sendDigest: () => api.post('/telegram/digest'),
};

// Tickets API
export const ticketsApi = {
  getAll: (params?: Record<string, any>) =>
    api.get('/tickets', { params }),
  getById: (id: string) =>
    api.get(`/tickets/${id}`),
  create: (data: any) =>
    api.post('/tickets', data),
  update: (id: string, data: any) =>
    api.patch(`/tickets/${id}`, data),
  updateStatus: (id: string, status: string, resolution?: string) =>
    api.patch(`/tickets/${id}/status`, { status, resolution }),
  updateProgress: (id: string, progressPercent: number) =>
    api.patch(`/tickets/${id}/progress`, { progressPercent }),
  assign: (id: string, assigneeId: string) =>
    api.patch(`/tickets/${id}/assign`, { assigneeId }),
  addComment: (id: string, content: string, isInternal?: boolean) =>
    api.post(`/tickets/${id}/comments`, { content, isInternal }),
  getStatistics: () =>
    api.get('/tickets/statistics'),
};

// Users API
export const usersApi = {
  getAll: (params?: Record<string, any>) => api.get('/users', { params }),
  getById: (id: string) => api.get(`/users/${id}`),
  create: (data: any) => api.post('/users', data),
  update: (id: string, data: any) => api.patch(`/users/${id}`, data),
  delete: (id: string) => api.delete(`/users/${id}`),
};

// Assets API
export const assetsApi = {
  getAll: (params?: Record<string, any>) => api.get('/assets', { params }),
  getById: (id: string) => api.get(`/assets/${id}`),
  create: (data: any) => api.post('/assets', data),
  update: (id: string, data: any) => api.patch(`/assets/${id}`, data),
  delete: (id: string) => api.delete(`/assets/${id}`),
  getExpiring: (days?: number) => api.get('/assets/expiring', { params: { days } }),
};

// Maintenance API
export const maintenanceApi = {
  getPlans: () => api.get('/maintenance/plans'),
  createPlan: (data: any) => api.post('/maintenance/plans', data),
  getLogs: (params?: Record<string, any>) => api.get('/maintenance/logs', { params }),
  createLog: (data: any) => api.post('/maintenance/logs', data),
  getUpcoming: (days?: number) => api.get('/maintenance/upcoming', { params: { days } }),
  updateLogStatus: (id: string, status: string, result?: string) =>
    api.patch(`/maintenance/logs/${id}/status`, { status, result }),
};
