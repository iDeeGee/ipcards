import axios from 'axios';
import { message } from 'antd';


const api = axios.create({
  baseURL: '/api', // use proxy by vite.config.js
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 30000,
});

// add JWT
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// err handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response) {
      const { status, data } = error.response;

      if (status === 401) {        
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        message.error('Сессия истекла. Войдите снова.');
        window.location.href = '/login';
      } else if (status === 403) {
        message.error('Нет прав для выполнения действия');
      } else if (status === 409) {
        message.warning(data.message || 'Конфликт данных');
      } else if (status === 404) {
        message.error(data.message || 'Не найдено');
      } else if (status >= 500) {
        message.error('Ошибка сервера. Попробуйте позже.');
      }
    } else if (error.request) {
      message.error('Нет связи с сервером');
    }
    return Promise.reject(error);
  }
);

export default api;