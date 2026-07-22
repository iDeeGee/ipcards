import { db } from '../config/database.js';
import {
  cards, auditLogs, cardHistory,
  cardDhcpRanges, cardApSsids, cardPorts, cardSipLines,
  tags, cardTags
} from '../models/schema.js';
import { eq, desc, and, or, like, inArray, sql } from 'drizzle-orm';
import { checkIpDuplicate } from '../utils/ipUtils.js';
import { isValidColor, getAvailableColors } from '../utils/colorPalette.js';


// POST /api/cards - create cards

export async function createCard(request, reply) {
  try {
    const data = request.body;
    
    // 1. Проверка цвета
    if (data.color && !isValidColor(data.color)) {
      return reply.code(400).send({
        error: 'Bad Request',
        message: `Недопустимый цвет. Используйте один из палитры: ${getAvailableColors().join(', ')}`,
      });
    }
    
    // 2. check dup main ip
    if (data.ip) {
      const { isDuplicate, existingCardId } = await checkIpDuplicate(data.ip);
      if (isDuplicate) {
        return reply.code(409).send({
          error: 'Conflict',
          message: `IP-адрес ${data.ip} уже занят другой карточкой (ID: ${existingCardId})`,
        });
      }
    }
    
    // 3. validate switch/cross
    if ((data.type === 'switch' || data.type === 'crossbox') && data.ports) {
      if (data.ports.length > 48) {
        return reply.code(400).send({ error: 'Bad Request', message: 'Превышен лимит портов. Максимум 48.' });
      }
    }
    
    // 4. trans
    const result = await db.transaction(async (tx) => {
      const [newCard] = await tx.insert(cards).values({
        type: data.type || 'basic',
        ip: data.ip || null,
        mask: data.mask || null,
        mac: data.mac || null,
        secondaryIps: data.secondaryIps || null,
        dnsName: data.dnsName || null,
        department: data.department || null,
        location: data.location || null,
        comment: data.comment || null,
        color: data.color || null,
        isFavorite: data.isFavorite || false,
        createdBy: request.user.id,
      }).returning();
      
      const cardId = newCard.id;
      
      // spec data
      if (data.type === 'dhcp' && data.dhcpRanges?.length > 0) {
        await tx.insert(cardDhcpRanges).values(data.dhcpRanges.map(r => ({ ...r, cardId })));
      }
      if (data.type === 'ap' && data.apSsids?.length > 0) {
        await tx.insert(cardApSsids).values(data.apSsids.map(s => ({ ...s, cardId })));
      }
      if ((data.type === 'switch' || data.type === 'crossbox') && data.ports?.length > 0) {
        await tx.insert(cardPorts).values(data.ports.map(p => ({ ...p, cardId })));
      }
      if (data.type === 'sip' && data.sipLines) {
        await tx.insert(cardSipLines).values({ cardId, linesCount: data.sipLines.linesCount });
      }
      
      // links tag
      if (data.tagIds && Array.isArray(data.tagIds) && data.tagIds.length > 0) {
        await tx.insert(cardTags).values(data.tagIds.map(tagId => ({ cardId, tagId })));
      }
      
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

// GET /api/cards - get list cards
export async function getCards(request, reply) {
  try {
    const {
      page = 1, limit = 50,
      department, location, type, favorite,
      tagIds, search
    } = request.query;
    
    const offset = (page - 1) * limit;
    let query = db.select().from(cards);
    
    const conditions = [];
    
    // filters
    if (department) conditions.push(eq(cards.department, department));
    if (location) conditions.push(eq(cards.location, location));
    if (type) conditions.push(eq(cards.type, type));
    if (favorite === 'true') conditions.push(eq(cards.isFavorite, true));
    
    // search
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
    
    // tag filter
    if (tagIds) {
      const tagIdsArray = Array.isArray(tagIds) ? tagIds : [tagIds];
      if (tagIdsArray.length > 0) {
        const cardsWithTags = await db.select({ cardId: cardTags.cardId })
          .from(cardTags)
          .where(inArray(cardTags.tagId, tagIdsArray.map(Number)));
        const cardIds = [...new Set(cardsWithTags.map(c => c.cardId))];
        if (cardIds.length === 0) {
          return { data: [], pagination: { page: Number(page), limit: Number(limit), total: 0, totalPages: 0 } };
        }
        conditions.push(inArray(cards.id, cardIds));
      }
    }
    
    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }
    
    // sort
    query = query.orderBy(desc(cards.isFavorite), desc(cards.createdAt));
        
    const countQuery = db.select({ count: sql`count(*)` }).from(cards);
    if (conditions.length > 0) {
      const countResult = await countQuery.where(and(...conditions));
      const totalCount = Number(countResult[0].count);
      const result = await query.limit(Number(limit)).offset(Number(offset));
      return {
        data: result,
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total: totalCount,
          totalPages: Math.ceil(totalCount / limit),
        },
      };
    } else {
      const countResult = await countQuery;
      const totalCount = Number(countResult[0].count);
      const result = await query.limit(Number(limit)).offset(Number(offset));
      return {
        data: result,
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total: totalCount,
          totalPages: Math.ceil(totalCount / limit),
        },
      };
    }
  } catch (error) {
    console.error('Get cards error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Failed to get cards' });
  }
}

