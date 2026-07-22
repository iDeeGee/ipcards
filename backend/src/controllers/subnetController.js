import { db } from '../config/database.js';
import { cards } from '../models/schema.js';
import { isNotNull } from 'drizzle-orm';
import { parseSubnet, getFreeIpsInSubnet } from '../utils/subnetUtils.js';

// GET /api/subnets/summary - view all subnet
export async function getSubnetsSummary(request, reply) {
  try {    
    const allCards = await db.select({ ip: cards.ip, mask: cards.mask })
      .from(cards)
      .where(isNotNull(cards.ip));

    const subnetMap = new Map();

    for (const card of allCards) {
      if (!card.ip || !card.mask) continue;
      
      const subnetInfo = parseSubnet(card.ip, card.mask);
      if (!subnetInfo) continue;

      const key = `${subnetInfo.network}/${subnetInfo.prefix}`;
      
      if (!subnetMap.has(key)) {
        subnetMap.set(key, {
          network: subnetInfo.network,
          prefix: subnetInfo.prefix,
          totalIps: subnetInfo.totalIps,
          occupiedIps: new Set(),
        });
      }
      
      subnetMap.get(key).occupiedIps.add(card.ip);
    }

    const summary = [];
    for (const [key, data] of subnetMap.entries()) {
      const occupiedCount = data.occupiedIps.size;
      const usableIps = data.prefix < 31 ? data.totalIps - 2 : data.totalIps;
      
      summary.push({
        subnet: key,
        network: data.network,
        prefix: data.prefix,
        totalIps: data.totalIps,
        usableIps: usableIps,
        occupiedCount: occupiedCount,
        freeCount: usableIps - occupiedCount,
      });
    }

    // sort free ip
    summary.sort((a, b) => b.freeCount - a.freeCount);

    return summary;
  } catch (error) {
    console.error('Get subnets summary error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Failed to get subnets summary' });
  }
}

// GET /api/subnets/:network/:prefix/free-ips - list free ip in subnet
export async function getFreeIpsForSubnet(request, reply) {
  try {
    const { network, prefix } = request.params;
    
    const prefixNum = parseInt(prefix, 10);
    if (!network || isNaN(prefixNum) || prefixNum < 0 || prefixNum > 32) {
      return reply.code(400).send({ error: 'Bad Request', message: 'Неверный формат сетевого адреса или префикса' });
    }
    
    const allCards = await db.select({ ip: cards.ip, mask: cards.mask })
      .from(cards)
      .where(isNotNull(cards.ip));

    const occupiedIps = new Set();
    let isValidSubnet = false;
    let totalIps = 0;

    for (const card of allCards) {
      if (!card.ip || !card.mask) continue;
      const subnetInfo = parseSubnet(card.ip, card.mask);
      if (!subnetInfo) continue;

      if (subnetInfo.network === network && subnetInfo.prefix === prefixNum) {
        isValidSubnet = true;
        totalIps = subnetInfo.totalIps;
        occupiedIps.add(card.ip);
      }
    }
    
    if (!isValidSubnet) {
      const testSubnet = parseSubnet(network, prefixNum.toString());
      if (!testSubnet) {
        return reply.code(400).send({ error: 'Bad Request', message: 'Неверный сетевой адрес' });
      }
      totalIps = testSubnet.totalIps;
    }

    const freeIpsResult = getFreeIpsInSubnet(network, prefixNum, occupiedIps);
    
    if (freeIpsResult.error) {
      return reply.code(400).send({ error: 'Bad Request', message: freeIpsResult.error });
    }

    const usableIps = prefixNum < 31 ? totalIps - 2 : totalIps;

    return {
      subnet: `${network}/${prefixNum}`,
      totalIps: totalIps,
      usableIps: usableIps,
      occupiedCount: occupiedIps.size,
      freeCount: freeIpsResult.length,
      freeIps: freeIpsResult,
    };
  } catch (error) {
    console.error('Get free IPs error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Failed to get free IPs' });
  }
}