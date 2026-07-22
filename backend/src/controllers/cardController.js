import { db } from '../config/database.js';
import { cards, auditLogs, cardHistory } from '../models/schema.js';
import { eq, desc, asc } from 'drizzle-orm';
import { checkIpDuplicate } from '../utils/ipUtils.js';

// ==========================================
// POST /api/cards - Создание карточки
// ==========================================
export async function createCard(request, reply) {
  try {
    const data = request.body;

    // 1. check dup ip
    if (data.ip) {
      const { isDuplicate, existingCardId } = await checkIpDuplicate(data.ip);
      if (isDuplicate) {
        return reply.code(409).send({
          error: 'Conflict',
          message: `IP-адрес ${data.ip} уже занят другой карточкой (ID: ${existingCardId})`,
        });
      }
    }

    // 2. craete card
    const newCard = await db.insert(cards).values({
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

    const createdCard = newCard[0];

    // 3. log
    await db.insert(auditLogs).values({
      userId: request.user.id,
      action: 'create',
      entityType: 'card',
      entityId: createdCard.id,
      newValue: createdCard,
    });

    return reply.code(201).send(createdCard);
  } catch (error) {
    console.error('Create card error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Failed to create card' });
  }
}

// GET /api/cards - get list cards
export async function getCards(request, reply) {
  try {
    const { page = 1, limit = 50, department, location, type, favorite } = request.query;
    const offset = (page - 1) * limit;

    let query = db.select().from(cards);

    // filter apply
    if (department) query = query.where(eq(cards.department, department));    

    // sort cards
    query = query.orderBy(desc(cards.isFavorite), desc(cards.createdAt));
    query = query.limit(Number(limit)).offset(Number(offset));

    const result = await query;
    
    const totalCountQuery = db.select({ count: cards.id }).from(cards);
    const totalCount = (await totalCountQuery).length;

    return {
      data: result,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total: totalCount,
        totalPages: Math.ceil(totalCount / limit),
      },
    };
  } catch (error) {
    console.error('Get cards error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Failed to get cards' });
  }
}

// GET /api/cards/:id - get 1 card
export async function getCardById(request, reply) {
  try {
    const { id } = request.params;
    const card = await db.select().from(cards).where(eq(cards.id, Number(id))).limit(1);

    if (card.length === 0) {
      return reply.code(404).send({ error: 'Not Found', message: 'Card not found' });
    }

    return card[0];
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

    // 1. check card
    const existingCard = await db.select().from(cards).where(eq(cards.id, Number(id))).limit(1);
    if (existingCard.length === 0) {
      return reply.code(404).send({ error: 'Not Found', message: 'Card not found' });
    }

    const oldCard = existingCard[0];

    // 2. check dup ip
    if (data.ip && data.ip !== oldCard.ip) {
      const { isDuplicate, existingCardId } = await checkIpDuplicate(data.ip, Number(id));
      if (isDuplicate) {
        return reply.code(409).send({
          error: 'Conflict',
          message: `IP-адрес ${data.ip} уже занят другой карточкой (ID: ${existingCardId})`,
        });
      }
    }

    // 3. upd
    const updatedCard = await db.update(cards)
      .set({
        ...data,
        updatedAt: new Date(),
      })
      .where(eq(cards.id, Number(id)))
      .returning();

    const result = updatedCard[0];

    // 4. log
    await db.insert(auditLogs).values({
      userId: request.user.id,
      action: 'update',
      entityType: 'card',
      entityId: Number(id),
      oldValue: oldCard,
      newValue: result,
    });

    // 5. rec in history
    const changedFields = Object.keys(data).filter(key => data[key] !== oldCard[key]);
    await db.insert(cardHistory).values({
      cardId: Number(id),
      userId: request.user.id,
      changedFields: changedFields,
      oldValues: oldCard,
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

    const existingCard = await db.select().from(cards).where(eq(cards.id, Number(id))).limit(1);
    if (existingCard.length === 0) {
      return reply.code(404).send({ error: 'Not Found', message: 'Card not found' });
    }

    await db.delete(cards).where(eq(cards.id, Number(id)));

    // log
    await db.insert(auditLogs).values({
      userId: request.user.id,
      action: 'delete',
      entityType: 'card',
      entityId: Number(id),
      oldValue: existingCard[0],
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

    const existingCard = await db.select().from(cards).where(eq(cards.id, Number(id))).limit(1);
    if (existingCard.length === 0) {
      return reply.code(404).send({ error: 'Not Found', message: 'Card not found' });
    }

    const original = existingCard[0];

    // clear ID and mark
    const copyData = {
      ...original,
      id: undefined,
      dnsName: original.dnsName ? `${original.dnsName} (copy)` : null,
      isFavorite: false,
      createdBy: request.user.id,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    // check dup ip in copy card    
    if (copyData.ip) {
      const { isDuplicate } = await checkIpDuplicate(copyData.ip);
      if (isDuplicate) {
        copyData.ip = null; // Если занят, обнуляем IP у копии
      }
    }

    const newCard = await db.insert(cards).values(copyData).returning();

    await db.insert(auditLogs).values({
      userId: request.user.id,
      action: 'copy',
      entityType: 'card',
      entityId: newCard[0].id,
      newValue: newCard[0],
    });

    return reply.code(201).send(newCard[0]);
  } catch (error) {
    console.error('Copy card error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Failed to copy card' });
  }
}