import api from './api';

export const tagService = {
  getAll: async () => {
    const { data } = await api.get('/tags');
    return data;
  },

  create: async (payload) => {
    const body = typeof payload === 'string' ? { name: payload } : payload;
    const { data } = await api.post('/tags', body);
    return data;
  },

  update: async (id, payload) => {
    const body = typeof payload === 'string' ? { name: payload } : payload;
    const { data } = await api.put(`/tags/${id}`, body);
    return data;
  },

  delete: async (id) => {
    const { data } = await api.delete(`/tags/${id}`);
    return data;
  },
};
