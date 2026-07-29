import api from './api';

export const tagService = {
  getAll: async () => {
    const { data } = await api.get('/tags');
    return data;
  },

  create: async (name) => {
    const { data } = await api.post('/tags', { name });
    return data;
  },

  update: async (id, name) => {
    const { data } = await api.put(`/tags/${id}`, { name });
    return data;
  },

  delete: async (id) => {
    const { data } = await api.delete(`/tags/${id}`);
    return data;
  },
};