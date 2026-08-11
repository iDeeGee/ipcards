import { db } from '../config/database.js';
import {
  cards, auditLogs, cardHistory,
  cardDhcpRanges, cardApSsids, cardPorts, cardSipLines,
  tags, cardTags, users
} from '../models/schema.js';
import { eq, desc, and, or, like, inArray, sql } from 'drizzle-orm';
import { checkIpDuplicate } from '../utils/ipUtils.js';
import { isValidColor, getAvailableColors } from '../utils/colorPalette.js';


// POST /api/cards - Создание карточки.
export async function createCard(request, reply) {
  try {
    const data = request.body;
    console.log('📥 CREATE CARD DATA:', JSON.stringify(data, null, 2));
    
    //Проверка цвета
    if (data.color && !isValidColor(data.color)) {
      return reply.code(400).send({
        error: 'Bad Request',
        message: `Недопустимый цвет. Используйте один из палитры: ${getAvailableColors().join(', ')}`,
      });
    }
    
    //Проверка на дубликат основного IP.
    if (data.ip) {
      const { isDuplicate, existingCardId } = await checkIpDuplicate(data.ip);
      if (isDuplicate) {
        return reply.code(409).send({
          error: 'Conflict',
          message: `IP-адрес ${data.ip} уже занят другой карточкой (ID: ${existingCardId})`,
        });
      }
    }
    
    //Валидация для коммутаторов/кросс-боксов.
    if ((data.type === 'switch' || data.type === 'crossbox') && data.ports) {
      if (data.ports.length > 48) {
        return reply.code(400).send({ error: 'Bad Request', message: 'Превышен лимит портов. Максимум 48.' });
      }
    }
    
    //Транзакции.
    const result = await db.transaction(async (tx) => {
      const [newCard] = await tx.insert(cards).values({
        type: data.type || 'basic',
        ip: data.ip || null,
        mask: data.mask || null,
        mac: data.mac || null,
        secondaryIps: data.secondaryIps || null,
        excludedIps: data.excludedIps || null,
        dnsName: data.dnsName || null,
        department: data.department || null,
        location: data.location || null,
        comment: data.comment || null,
        color: data.color || null,
        isFavorite: data.isFavorite || false,
        createdBy: request.user.id,
      }).returning();
      
      const cardId = newCard.id;
      console.log('📌 CREATED CARD ID:', cardId, 'TYPE:', newCard.type);
      
      // Лог при старте контейнера и действиях.
      if (data.type === 'dhcp' && data.dhcpRanges && data.dhcpRanges.length > 0) {
        console.log('🔹 Inserting DHCP ranges:', data.dhcpRanges.length);
        await tx.insert(cardDhcpRanges).values(data.dhcpRanges.map(r => ({ ...r, cardId })));
      }
      if (data.type === 'ap' && data.apSsids && data.apSsids.length > 0) {
        console.log('🔹 Inserting AP SSIDs:', data.apSsids.length);
        await tx.insert(cardApSsids).values(data.apSsids.map(s => ({ ...s, cardId })));
      }
      if ((data.type === 'switch' || data.type === 'crossbox') && data.ports && data.ports.length > 0) {
        console.log('🔹 Inserting ports:', data.ports.length);
        await tx.insert(cardPorts).values(data.ports.map(p => ({ ...p, cardId })));
      }
      if (data.type === 'sip' && data.sipLines) {
        console.log('🔹 Inserting SIP lines');
        await tx.insert(cardSipLines).values({ cardId, linesCount: data.sipLines.linesCount });
      }
      
      // Привязка тегов (поддержка обоих форматов: tags и tagIds)
      const tagIds = data.tagIds || data.tags || [];
      if (tagIds && Array.isArray(tagIds) && tagIds.length > 0) {
        console.log('🔹 Inserting tags:', tagIds);
        await tx.insert(cardTags).values(tagIds.map(tagId => ({ cardId, tagId })));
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
    console.error('❌ Create card error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Failed to create card' });
  }
}

// ==========================================
// GET /api/cards - Получение списка карточек (с поиском, фильтрами, пагинацией)
// ==========================================
export async function getCards(request, reply) {
  try {
    console.log('🔍 QUERY PARAMS:', request.query);
    
    const {
      page = 1, limit = 50,
      department, location, type, favorite,
      tagIds, search
    } = request.query;
    
    const offset = (page - 1) * limit;
    let query = db.select().from(cards);
    
    const conditions = [];
    
    // Фильтры
    if (department) conditions.push(eq(cards.department, department));
    if (location) conditions.push(eq(cards.location, location));
    if (type) conditions.push(eq(cards.type, type));
    if (favorite === 'true') conditions.push(eq(cards.isFavorite, true));
    
    // Полнотекстовый поиск по IP, MAC, DNS, комментарию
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
    
    // ==========================================
    // УНИВЕРСАЛЬНАЯ ФИЛЬТРАЦИЯ ПО ТЕГАМ
    // ==========================================
    let tagIdsArray = [];
    
    // Если tagIds передан
    if (tagIds !== undefined && tagIds !== null) {
      console.log('🔍 RAW tagIds:', tagIds, 'TYPE:', typeof tagIds);
      
      // Случай 1: tagIds - это массив
      if (Array.isArray(tagIds)) {
        tagIdsArray = tagIds.map(id => Number(id)).filter(id => !isNaN(id));
      }
      // Случай 2: tagIds - это строка
      else if (typeof tagIds === 'string') {
        // Пробуем разобрать как JSON массив
        try {
          const parsed = JSON.parse(tagIds);
          if (Array.isArray(parsed)) {
            tagIdsArray = parsed.map(id => Number(id)).filter(id => !isNaN(id));
          }
        } catch (e) {
          // Если это не JSON, разбиваем по запятой
          tagIdsArray = tagIds.split(',').map(id => Number(id.trim())).filter(id => !isNaN(id));
        }
      }
      // Случай 3: tagIds - это число
      else if (typeof tagIds === 'number') {
        tagIdsArray = [tagIds];
      }
      // Случай 4: tagIds - это объект (может быть при парсинге query)
      else if (typeof tagIds === 'object') {
        for (const key in tagIds) {
          if (tagIds.hasOwnProperty(key)) {
            const val = tagIds[key];
            if (Array.isArray(val)) {
              tagIdsArray = val.map(id => Number(id)).filter(id => !isNaN(id));
            } else {
              const num = Number(val);
              if (!isNaN(num)) tagIdsArray.push(num);
            }
          }
        }
        tagIdsArray = tagIdsArray.filter(id => !isNaN(id));
      }
    }
    
    // Дополнительная проверка: ищем tagIds[] в query
    if (tagIdsArray.length === 0 && request.query['tagIds[]']) {
      const raw = request.query['tagIds[]'];
      console.log('🔍 RAW tagIds[]:', raw);
      if (Array.isArray(raw)) {
        tagIdsArray = raw.map(id => Number(id)).filter(id => !isNaN(id));
      } else {
        const num = Number(raw);
        if (!isNaN(num)) tagIdsArray = [num];
      }
    }
    
    console.log('🔍 PARSED tagIdsArray:', tagIdsArray);
    
    if (tagIdsArray.length > 0) {
      console.log('🔍 FILTERING BY TAGS:', tagIdsArray);
      const cardsWithTags = await db.select({ cardId: cardTags.cardId })
        .from(cardTags)
        .where(inArray(cardTags.tagId, tagIdsArray));
      const cardIds = [...new Set(cardsWithTags.map(c => c.cardId))];
      console.log('🔍 FOUND CARDS WITH TAGS:', cardIds);
      if (cardIds.length === 0) {
        return { data: [], pagination: { page: Number(page), limit: Number(limit), total: 0, totalPages: 0 } };
      }
      conditions.push(inArray(cards.id, cardIds));
    } else {
      console.log('🔍 No valid tag IDs found, skipping tag filter');
    }
    
    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }
    
    // Сортировка: избранные сверху, затем по дате создания
    query = query.orderBy(desc(cards.isFavorite), desc(cards.createdAt));
    
    // Получаем карточки с пагинацией
    const result = await query.limit(Number(limit)).offset(Number(offset));
    
    // ==========================================
    // ЗАГРУЗКА ТЕГОВ ДЛЯ КАЖДОЙ КАРТОЧКИ
    // ==========================================
    if (result.length > 0) {
      // Получаем все ID карточек
      const cardIds = result.map(c => c.id);
      
      // Получаем все связи карточек с тегами для этих ID
      const cardTagLinks = await db.select()
        .from(cardTags)
        .where(inArray(cardTags.cardId, cardIds));
      
      // Получаем все теги, которые используются
      const tagIdsFromLinks = [...new Set(cardTagLinks.map(link => link.tagId))];
      let allTags = [];
      if (tagIdsFromLinks.length > 0) {
        allTags = await db.select().from(tags).where(inArray(tags.id, tagIdsFromLinks));
      }
      
      // Группируем теги по cardId
      const tagsByCard = {};
      for (const link of cardTagLinks) {
        if (!tagsByCard[link.cardId]) {
          tagsByCard[link.cardId] = [];
        }
        const tag = allTags.find(t => t.id === link.tagId);
        if (tag) {
          tagsByCard[link.cardId].push(tag);
        }
      }
      
      // Добавляем теги к каждой карточке
      for (const card of result) {
        card.tags = tagsByCard[card.id] || [];
      }
    }
    
    // Общее количество для пагинации
    const countQuery = db.select({ count: sql`count(*)` }).from(cards);
    if (conditions.length > 0) {
      const countResult = await countQuery.where(and(...conditions));
      const totalCount = Number(countResult[0].count);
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
    console.error('❌ Get cards error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Failed to get cards' });
  }
}

// ==========================================
// GET /api/cards/:id - Получение одной карточки (с доп. данными и тегами)
// ==========================================
export async function getCardById(request, reply) {
  try {
    const { id } = request.params;
    console.log('🔍 GET CARD ID:', id);
    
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
    
    // Загружаем теги карточки
    const cardTagLinks = await db.select({ tagId: cardTags.tagId })
      .from(cardTags)
      .where(eq(cardTags.cardId, Number(id)));
    
    console.log('🔍 FOUND TAG LINKS:', cardTagLinks.length);
    
    if (cardTagLinks.length > 0) {
      const tagIds = cardTagLinks.map(l => l.tagId);
      const cardTagsList = await db.select().from(tags).where(inArray(tags.id, tagIds));
      relatedData.tags = cardTagsList;
      console.log('🔍 TAGS LOADED:', cardTagsList.map(t => t.name));
    } else {
      relatedData.tags = [];
    }
    
    return { ...card, ...relatedData };
  } catch (error) {
    console.error('❌ Get card by id error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Failed to get card' });
  }
}

