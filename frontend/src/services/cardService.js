import api from './api';

export const cardService = {
  getAll: async (params = {}) => {
    const { data } = await api.get('/cards', { params });
    return data;
  },

  getById: async (id) => {
    const { data } = await api.get(`/cards/${id}`);
    return data;
  },

  create: async (cardData) => {
    const { data } = await api.post('/cards', cardData);
    return data;
  },

  update: async (id, cardData) => {
    const { data } = await api.put(`/cards/${id}`, cardData);
    return data;
  },

  delete: async (id) => {
    const { data } = await api.delete(`/cards/${id}`);
    return data;
  },

  copy: async (id) => {
    const { data } = await api.post(`/cards/${id}/copy`, {});
    return data;
  },

  toggleFavorite: async (id) => {
    const { data } = await api.post(`/cards/${id}/favorite`, {});
    return data;
  },

  getHistory: async (id, params = {}) => {
    const { data } = await api.get(`/cards/${id}/history`, { params });
    return data;
  },

  getColorPalette: async () => {
    const { data } = await api.get('/cards/colors/palette');
    return data;
  },

  // Экспорт/Импорт
  exportCards: async (params = {}) => {
    const response = await api.get('/cards/export', {
      params,
      responseType: params.format === 'xlsx' ? 'blob' : 'text',
    });
    return response;
  },

  importCards: async (file) => {
    const formData = new FormData();
    formData.append('file', file);
    const { data } = await api.post('/cards/import', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return data;
  },
};