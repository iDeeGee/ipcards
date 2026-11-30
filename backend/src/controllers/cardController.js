import { db } from '../config/database.js';
import {
  cards, auditLogs, cardHistory,
  cardDhcpRanges, cardApSsids, cardPorts, cardSipLines,
  tags, cardTags, users
} from '../models/schema.js';
import { eq, desc, and, or, like, inArray, sql } from 'drizzle-orm';
import { checkIpDuplicate } from '../utils/ipUtils.js';
import { ipToInt } from '../utils/subnetUtils.js';
import { isValidColor, getAvailableColors } from '../utils/colorPalette.js';
import {
  CARD_TYPES,
  buildCardValues,
  sanitizeCustomFields,
  validateCustomFields,
  sanitizeDhcpRanges,
  sanitizeApSsids,
  sanitizePorts,
  sanitizeSipLines,
} from '../utils/cardPayload.js';

// Разбор tagIds из query (массив / JSON-строка / строка через запятую).
function parseTagIds(raw) {
  if (raw === undefined || raw === null) return [];
  if (Array.isArray(raw)) return raw.map(Number).filter((id) => Number.isInteger(id));
  if (typeof raw === 'number') return [raw];
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed === '') return [];
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.map(Number).filter((id) => Number.isInteger(id));
      }
    } catch (e) {
      // не JSON — разбираем как список
    }
    return trimmed
      .split(',')
      .map((id) => Number(id.trim()))
      .filter((id) => Number.isInteger(id));
  }
  return [];
}

function parseTags(data) {
  const raw = data?.tagIds ?? data?.tags ?? [];
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.map(Number).filter((id) => Number.isInteger(id)))];
}

function validateCardPayload(data, type) {
  if (data.color && !isValidColor(data.color)) {
    return `Недопустимый цвет. Используйте один из палитры: ${getAvailableColors().join(', ')}`;
  }
  const customError = validateCustomFields(sanitizeCustomFields(data.customFields));
  if (customError) return customError;

  if (type === 'dhcp' || type === 'dhcp_range') {
    const ranges = sanitizeDhcpRanges(data.dhcpRanges);
    for (const range of ranges) {
      const start = ipToInt(range.ipStart);
      const end = ipToInt(range.ipEnd);
      if (start !== null && end !== null && start > end) {
        return `Начало диапазона (${range.ipStart}) больше конца (${range.ipEnd})`;
      }
    }
  }

  if ((type === 'switch' || type === 'crossbox') && Array.isArray(data.ports)) {
    if (data.ports.length > 48) {
      return 'Превышен лимит портов. Максимум 48.';
    }
  }

  return null;
}

// Загрузка дочерних сущностей карточки.
async function loadRelatedData(card, executor = db) {
  const relatedData = {};

  if (card.type === 'dhcp' || card.type === 'dhcp_range') {
    relatedData.dhcpRanges = await executor
      .select()
      .from(cardDhcpRanges)
      .where(eq(cardDhcpRanges.cardId, card.id));
  } else if (card.type === 'ap') {
    relatedData.apSsids = await executor
      .select()
      .from(cardApSsids)
      .where(eq(cardApSsids.cardId, card.id));
  } else if (card.type === 'switch' || card.type === 'crossbox') {
    relatedData.ports = await executor
      .select()
      .from(cardPorts)
      .where(eq(cardPorts.cardId, card.id))
      .orderBy(cardPorts.portNumber);
  } else if (card.type === 'sip') {
    const sip = await executor
      .select()
      .from(cardSipLines)
      .where(eq(cardSipLines.cardId, card.id))
      .limit(1);
    relatedData.sipLines = sip[0] || null;
  }

  return relatedData;
}

// Вставка дочерних сущностей в рамках транзакции.
async function insertRelatedData(tx, cardId, type, data) {
  if (type === 'dhcp' || type === 'dhcp_range') {
    const ranges = sanitizeDhcpRanges(data.dhcpRanges);
    if (ranges.length > 0) {
      await tx.insert(cardDhcpRanges).values(ranges.map((range) => ({ ...range, cardId })));
    }
  }

  if (type === 'ap') {
    const ssids = sanitizeApSsids(data.apSsids);
    if (ssids.length > 0) {
      await tx.insert(cardApSsids).values(ssids.map((ssid) => ({ ...ssid, cardId })));
    }
  }

  if (type === 'switch' || type === 'crossbox') {
    const ports = sanitizePorts(data.ports);
    if (ports.length > 0) {
      await tx.insert(cardPorts).values(ports.map((port) => ({ ...port, cardId })));
    }
  }

  if (type === 'sip') {
    await tx.insert(cardSipLines).values({ ...sanitizeSipLines(data.sipLines), cardId });
  }
}