// ==========================================
// PUT /api/cards/:id - Обновление карточки (с транзакцией)
// ==========================================
export async function updateCard(request, reply) {
  try {
    const { id } = request.params;
    const data = request.body;
    console.log('📥 UPDATE CARD DATA:', JSON.stringify(data, null, 2));
    
    const [existingCard] = await db.select().from(cards).where(eq(cards.id, Number(id))).limit(1);
    if (!existingCard) {
      return reply.code(404).send({ error: 'Not Found', message: 'Card not found' });
    }
    
    // Проверка цвета
    if (data.color !== undefined && data.color !== null && !isValidColor(data.color)) {
      return reply.code(400).send({
        error: 'Bad Request',
        message: `Недопустимый цвет. Используйте один из палитры: ${getAvailableColors().join(', ')}`,
      });
    }
    
    // Проверка на дубликат IP
    if (data.ip && data.ip !== existingCard.ip) {
      const { isDuplicate, existingCardId } = await checkIpDuplicate(data.ip, Number(id));
      if (isDuplicate) {
        return reply.code(409).send({
          error: 'Conflict',
          message: `IP-адрес ${data.ip} уже занят другой карточкой (ID: ${existingCardId})`,
        });
      }
    }
    
    // Валидация портов
    if ((data.type === 'switch' || data.type === 'crossbox') && data.ports) {
      if (data.ports.length > 48) {
        return reply.code(400).send({ error: 'Bad Request', message: 'Превышен лимит портов. Максимум 48.' });
      }
    }
    
    const result = await db.transaction(async (tx) => {
      // 1. Обновляем основную карточку
      const [updatedCard] = await tx.update(cards)
        .set({ ...data, updatedAt: new Date() })
        .where(eq(cards.id, Number(id)))
        .returning();
      
      const cardId = Number(id);
      console.log('📌 UPDATING CARD TYPE:', updatedCard.type);
      
      // 2. Обработка DHCP диапазонов
      if (updatedCard.type === 'dhcp') {
        console.log('🔹 Processing DHCP ranges');
        await tx.delete(cardDhcpRanges).where(eq(cardDhcpRanges.cardId, cardId));
        if (data.dhcpRanges && data.dhcpRanges.length > 0) {
          console.log('🔹 Inserting DHCP ranges:', data.dhcpRanges.length);
          await tx.insert(cardDhcpRanges).values(data.dhcpRanges.map(r => ({ ...r, cardId })));
        } else {
          console.log('🔹 No DHCP ranges to insert');
        }
      }
      
      // 3. Обработка AP SSID
      if (updatedCard.type === 'ap') {
        console.log('🔹 Processing AP SSIDs');
        await tx.delete(cardApSsids).where(eq(cardApSsids.cardId, cardId));
        if (data.apSsids && data.apSsids.length > 0) {
          console.log('🔹 Inserting AP SSIDs:', data.apSsids.length);
          await tx.insert(cardApSsids).values(data.apSsids.map(s => ({ ...s, cardId })));
        } else {
          console.log('🔹 No AP SSIDs to insert');
        }
      }
      
      // 4. Обработка портов для Switch/Crossbox
      if (updatedCard.type === 'switch' || updatedCard.type === 'crossbox') {
        console.log('🔹 Processing ports');
        await tx.delete(cardPorts).where(eq(cardPorts.cardId, cardId));
        if (data.ports && data.ports.length > 0) {
          console.log('🔹 Inserting ports:', data.ports.length);
          await tx.insert(cardPorts).values(data.ports.map(p => ({ ...p, cardId })));
        } else {
          console.log('🔹 No ports to insert (empty or undefined)');
        }
      }
      
      // 5. Обработка SIP линий
      if (updatedCard.type === 'sip') {
        console.log('🔹 Processing SIP lines');
        await tx.delete(cardSipLines).where(eq(cardSipLines.cardId, cardId));
        if (data.sipLines) {
          console.log('🔹 Inserting SIP lines');
          await tx.insert(cardSipLines).values({ cardId, linesCount: data.sipLines.linesCount });
        } else {
          console.log('🔹 No SIP lines to insert');
        }
      }
      
      // ==========================================
      // 6. ОБНОВЛЕНИЕ ТЕГОВ (ВНУТРИ ТРАНЗАКЦИИ!)
      // ==========================================
      console.log('🔍 CHECKING TAGS: data.tags =', data.tags, 'data.tagIds =', data.tagIds);
      const tagIds = data.tagIds || data.tags || [];
      
      // Удаляем старые теги
      await tx.delete(cardTags).where(eq(cardTags.cardId, cardId));
      
      // Добавляем новые теги
      if (Array.isArray(tagIds) && tagIds.length > 0) {
        console.log('🔹 Inserting tags:', tagIds.length, 'tags:', tagIds);
        await tx.insert(cardTags).values(tagIds.map(tagId => ({ cardId, tagId })));
      } else {
        console.log('🔹 No tags to insert (cleared or empty)');
      }
      
      // 7. Возвращаем обновлённую карточку
      return updatedCard;
    });
    
    // Логирование в аудит (вне транзакции)
    await db.insert(auditLogs).values({
      userId: request.user.id,
      action: 'update',
      entityType: 'card',
      entityId: Number(id),
      oldValue: existingCard,
      newValue: result,
    });
    
    // Сохранение истории изменений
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
    console.error('❌ Update card error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Failed to update card' });
  }
}