// GET /api/cards/:id - get 1 card
export async function getCardById(request, reply) {
  try {
    const { id } = request.params;
    const [card] = await db.select().from(cards).where(eq(cards.id, Number(id))).limit(1);
    if (!card) {
      return reply.code(404).send({ error: 'Not Found', message: 'Card not found' });
    }
    
    let relatedData = {};
    
    if (card.type === 'dhcp') {
      relatedData.dhcpRanges = await db.select().from(cardDhcpRanges).where(eq(cardDhcpRanges.cardId, Number(id)));
    } else if (card.type === 'ap') {
      relatedData.apSsids = await db.select().from(cardApSsids).where(eq(cardApSsids.cardId, Number(id)));
    } else if (card.type === 'switch' || card.type === 'crossbox') {
      relatedData.ports = await db.select().from(cardPorts).where(eq(cardPorts.cardId, Number(id))).orderBy(cardPorts.portNumber);
    } else if (card.type === 'sip') {
      const sip = await db.select().from(cardSipLines).where(eq(cardSipLines.cardId, Number(id))).limit(1);
      relatedData.sipLines = sip[0] || null;
    }
    
    // tag card
    const cardTagLinks = await db.select({ tagId: cardTags.tagId })
      .from(cardTags)
      .where(eq(cardTags.cardId, Number(id)));
    
    if (cardTagLinks.length > 0) {
      const tagIds = cardTagLinks.map(l => l.tagId);
      const cardTagsList = await db.select().from(tags).where(inArray(tags.id, tagIds));
      relatedData.tags = cardTagsList;
    } else {
      relatedData.tags = [];
    }
    
    return { ...card, ...relatedData };
  } catch (error) {
    console.error('Get card by id error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Failed to get card' });
  }
}

// PUT /api/cards/:id - upd card
export async function updateCard(request, reply) {
  try {
    const { id } = request.params;
    const data = request.body;
    
    const [existingCard] = await db.select().from(cards).where(eq(cards.id, Number(id))).limit(1);
    if (!existingCard) {
      return reply.code(404).send({ error: 'Not Found', message: 'Card not found' });
    }
    
    // check color 
    if (data.color !== undefined && data.color !== null && !isValidColor(data.color)) {
      return reply.code(400).send({
        error: 'Bad Request',
        message: `Недопустимый цвет. Используйте один из палитры: ${getAvailableColors().join(', ')}`,
      });
    }
    
    // check dup ip cards
    if (data.ip && data.ip !== existingCard.ip) {
      const { isDuplicate, existingCardId } = await checkIpDuplicate(data.ip, Number(id));
      if (isDuplicate) {
        return reply.code(409).send({
          error: 'Conflict',
          message: `IP-адрес ${data.ip} уже занят другой карточкой (ID: ${existingCardId})`,
        });
      }
    }
    
    // validate ports
    if ((data.type === 'switch' || data.type === 'crossbox') && data.ports) {
      if (data.ports.length > 48) {
        return reply.code(400).send({ error: 'Bad Request', message: 'Превышен лимит портов. Максимум 48.' });
      }
    }
    
    const result = await db.transaction(async (tx) => {
      const [updatedCard] = await tx.update(cards)
        .set({ ...data, updatedAt: new Date() })
        .where(eq(cards.id, Number(id)))
        .returning();
      
      const cardId = Number(id);
      
      // upd spec data
      if (updatedCard.type === 'dhcp') {
        await tx.delete(cardDhcpRanges).where(eq(cardDhcpRanges.cardId, cardId));
        if (data.dhcpRanges) await tx.insert(cardDhcpRanges).values(data.dhcpRanges.map(r => ({ ...r, cardId })));
      }
      if (updatedCard.type === 'ap') {
        await tx.delete(cardApSsids).where(eq(cardApSsids.cardId, cardId));
        if (data.apSsids) await tx.insert(cardApSsids).values(data.apSsids.map(s => ({ ...s, cardId })));
      }
      if (updatedCard.type === 'switch' || updatedCard.type === 'crossbox') {
        await tx.delete(cardPorts).where(eq(cardPorts.cardId, cardId));
        if (data.ports) await tx.insert(cardPorts).values(data.ports.map(p => ({ ...p, cardId })));
      }
      if (updatedCard.type === 'sip') {
        await tx.delete(cardSipLines).where(eq(cardSipLines.cardId, cardId));
        if (data.sipLines) await tx.insert(cardSipLines).values({ cardId, linesCount: data.sipLines.linesCount });
      }
      
      // upd tag
      if (data.tagIds !== undefined) {
        await tx.delete(cardTags).where(eq(cardTags.cardId, cardId));
        if (Array.isArray(data.tagIds) && data.tagIds.length > 0) {
          await tx.insert(cardTags).values(data.tagIds.map(tagId => ({ cardId, tagId })));
        }
      }
      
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
    
    const changedFields = Object.keys(data).filter(key => JSON.stringify(data[key]) !== JSON.stringify(existingCard[key]));
    await db.insert(cardHistory).values({
      cardId: Number(id),
      userId: request.user.id,
      changedFields: changedFields,
      oldValues: existingCard,
      newValues: result,
    });
    
    return result;
  } catch (error) {
    console.error('Update card error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Failed to update card' });
  }
}

// DELETE /api/cards/:id - del card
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

// POST /api/cards/:id/copy - copy card
export async function copyCard(request, reply) {
  try {
    const { id } = request.params;
    const [original] = await db.select().from(cards).where(eq(cards.id, Number(id))).limit(1);
    if (!original) {
      return reply.code(404).send({ error: 'Not Found', message: 'Card not found' });
    }
    
    const copyData = {
      ...original,
      id: undefined,
      dnsName: original.dnsName ? `${original.dnsName} (copy)` : null,
      isFavorite: false,
      createdBy: request.user.id,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    
    if (copyData.ip) {
      const { isDuplicate } = await checkIpDuplicate(copyData.ip);
      if (isDuplicate) copyData.ip = null;
    }
    
    const [newCard] = await db.insert(cards).values(copyData).returning();
    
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

// POST /api/cards/:id/favorite - switch favorite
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

// GET /api/cards/colors/palette 
export async function getColorPalette(request, reply) {
  return { colors: getAvailableColors() };
}