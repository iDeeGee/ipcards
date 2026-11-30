import ipaddr from 'ipaddr.js';

/**
 * 
 * @param {string} ipStr 
 * @param {string} maskStr 
 * @returns {object|null} 
 */
export function parseSubnet(ipStr, maskStr) {
  if (!ipStr || !maskStr) return null;

  try {
    const ip = ipaddr.parse(String(ipStr).trim());
    if (ip.kind() !== 'ipv4') return null;

    const mask = String(maskStr).trim();
    let prefixLen;

    if (/^\d+$/.test(mask)) {
      // Маска в виде префикса: 24
      prefixLen = parseInt(mask, 10);
    } else {
      // Маска в виде 255.255.255.0
      const maskIp = ipaddr.parse(mask);
      if (maskIp.kind() !== 'ipv4') return null;
      prefixLen = maskIp.prefixLengthFromSubnetMask();
    }

    if (!Number.isInteger(prefixLen) || prefixLen < 0 || prefixLen > 32) {
      return null;
    }

    // Нормализуем адрес до сетевого (ipaddr.parseCIDR оставляет исходный IP).
    const maskBytes = ipaddr.IPv4.subnetMaskFromPrefixLength(prefixLen).toByteArray();
    const networkBytes = ip.toByteArray().map((byte, index) => byte & maskBytes[index]);
    const network = ipaddr.fromByteArray(networkBytes).toString();

    return {
      network,
      prefix: prefixLen,
      totalIps: Math.pow(2, 32 - prefixLen),
    };
  } catch (error) {
    console.error('parseSubnet error:', error);
    return null;
  }
}

/**
 * IPv4 в целое число.
 * @param {string} ipStr
 * @returns {number|null}
 */
export function ipToInt(ipStr) {
  if (!ipStr || typeof ipStr !== 'string') return null;
  const parts = ipStr.trim().split('.').map(Number);
  if (parts.length !== 4 || parts.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
    return null;
  }
  return ((parts[0] * 256 + parts[1]) * 256 + parts[2]) * 256 + parts[3];
}

/**
 * Целое число в IPv4.
 * @param {number} value
 * @returns {string}
 */
export function intToIp(value) {
  const num = value >>> 0;
  return [
    (num >>> 24) & 255,
    (num >>> 16) & 255,
    (num >>> 8) & 255,
    num & 255,
  ].join('.');
}

/**
 * Перебирает IP-адреса диапазона [start, end] включительно.
 * @param {string} start
 * @param {string} end
 * @param {(ip: string, int: number) => void} callback
 * @returns {number} количество обработанных адресов
 */
export function forEachIpInRange(start, end, callback) {
  const startInt = ipToInt(start);
  const endInt = ipToInt(end);
  if (startInt === null || endInt === null || endInt < startInt) return 0;

  let count = 0;
  for (let value = startInt; value <= endInt; value++) {
    if (callback(intToIp(value), value) === false) break;
    count++;
  }
  return count;
}

/**
 * Проверяет, входит ли IP в подсеть.
 * @param {string} ip
 * @param {string} network
 * @param {number} prefix
 * @returns {boolean}
 */
export function isIpInSubnet(ip, network, prefix) {
  const subnetInfo = parseSubnet(ip, String(prefix));
  return Boolean(subnetInfo && subnetInfo.network === network && subnetInfo.prefix === prefix);
}

/**
 * 
 * @param {string} network
 * @param {number} prefix
 * @param {Set<string>} occupiedIpsSet
 * @returns {string[]|{error: string}}
 */
export function getFreeIpsInSubnet(network, prefix, occupiedIpsSet) {
  const prefixNum = parseInt(prefix, 10);
  const totalIps = Math.pow(2, 32 - prefixNum);
  
  // protect big list
  if (totalIps > 65536) {
    return { error: 'Подсеть слишком большая для вывода списка IP (максимум /16)' };
  }

  const freeIps = [];
  const [a, b, c, d] = network.split('.').map(Number);
  
  // cast ip-num/num-ip
  const startInt = (a * 16777216) + (b * 65536) + (c * 256) + d;
  const endInt = startInt + totalIps - 1;

  for (let i = startInt; i <= endInt; i++) {
    
    if (prefixNum < 31) {
      if (i === startInt || i === endInt) continue;
    }
    
    
    const ipStr = `${Math.floor(i / 16777216) % 256}.${Math.floor(i / 65536) % 256}.${Math.floor(i / 256) % 256}.${i % 256}`;
    
    if (!occupiedIpsSet.has(ipStr)) {
      freeIps.push(ipStr);
    }
  }
  
  return freeIps;
}