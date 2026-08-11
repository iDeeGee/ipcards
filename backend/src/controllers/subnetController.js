import { db } from '../config/database.js';
import { cards, cardDhcpRanges } from '../models/schema.js';
import { isNotNull } from 'drizzle-orm';
import { parseSubnet, getFreeIpsInSubnet } from '../utils/subnetUtils.js';

// GET /api/subnets/summary - Обзор всех подсетей
export async function getSubnetsSummary(request, reply) {
try {
// Получить все карточки с IP
const allCards = await db.select({
ip: cards.ip,
mask: cards.mask,
secondaryIps: cards.secondaryIps,
excludedIps: cards.excludedIps,
})
.from(cards)
.where(isNotNull(cards.ip));

// Получить все DHCP-диапазоны
const allDhcpRanges = await db.select({
ipStart: cardDhcpRanges.ipStart,
ipEnd: cardDhcpRanges.ipEnd,
mask: cardDhcpRanges.mask,
})
.from(cardDhcpRanges);

const subnetMap = new Map();

//Получить или создать подсеть в карте
const ensureSubnet = (network, prefix, totalIps) => {
const key = `${network}/${prefix}`;
if (!subnetMap.has(key)) {
subnetMap.set(key, {
network,
prefix,
totalIps,
occupiedIps: new Set(),
});
}
return subnetMap.get(key);
};

// 3. Обрабатываем карточки с IP + маска
for (const card of allCards) {
if (!card.ip || !card.mask) continue; // Игнорируем без маски

const subnetInfo = parseSubnet(card.ip, card.mask);
if (!subnetInfo) continue;

const subnet = ensureSubnet(subnetInfo.network, subnetInfo.prefix, subnetInfo.totalIps);

// Основной IP — занят
subnet.occupiedIps.add(card.ip);

// Вторичные IP — тоже заняты (если в этой же подсети)
if (card.secondaryIps && Array.isArray(card.secondaryIps)) {
for (const secIp of card.secondaryIps) {
if (!secIp) continue;
const secSubnet = parseSubnet(secIp, card.mask);
if (secSubnet && secSubnet.network === subnetInfo.network && secSubnet.prefix === subnetInfo.prefix) {
subnet.occupiedIps.add(secIp);
}
}
}

// Исключённые IP — тоже заняты (если в этой же подсети)
if (card.excludedIps && Array.isArray(card.excludedIps)) {
for (const excIp of card.excludedIps) {
if (!excIp) continue;
const excSubnet = parseSubnet(excIp, card.mask);
if (excSubnet && excSubnet.network === subnetInfo.network && excSubnet.prefix === subnetInfo.prefix) {
subnet.occupiedIps.add(excIp);
}
}
}
}

// 4. Обрабатываем DHCP-диапазоны как источники подсетей
// Подсеть появится в списке, даже если нет карточек с IP в этой подсети
for (const range of allDhcpRanges) {
if (!range.ipStart || !range.mask) continue;

const subnetInfo = parseSubnet(range.ipStart, range.mask);
if (!subnetInfo) continue;

ensureSubnet(subnetInfo.network, subnetInfo.prefix, subnetInfo.totalIps);
}

// 5. Формируем итоговую сводку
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
freeCount: Math.max(0, usableIps - occupiedCount),
});
}

// Сортируем по количеству свободных IP (по убыванию)
summary.sort((a, b) => b.freeCount - a.freeCount);

return summary;
} catch (error) {
console.error('Get subnets summary error:', error);
return reply.code(500).send({ error: 'Internal Server Error', message: 'Failed to get subnets summary' });
}
}

// ==========================================
// GET /api/subnets/:network/:prefix/free-ips
// ==========================================
export async function getFreeIpsForSubnet(request, reply) {
try {
const { network, prefix } = request.params;
const prefixNum = parseInt(prefix, 10);

if (!network || isNaN(prefixNum) || prefixNum < 0 || prefixNum > 32) {
return reply.code(400).send({ error: 'Bad Request', message: 'Неверный формат сетевого адреса или префикса' });
}

// Собираем занятые IP из карточек
const allCards = await db.select({
ip: cards.ip,
mask: cards.mask,
secondaryIps: cards.secondaryIps,
excludedIps: cards.excludedIps,
})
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

// Вторичные IP
if (card.secondaryIps && Array.isArray(card.secondaryIps)) {
for (const secIp of card.secondaryIps) {
if (!secIp) continue;
const secSubnet = parseSubnet(secIp, card.mask);
if (secSubnet && secSubnet.network === network && secSubnet.prefix === prefixNum) {
occupiedIps.add(secIp);
}
}
}

// Исключённые IP
if (card.excludedIps && Array.isArray(card.excludedIps)) {
for (const excIp of card.excludedIps) {
if (!excIp) continue;
const excSubnet = parseSubnet(excIp, card.mask);
if (excSubnet && excSubnet.network === network && excSubnet.prefix === prefixNum) {
occupiedIps.add(excIp);
}
}
}
}
}

// Проверяем DHCP-диапазоны (для валидации подсети)
const allDhcpRanges = await db.select({
ipStart: cardDhcpRanges.ipStart,
mask: cardDhcpRanges.mask,
})
.from(cardDhcpRanges);

for (const range of allDhcpRanges) {
if (!range.ipStart || !range.mask) continue;
const subnetInfo = parseSubnet(range.ipStart, range.mask);
if (subnetInfo && subnetInfo.network === network && subnetInfo.prefix === prefixNum) {
isValidSubnet = true;
totalIps = subnetInfo.totalIps;
}
}

// Если подсеть не найдена среди карточек и DHCP — проверяем валидность адреса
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