async function replaceRelatedData(tx, cardId, type, data) {
  await tx.delete(cardDhcpRanges).where(eq(cardDhcpRanges.cardId, cardId));
  await tx.delete(cardApSsids).where(eq(cardApSsids.cardId, cardId));
  await tx.delete(cardPorts).where(eq(cardPorts.cardId, cardId));
  await tx.delete(cardSipLines).where(eq(cardSipLines.cardId, cardId));
  await insertRelatedData(tx, cardId, type, data);
}

async function replaceTags(tx, cardId, tagIds) {
  await tx.delete(cardTags).where(eq(cardTags.cardId, cardId));
  if (tagIds.length > 0) {
    await tx.insert(cardTags).values(tagIds.map((tagId) => ({ cardId, tagId })));
  }
}

// ==========================================
// POST /api/cards - Создание карточки.
// ==========================================
export async function createCard(request, reply) {
  try {
    const data = request.body || {};
    const type = CARD_TYPES.includes(data.type) ? data.type : 'basic';

    const validationError = validateCardPayload(data, type);
    if (validationError) {
      return reply.code(400).send({ error: 'Bad Request', message: validationError });
    }

    const cardValues = buildCardValues(data, { includeType: true });
    cardValues.type = type;

    if (cardValues.ip) {
      const { isDuplicate, existingCardId } = await checkIpDuplicate(cardValues.ip);
      if (isDuplicate) {
        return reply.code(409).send({
          error: 'Conflict',
          message: `IP-адрес ${cardValues.ip} уже занят другой карточкой (ID: ${existingCardId})`,
        });
      }
    }

    const tagIds = parseTags(data);

    const result = await db.transaction(async (tx) => {
      const [newCard] = await tx
        .insert(cards)
        .values({ ...cardValues, createdBy: request.user.id })
        .returning();

      await insertRelatedData(tx, newCard.id, type, data);
      await replaceTags(tx, newCard.id, tagIds);

      return newCard;
    });

    await db.insert(auditLogs).values({
      userId: request.user.id,
      action: 'create',
      entityType: 'card',
      entityId: result.id,
      newValue: result,
    });

    return reply.code(201).send(result);
  } catch (error) {
    console.error('Create card error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Failed to create card' });
  }
}

// ==========================================
// GET /api/cards - Список карточек (поиск, фильтры, пагинация)
// ==========================================
export async function getCards(request, reply) {
  try {
    const {
      page = 1, limit = 100,
      department, location, type, favorite,
      search
    } = request.query;

    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.min(1000, Math.max(1, Number(limit) || 100));
    const offset = (pageNum - 1) * limitNum;

    let query = db.select().from(cards);
    const conditions = [];

    if (department) conditions.push(eq(cards.department, department));
    if (location) conditions.push(eq(cards.location, location));
    if (type) conditions.push(eq(cards.type, type));
    if (favorite === 'true') conditions.push(eq(cards.isFavorite, true));

    if (search && search.trim() !== '') {
      const searchTerm = `%${search.trim()}%`;
      conditions.push(or(
        like(cards.ip, searchTerm),
        like(cards.mac, searchTerm),
        like(cards.dnsName, searchTerm),
        like(cards.comment, searchTerm),
        like(cards.location, searchTerm),
        like(cards.department, searchTerm)
      ));
    }

    const tagIdsArray = [
      ...parseTagIds(request.query.tagIds),
      ...parseTagIds(request.query['tagIds[]']),
    ];
    const uniqueTagIds = [...new Set(tagIdsArray)];

    if (uniqueTagIds.length > 0) {
      const cardsWithTags = await db
        .select({ cardId: cardTags.cardId })
        .from(cardTags)
        .where(inArray(cardTags.tagId, uniqueTagIds));
      const cardIds = [...new Set(cardsWithTags.map((item) => item.cardId))];
      if (cardIds.length === 0) {
        return {
          data: [],
          pagination: { page: pageNum, limit: limitNum, total: 0, totalPages: 0 },
        };
      }
      conditions.push(inArray(cards.id, cardIds));
    }

    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }

    query = query.orderBy(desc(cards.isFavorite), desc(cards.createdAt));

    const result = await query.limit(limitNum).offset(offset);

    if (result.length > 0) {
      const cardIds = result.map((card) => card.id);

      // Теги
      const cardTagLinks = await db
        .select()
        .from(cardTags)
        .where(inArray(cardTags.cardId, cardIds));
      const tagIdsFromLinks = [...new Set(cardTagLinks.map((link) => link.tagId))];
      const allTags = tagIdsFromLinks.length > 0
        ? await db.select().from(tags).where(inArray(tags.id, tagIdsFromLinks))
        : [];

      const tagsByCard = {};
      for (const link of cardTagLinks) {
        if (!tagsByCard[link.cardId]) tagsByCard[link.cardId] = [];
        const tag = allTags.find((item) => item.id === link.tagId);
        if (tag) tagsByCard[link.cardId].push(tag);
      }

      // DHCP-диапазоны для отображения в таблице
      const rangeCardIds = result
        .filter((card) => card.type === 'dhcp' || card.type === 'dhcp_range')
        .map((card) => card.id);

      const rangesByCard = {};
      if (rangeCardIds.length > 0) {
        const allRanges = await db
          .select()
          .from(cardDhcpRanges)
          .where(inArray(cardDhcpRanges.cardId, rangeCardIds));
        for (const range of allRanges) {
          if (!rangesByCard[range.cardId]) rangesByCard[range.cardId] = [];
          rangesByCard[range.cardId].push(range);
        }
      }

      for (const card of result) {
        card.tags = tagsByCard[card.id] || [];
        if (card.type === 'dhcp' || card.type === 'dhcp_range') {
          card.dhcpRanges = rangesByCard[card.id] || [];
        }
      }
    }

    let countQuery = db.select({ count: sql`count(*)` }).from(cards);
    if (conditions.length > 0) {
      countQuery = countQuery.where(and(...conditions));
    }
    const countResult = await countQuery;
    const totalCount = Number(countResult[0].count);

    return {
      data: result,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total: totalCount,
        totalPages: Math.ceil(totalCount / limitNum),
      },
    };
  } catch (error) {
    console.error('Get cards error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Failed to get cards' });
  }
}

