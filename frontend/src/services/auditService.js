import api from './api';

export const auditService = {
  getLogs: async (params = {}) => {
    const { data } = await api.get('/audit-logs', { params });
    return data;
  },

  deleteLogs: async ({ all = false, olderThanDays = null } = {}) => {
    const params = all ? { all: 'true' } : { olderThanDays };
    const { data } = await api.delete('/audit-logs', { params });
    return data;
  },

  getRetention: async () => {
    const { data } = await api.get('/audit-logs/retention');
    return data;
  },

  updateRetention: async (retention) => {
    const { data } = await api.put('/audit-logs/retention', retention);
    return data;
  },
};