// ==========================================
// DELETE /api/cards/:id - Удаление карточки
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
    console.error('❌ Delete card error:', error);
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
    console.error('❌ Copy card error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Failed to copy card' });
  }
}

// ==========================================
// POST /api/cards/:id/favorite - Переключение избранного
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
    console.error('❌ Toggle favorite error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Failed to toggle favorite' });
  }
}

// ==========================================
// GET /api/cards/colors/palette - Получить палитру цветов
// ==========================================
export async function getColorPalette(request, reply) {
  return { colors: getAvailableColors() };
}

// ==========================================
// GET /api/cards/:id/history - История изменений карточки
// ==========================================
export async function getCardHistory(request, reply) {
  try {
    const { id } = request.params;
    const { page = 1, limit = 50 } = request.query;
    const offset = (page - 1) * limit;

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
    .limit(Number(limit))
    .offset(Number(offset));

    const countRes = await db.select({ count: sql`count(*)` })
      .from(cardHistory)
      .where(eq(cardHistory.cardId, Number(id)));
    const totalCount = Number(countRes[0].count);

    return {
      data: history,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total: totalCount,
        totalPages: Math.ceil(totalCount / limit),
      },
    };
  } catch (error) {
    console.error('❌ Get card history error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Failed to get card history' });
  }
}