import api from './api';

export const subnetService = {
  getSummary: async () => {
    const { data } = await api.get('/subnets/summary');
    return data;
  },

  getFreeIps: async (network, prefix) => {
    const { data } = await api.get(`/subnets/${network}/${prefix}/free-ips`);
    return data;
  },
};