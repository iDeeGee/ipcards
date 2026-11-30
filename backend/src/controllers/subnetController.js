import { db } from '../config/database.js';
import { cards, cardDhcpRanges } from '../models/schema.js';
import { isNotNull } from 'drizzle-orm';
import {
  parseSubnet,
  getFreeIpsInSubnet,
  ipToInt,
  forEachIpInRange,
  isIpInSubnet,
} from '../utils/subnetUtils.js';

const MAX_RANGE_SCAN = 65536;

// Собирает индекс подсетей с занятыми адресами.
// Учитывает карточки (основной/вторичные/исключённые IP) и DHCP-диапазоны.
async function buildSubnetIndex() {
  const allCards = await db
    .select({
      id: cards.id,
      type: cards.type,
      dnsName: cards.dnsName,
      mac: cards.mac,
      ip: cards.ip,
      mask: cards.mask,
      secondaryIps: cards.secondaryIps,
      excludedIps: cards.excludedIps,
    })
    .from(cards)
    .where(isNotNull(cards.ip));

  const allRanges = await db
    .select({
      id: cardDhcpRanges.id,
      cardId: cardDhcpRanges.cardId,
      ipStart: cardDhcpRanges.ipStart,
      ipEnd: cardDhcpRanges.ipEnd,
      mask: cardDhcpRanges.mask,
      gateway: cardDhcpRanges.gateway,
      dnsServer: cardDhcpRanges.dnsServer,
    })
    .from(cardDhcpRanges);

  const cardMap = new Map(allCards.map((card) => [card.id, card]));
  const subnetMap = new Map();

  const ensureSubnet = (network, prefix, totalIps) => {
    const key = `${network}/${prefix}`;
    if (!subnetMap.has(key)) {
      subnetMap.set(key, {
        key,
        network,
        prefix,
        totalIps,
        occupied: new Map(),
      });
    }
    return subnetMap.get(key);
  };

  const addOccupied = (subnet, ip, entry) => {
    if (!subnet.occupied.has(ip)) {
      subnet.occupied.set(ip, entry);
    }
  };

  // 1. Карточки с IP + маска
  for (const card of allCards) {
    if (!card.ip || !card.mask) continue;

    const subnetInfo = parseSubnet(card.ip, card.mask);
    if (!subnetInfo) continue;

    const subnet = ensureSubnet(subnetInfo.network, subnetInfo.prefix, subnetInfo.totalIps);

    addOccupied(subnet, card.ip, {
      ip: card.ip,
      kind: 'card',
      cardId: card.id,
      label: card.dnsName || card.ip,
      cardType: card.type,
      mac: card.mac,
    });

    if (Array.isArray(card.secondaryIps)) {
      for (const secIp of card.secondaryIps) {
        if (!secIp) continue;
        if (isIpInSubnet(secIp, subnetInfo.network, subnetInfo.prefix)) {
          addOccupied(subnet, secIp, {
            ip: secIp,
            kind: 'secondary',
            cardId: card.id,
            label: card.dnsName || card.ip,
            cardType: card.type,
            mac: card.mac,
          });
        }
      }
    }

    if (Array.isArray(card.excludedIps)) {
      for (const excIp of card.excludedIps) {
        if (!excIp) continue;
        if (isIpInSubnet(excIp, subnetInfo.network, subnetInfo.prefix)) {
          addOccupied(subnet, excIp, {
            ip: excIp,
            kind: 'excluded',
            cardId: card.id,
            label: `Исключён: ${card.dnsName || card.ip}`,
            cardType: card.type,
            mac: card.mac,
          });
        }
      }
    }
  }

  // 2. DHCP-диапазоны: создают подсеть и занимают весь диапазон
  for (const range of allRanges) {
    if (!range.ipStart || !range.mask) continue;

    const subnetInfo = parseSubnet(range.ipStart, range.mask);
    if (!subnetInfo) continue;

    const subnet = ensureSubnet(subnetInfo.network, subnetInfo.prefix, subnetInfo.totalIps);
    const owner = cardMap.get(range.cardId);
    const ownerLabel = owner?.dnsName || `Карточка #${range.cardId}`;

    let scanned = 0;
    const end = range.ipEnd || range.ipStart;
    forEachIpInRange(range.ipStart, end, (ip) => {
      if (scanned >= MAX_RANGE_SCAN) return false;
      scanned++;
      if (!isIpInSubnet(ip, subnetInfo.network, subnetInfo.prefix)) return;
      addOccupied(subnet, ip, {
        ip,
        kind: 'dhcp',
        cardId: range.cardId,
        rangeId: range.id,
        rangeStart: range.ipStart,
        rangeEnd: range.ipEnd,
        label: `${ownerLabel}: диапазон ${range.ipStart}–${range.ipEnd}`,
        cardType: owner?.type || 'dhcp',
        gateway: range.gateway,
        dnsServer: range.dnsServer,
      });
    });
  }

  return { subnetMap, cardMap };
}

