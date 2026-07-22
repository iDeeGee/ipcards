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
    const ip = ipaddr.parse(ipStr);
    if (ip.kind() !== 'ipv4') return null; 

    let prefixLen;
    let mask;
    
    if (maskStr.includes('.')) {
      // mask xxx.xxx.xxx.x
      mask = ipaddr.parse(maskStr);
      prefixLen = mask.prefixLengthFromSubnetMask();
    } else {
      // mask prefix /xx
      prefixLen = parseInt(maskStr, 10);
      mask = ipaddr.subnetMaskFromPrefixLength(prefixLen);
    }

    if (prefixLen === null || isNaN(prefixLen) || prefixLen < 0 || prefixLen > 32) {
      return null;
    }

    // calc network addr
    const ipBytes = ip.toByteArray();
    const maskBytes = mask.toByteArray();
    const networkBytes = ipBytes.map((byte, i) => byte & maskBytes[i]);
    const network = ipaddr.fromByteArray(networkBytes).toString();
    
    const totalIps = Math.pow(2, 32 - prefixLen);
    
    return {
      network: network,
      prefix: prefixLen,
      totalIps: totalIps,
    };
  } catch (error) {
    console.error('parseSubnet error:', error);
    return null;
  }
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