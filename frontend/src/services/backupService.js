import api from './api';

export const backupService = {
  create: async () => {
    const { data } = await api.post('/backups', {});
    return data;
  },

  getAll: async () => {
    const { data } = await api.get('/backups');
    return data;
  },

  download: async (filename) => {
    const response = await api.get(`/backups/${filename}/download`, {
      responseType: 'blob',
    });
    return response;
  },

  delete: async (filename) => {
    const { data } = await api.delete(`/backups/${filename}`);
    return data;
  },

  getSchedule: async () => {
    const { data } = await api.get('/backups/schedule');
    return data;
  },

  updateSchedule: async (schedule) => {
    const { data } = await api.put('/backups/schedule', schedule);
    return data;
  },

  restore: async (filename) => {
    const { data } = await api.post(`/backups/${filename}/restore`, {}, {
      timeout: 10 * 60 * 1000,
    });
    return data;
  },
};