function usableIpsFor(prefix, totalIps) {
  return prefix < 31 ? Math.max(0, totalIps - 2) : totalIps;
}

function countOccupiedUsable(subnet) {
  if (subnet.prefix >= 31) return subnet.occupied.size;
  const networkInt = ipToInt(subnet.network);
  const broadcastInt = networkInt + subnet.totalIps - 1;
  let count = 0;
  for (const ip of subnet.occupied.keys()) {
    const value = ipToInt(ip);
    if (value === null) continue;
    if (value !== networkInt && value !== broadcastInt) count++;
  }
  return count;
}

// GET /api/subnets/summary - Обзор всех подсетей
export async function getSubnetsSummary(request, reply) {
  try {
    const { subnetMap } = await buildSubnetIndex();
    const summary = [];

    for (const subnet of subnetMap.values()) {
      const usableIps = usableIpsFor(subnet.prefix, subnet.totalIps);
      const occupiedCount = countOccupiedUsable(subnet);

      summary.push({
        subnet: subnet.key,
        network: subnet.network,
        prefix: subnet.prefix,
        totalIps: subnet.totalIps,
        usableIps,
        occupiedCount,
        freeCount: Math.max(0, usableIps - occupiedCount),
      });
    }

    summary.sort((a, b) => b.freeCount - a.freeCount);
    return summary;
  } catch (error) {
    console.error('Get subnets summary error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Failed to get subnets summary' });
  }
}

// GET /api/subnets/:network/:prefix/free-ips
export async function getFreeIpsForSubnet(request, reply) {
  try {
    const { network, prefix } = request.params;
    const prefixNum = parseInt(prefix, 10);

    if (!network || isNaN(prefixNum) || prefixNum < 0 || prefixNum > 32) {
      return reply.code(400).send({ error: 'Bad Request', message: 'Неверный формат сетевого адреса или префикса' });
    }

    const { subnetMap } = await buildSubnetIndex();
    const key = `${network}/${prefixNum}`;
    const subnet = subnetMap.get(key);

    let totalIps = 0;
    const occupiedIps = new Set();

    if (subnet) {
      totalIps = subnet.totalIps;
      for (const ip of subnet.occupied.keys()) occupiedIps.add(ip);
    } else {
      // Проверяем валидность адреса, даже если подсеть ещё не встречалась
      const testSubnet = parseSubnet(network, String(prefixNum));
      if (!testSubnet) {
        return reply.code(400).send({ error: 'Bad Request', message: 'Неверный сетевой адрес' });
      }
      totalIps = testSubnet.totalIps;
    }

    const freeIpsResult = getFreeIpsInSubnet(network, prefixNum, occupiedIps);
    if (freeIpsResult.error) {
      return reply.code(400).send({ error: 'Bad Request', message: freeIpsResult.error });
    }

    const usableIps = usableIpsFor(prefixNum, totalIps);
    const occupiedCount = subnet ? countOccupiedUsable(subnet) : 0;

    return {
      subnet: key,
      totalIps,
      usableIps,
      occupiedCount,
      freeCount: freeIpsResult.length,
      freeIps: freeIpsResult,
    };
  } catch (error) {
    console.error('Get free IPs error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Failed to get free IPs' });
  }
}

// GET /api/subnets/:network/:prefix/occupied-ips
export async function getOccupiedIpsForSubnet(request, reply) {
  try {
    const { network, prefix } = request.params;
    const prefixNum = parseInt(prefix, 10);

    if (!network || isNaN(prefixNum) || prefixNum < 0 || prefixNum > 32) {
      return reply.code(400).send({ error: 'Bad Request', message: 'Неверный формат сетевого адреса или префикса' });
    }

    const { subnetMap } = await buildSubnetIndex();
    const key = `${network}/${prefixNum}`;
    const subnet = subnetMap.get(key);

    if (!subnet) {
      const testSubnet = parseSubnet(network, String(prefixNum));
      if (!testSubnet) {
        return reply.code(400).send({ error: 'Bad Request', message: 'Неверный сетевой адрес' });
      }
      return {
        subnet: key,
        totalIps: testSubnet.totalIps,
        usableIps: usableIpsFor(prefixNum, testSubnet.totalIps),
        occupiedCount: 0,
        items: [],
        truncated: false,
      };
    }

    const items = [...subnet.occupied.values()]
      .sort((a, b) => (ipToInt(a.ip) || 0) - (ipToInt(b.ip) || 0));

    const LIMIT = 10000;
    const truncated = items.length > LIMIT;

    return {
      subnet: key,
      totalIps: subnet.totalIps,
      usableIps: usableIpsFor(subnet.prefix, subnet.totalIps),
      occupiedCount: countOccupiedUsable(subnet),
      items: items.slice(0, LIMIT),
      truncated,
    };
  } catch (error) {
    console.error('Get occupied IPs error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Failed to get occupied IPs' });
  }
}