// ==========================================
// GET /api/cards/:id - Одна карточка с доп. данными
// ==========================================
export async function getCardById(request, reply) {
  try {
    const { id } = request.params;
    const [card] = await db.select().from(cards).where(eq(cards.id, Number(id))).limit(1);
    if (!card) {
      return reply.code(404).send({ error: 'Not Found', message: 'Card not found' });
    }

    const relatedData = await loadRelatedData(card);

    const cardTagLinks = await db
      .select({ tagId: cardTags.tagId })
      .from(cardTags)
      .where(eq(cardTags.cardId, Number(id)));

    if (cardTagLinks.length > 0) {
      const tagIds = cardTagLinks.map((link) => link.tagId);
      relatedData.tags = await db.select().from(tags).where(inArray(tags.id, tagIds));
    } else {
      relatedData.tags = [];
    }

    return { ...card, ...relatedData };
  } catch (error) {
    console.error('Get card by id error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Failed to get card' });
  }
}

// ==========================================
// PUT /api/cards/:id - Обновление карточки
// ==========================================
export async function updateCard(request, reply) {
  try {
    const { id } = request.params;
    const data = request.body || {};

    const [existingCard] = await db.select().from(cards).where(eq(cards.id, Number(id))).limit(1);
    if (!existingCard) {
      return reply.code(404).send({ error: 'Not Found', message: 'Card not found' });
    }

    // Тип карточки после создания не меняется.
    const type = existingCard.type;
    data.type = type;

    const validationError = validateCardPayload(data, type);
    if (validationError) {
      return reply.code(400).send({ error: 'Bad Request', message: validationError });
    }

    const cardValues = buildCardValues(data, { includeType: false });

    if (cardValues.ip && cardValues.ip !== existingCard.ip) {
      const { isDuplicate, existingCardId } = await checkIpDuplicate(cardValues.ip, Number(id));
      if (isDuplicate) {
        return reply.code(409).send({
          error: 'Conflict',
          message: `IP-адрес ${cardValues.ip} уже занят другой карточкой (ID: ${existingCardId})`,
        });
      }
    }

    const tagIds = parseTags(data);

    const result = await db.transaction(async (tx) => {
      const [updatedCard] = await tx
        .update(cards)
        .set({ ...cardValues, updatedAt: new Date() })
        .where(eq(cards.id, Number(id)))
        .returning();

      await replaceRelatedData(tx, Number(id), type, data);
      await replaceTags(tx, Number(id), tagIds);

      return updatedCard;
    });

    await db.insert(auditLogs).values({
      userId: request.user.id,
      action: 'update',
      entityType: 'card',
      entityId: Number(id),
      oldValue: existingCard,
      newValue: result,
    });

    const changedFields = Object.keys(cardValues).filter((key) => {
      return JSON.stringify(cardValues[key]) !== JSON.stringify(existingCard[key]);
    });
    await db.insert(cardHistory).values({
      cardId: Number(id),
      userId: request.user.id,
      changedFields,
      oldValues: existingCard,
      newValues: result,
    });

    return result;
  } catch (error) {
    console.error('Update card error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Failed to update card' });
  }
}

