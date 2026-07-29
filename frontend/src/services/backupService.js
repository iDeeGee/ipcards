import api from './api';

export const backupService = {
  create: async () => {
    const { data } = await api.post('/backups');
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
};