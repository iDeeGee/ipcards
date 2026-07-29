import api from './api';

export const auditService = {
  getLogs: async (params = {}) => {
    const { data } = await api.get('/audit-logs', { params });
    return data;
  },
};