// ==========================================
// DELETE /api/cards/:id
// ==========================================
export async function deleteCard(request, reply) {
  try {
    const { id } = request.params;
    const [existingCard] = await db.select().from(cards).where(eq(cards.id, Number(id))).limit(1);
    if (!existingCard) {
      return reply.code(404).send({ error: 'Not Found', message: 'Card not found' });
    }

    await db.delete(cards).where(eq(cards.id, Number(id)));

    await db.insert(auditLogs).values({
      userId: request.user.id,
      action: 'delete',
      entityType: 'card',
      entityId: Number(id),
      oldValue: existingCard,
    });

    return { message: 'Card deleted successfully' };
  } catch (error) {
    console.error('Delete card error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Failed to delete card' });
  }
}

// ==========================================
// POST /api/cards/:id/copy - Копирование карточки
// ==========================================
export async function copyCard(request, reply) {
  try {
    const { id } = request.params;
    const [original] = await db.select().from(cards).where(eq(cards.id, Number(id))).limit(1);
    if (!original) {
      return reply.code(404).send({ error: 'Not Found', message: 'Card not found' });
    }

    const copyValues = buildCardValues(original, { includeType: true });
    copyValues.type = original.type;
    copyValues.isFavorite = false;
    copyValues.dnsName = original.dnsName ? `${original.dnsName} (copy)` : null;
    copyValues.createdBy = request.user.id;

    if (copyValues.ip) {
      const { isDuplicate } = await checkIpDuplicate(copyValues.ip);
      if (isDuplicate) copyValues.ip = null;
    }

    const sourceRelated = await loadRelatedData(original);
    const sourceTags = await db
      .select({ tagId: cardTags.tagId })
      .from(cardTags)
      .where(eq(cardTags.cardId, Number(id)));
    const tagIds = sourceTags.map((link) => link.tagId);

    const [newCard] = await db.transaction(async (tx) => {
      const [created] = await tx.insert(cards).values(copyValues).returning();

      await insertRelatedData(tx, created.id, original.type, sourceRelated);
      await replaceTags(tx, created.id, tagIds);

      return [created];
    });

    await db.insert(auditLogs).values({
      userId: request.user.id,
      action: 'copy',
      entityType: 'card',
      entityId: newCard.id,
      newValue: newCard,
    });

    return reply.code(201).send(newCard);
  } catch (error) {
    console.error('Copy card error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Failed to copy card' });
  }
}

// ==========================================
// POST /api/cards/:id/favorite
// ==========================================
export async function toggleFavorite(request, reply) {
  try {
    const { id } = request.params;

    const [card] = await db.select().from(cards).where(eq(cards.id, Number(id))).limit(1);
    if (!card) {
      return reply.code(404).send({ error: 'Not Found', message: 'Card not found' });
    }

    const newFavoriteState = !card.isFavorite;

    const [updated] = await db.update(cards)
      .set({ isFavorite: newFavoriteState, updatedAt: new Date() })
      .where(eq(cards.id, Number(id)))
      .returning();

    await db.insert(auditLogs).values({
      userId: request.user.id,
      action: 'favorite',
      entityType: 'card',
      entityId: Number(id),
      oldValue: { isFavorite: card.isFavorite },
      newValue: { isFavorite: newFavoriteState },
    });

    return updated;
  } catch (error) {
    console.error('Toggle favorite error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Failed to toggle favorite' });
  }
}

// ==========================================
// GET /api/cards/colors/palette
// ==========================================
export async function getColorPalette(request, reply) {
  return { colors: getAvailableColors() };
}

// ==========================================
// GET /api/cards/:id/history
// ==========================================
export async function getCardHistory(request, reply) {
  try {
    const { id } = request.params;
    const { page = 1, limit = 50 } = request.query;
    const pageNum = Math.max(1, Number(page) || 1);
    const limitNum = Math.max(1, Number(limit) || 50);
    const offset = (pageNum - 1) * limitNum;

    const history = await db.select({
      id: cardHistory.id,
      userId: cardHistory.userId,
      username: users.username,
      changedFields: cardHistory.changedFields,
      oldValues: cardHistory.oldValues,
      newValues: cardHistory.newValues,
      createdAt: cardHistory.createdAt,
    })
      .from(cardHistory)
      .leftJoin(users, eq(cardHistory.userId, users.id))
      .where(eq(cardHistory.cardId, Number(id)))
      .orderBy(desc(cardHistory.createdAt))
      .limit(limitNum)
      .offset(offset);

    const countRes = await db
      .select({ count: sql`count(*)` })
      .from(cardHistory)
      .where(eq(cardHistory.cardId, Number(id)));
    const totalCount = Number(countRes[0].count);

    return {
      data: history,
      pagination: {
        page: pageNum,
        limit: limitNum,
        total: totalCount,
        totalPages: Math.ceil(totalCount / limitNum),
      },
    };
  } catch (error) {
    console.error('Get card history error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Failed to get card history' });
  }
}
