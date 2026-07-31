/**
 * IPv4
 */
export const validateIPv4 = (_, value) => {
  if (!value) return Promise.resolve();
  const ipv4Regex = /^((25[0-5]|2[0-4]\d|[01]?\d\d?)\.){3}(25[0-5]|2[0-4]\d|[01]?\d\d?)$/;
  if (!ipv4Regex.test(value)) {
    return Promise.reject(new Error('Некорректный IPv4-адрес (например, 192.168.1.1)'));
  }
  return Promise.resolve();
};

/**
 * MAC: 00:11:22:33:44:55, 00-11-22-33-44-55, 001A.002B.003C
 */
export const validateMAC = (_, value) => {
  if (!value) return Promise.resolve();
  const macRegex = /^([0-9A-Fa-f]{2}[:-]){5}[0-9A-Fa-f]{2}$|^([0-9A-Fa-f]{2}-){5}[0-9A-Fa-f]{2}$|^[0-9A-Fa-f]{4}\.[0-9A-Fa-f]{4}\.[0-9A-Fa-f]{4}$/;
  if (!macRegex.test(value)) {
    return Promise.reject(new Error('Некорректный MAC-адрес (например, 00:1A:2B:3C:4D:5E)'));
  }
  return Promise.resolve();
};

/**
 * ports
 */
export const validatePort = (_, value) => {
  if (!value && value !== 0) return Promise.resolve();
  const port = Number(value);
  if (isNaN(port) || port < 1 || port > 65535) {
    return Promise.reject(new Error('Порт должен быть от 1 до 65535'));
  }
  return Promise.resolve();
};

/**
 * VLAN ID
 */
export const validateVlan = (_, value) => {
  if (!value && value !== 0) return Promise.resolve();
  const vlan = Number(value);
  if (isNaN(vlan) || vlan < 1 || vlan > 4094) {
    return Promise.reject(new Error('VLAN ID должен быть от 1 до 4094'));
  }
  return Promise.resolve();
};

/**
 * format MAC
 */
export const normalizeMAC = (value) => {
  if (!value) return value;
  const cleaned = value.replace(/[^0-9A-Fa-f]/g, '');
  if (cleaned.length !== 12) return value;
  return cleaned.match(/.{2}/g).join(':').toUpperCase();
};

/**
 * format IPv4
 */
export const normalizeIPv4 = (value) => {
  if (!value) return value;
  const parts = value.split('.');
  if (parts.length !== 4) return value;
  return parts.map((p) => String(parseInt(p, 10) || 0)).join('.');
};