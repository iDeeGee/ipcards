import { db } from '../config/database.js';
import { cards, auditLogs, cardTags, tags } from '../models/schema.js';
import { eq, and, like, inArray } from 'drizzle-orm';
import ExcelJS from 'exceljs';
import { parse } from 'csv-parse/sync';
import { checkIpDuplicate } from '../utils/ipUtils.js';
import { buildCardsPdf } from '../utils/pdfExport.js';
import { CARD_TYPES, sanitizeCustomFields } from '../utils/cardPayload.js';


// GET /api/cards/export
export async function exportCards(request, reply) {
  try {
    const { format = 'json', department, location, type, favorite } = request.query;
    
    // 1. request + filter
    let query = db.select().from(cards);
    const conditions = [];
    if (department) conditions.push(eq(cards.department, department));
    if (location) conditions.push(eq(cards.location, location));
    if (type) conditions.push(eq(cards.type, type));
    if (favorite === 'true') conditions.push(eq(cards.isFavorite, true));
    
    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }
    
    const data = await query;

    // 2. format output
    if (format === 'json') {
      reply.header('Content-Type', 'application/json');
      reply.header('Content-Disposition', 'attachment; filename="ipcards_export.json"');
      return data;
    }

    if (format === 'pdf') {
      // Для PDF нужны теги — подгружаем одним запросом.
      if (data.length > 0) {
        const ids = data.map((card) => card.id);
        const links = await db.select().from(cardTags).where(inArray(cardTags.cardId, ids));
        const tagIds = [...new Set(links.map((link) => link.tagId))];
        const allTags = tagIds.length > 0
          ? await db.select().from(tags).where(inArray(tags.id, tagIds))
          : [];
        const tagMap = new Map(allTags.map((tag) => [tag.id, tag]));

        for (const card of data) {
          card.tags = links
            .filter((link) => link.cardId === card.id)
            .map((link) => tagMap.get(link.tagId))
            .filter(Boolean);
        }
      }

      const buffer = await buildCardsPdf(data);
      reply.header('Content-Type', 'application/pdf');
      reply.header('Content-Disposition', 'attachment; filename="ipcards_export.pdf"');
      return buffer;
    }

    if (format === 'csv') {
      const csvRows = [
        ['ID', 'Тип', 'IP', 'Маска', 'MAC', 'Имя устройства', 'Отдел', 'Местоположение', 'Комментарий', 'Цвет', 'Избранное']
      ];
      for (const card of data) {
        csvRows.push([
          card.id,
          card.type,
          card.ip || '',
          card.mask || '',
          card.mac || '',
          card.dnsName || '',
          card.department || '',
          card.location || '',
          (card.comment || '').replace(/"/g, '""'),
          card.color || '',
          card.isFavorite ? 'Да' : 'Нет'
        ]);
      }
      const csvContent = csvRows.map(row => row.map(cell => `"${cell}"`).join(',')).join('\r\n');
      
      reply.header('Content-Type', 'text/csv; charset=utf-8');
      reply.header('Content-Disposition', 'attachment; filename="ipcards_export.csv"');      
      return '\uFEFF' + csvContent;
    }

    if (format === 'xls' || format === 'xlsx') {
      const workbook = new ExcelJS.Workbook();
      const worksheet = workbook.addWorksheet('Карточки');
      
      worksheet.columns = [
        { header: 'ID', key: 'id', width: 10 },
        { header: 'Тип', key: 'type', width: 15 },
        { header: 'IP', key: 'ip', width: 15 },
        { header: 'Маска', key: 'mask', width: 15 },
        { header: 'MAC', key: 'mac', width: 20 },
        { header: 'Имя устройства', key: 'dnsName', width: 25 },
        { header: 'Отдел', key: 'department', width: 20 },
        { header: 'Местоположение', key: 'location', width: 25 },
        { header: 'Комментарий', key: 'comment', width: 40 },
        { header: 'Цвет', key: 'color', width: 10 },
        { header: 'Избранное', key: 'isFavorite', width: 10 }
      ];
      
      worksheet.addRows(data.map(card => ({
        ...card,
        isFavorite: card.isFavorite ? 'Да' : 'Нет'
      })));
      
      reply.header('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      reply.header('Content-Disposition', 'attachment; filename="ipcards_export.xlsx"');
      return await workbook.xlsx.writeBuffer();
    }

    return reply.code(400).send({ error: 'Bad Request', message: 'Неподдерживаемый формат. Используйте json, csv или xlsx' });
  } catch (error) {
    console.error('Export error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Failed to export cards' });
  }
}


// POST /api/cards/import
export async function importCards(request, reply) {
  try {
    // multipart-request
    const data = await request.file();
    if (!data) {
      return reply.code(400).send({ error: 'Bad Request', message: 'Файл не загружен' });
    }

    const filename = data.filename.toLowerCase();
    let importedCount = 0;
    let skippedCount = 0;
    const errors = [];

    // processing 1 rec
    const processItem = async (item, rowNum) => {
      const type = (item.type || 'basic').toLowerCase();
      if (!CARD_TYPES.includes(type)) {
        return { success: false, error: 'Неверный тип карточки' };
      }
      item.type = type;
      
      // check dup ip
      if (item.ip) {
        const { isDuplicate, existingCardId } = await checkIpDuplicate(item.ip);
        if (isDuplicate) {
          return { success: false, error: `IP ${item.ip} уже занят (ID: ${existingCardId})` };
        }
      }
      
      // check dup MAC
      if (item.mac) {
        const existingMac = await db.select({ id: cards.id }).from(cards).where(eq(cards.mac, item.mac)).limit(1);
        if (existingMac.length > 0) {
          return { success: false, error: `MAC ${item.mac} уже существует` };
        }
      }

      try {
        await db.insert(cards).values({
          type: item.type,
          ip: item.ip || null,
          mask: item.mask || null,
          mac: item.mac || null,
          dnsName: item.dnsName || null,
          department: item.department || null,
          location: item.location || null,
          comment: item.comment || null,
          color: item.color || null,
          customFields: Array.isArray(item.customFields) ? sanitizeCustomFields(item.customFields) : null,
          isFavorite: item.isFavorite === true || item.isFavorite === 'Да' || item.isFavorite === 'true',
          createdBy: request.user.id,
        });
        return { success: true };
      } catch (e) {
        return { success: false, error: e.message };
      }
    };

    // 3. processing format file
    if (filename.endsWith('.json')) {
      const buffer = await data.toBuffer();
      let jsonData;
      try {
        jsonData = JSON.parse(buffer.toString('utf8'));
      } catch (e) {
        return reply.code(400).send({ error: 'Bad Request', message: 'Невалидный JSON файл' });
      }
      
      if (!Array.isArray(jsonData)) jsonData = [jsonData];
      
      for (let i = 0; i < jsonData.length; i++) {
        const result = await processItem(jsonData[i], i + 1);
        if (result.success) importedCount++;
        else {
          skippedCount++;
          errors.push({ row: i + 1, identifier: jsonData[i].dnsName || jsonData[i].ip || 'Unknown', reason: result.error });
        }
      }
    } 
    else if (filename.endsWith('.csv')) {
      const buffer = await data.toBuffer();
      let records;
      try {
        records = parse(buffer.toString('utf8'), {
          columns: true,
          skip_empty_lines: true,
          trim: true
        });
      } catch (e) {
        return reply.code(400).send({ error: 'Bad Request', message: 'Невалидный CSV файл' });
      }
      
      let rowNum = 1;
      for (const row of records) {
        rowNum++;
        const item = {
          type: (row['Тип'] || row['type'] || 'basic').toLowerCase(),
          ip: row['IP'] || row['ip'] || null,
          mask: row['Маска'] || row['mask'] || null,
          mac: row['MAC'] || row['mac'] || null,
          dnsName: row['Имя устройства'] || row['DNS Имя'] || row['dnsName'] || null,
          department: row['Отдел'] || row['department'] || null,
          location: row['Местоположение'] || row['location'] || null,
          comment: row['Комментарий'] || row['comment'] || null,
          color: row['Цвет'] || row['color'] || null,
          isFavorite: row['Избранное'] || row['isFavorite'] || false
        };
        
        const result = await processItem(item, rowNum);
        if (result.success) importedCount++;
        else {
          skippedCount++;
          errors.push({ row: rowNum, identifier: item.dnsName || item.ip || 'Unknown', reason: result.error });
        }
      }
    } 
    else {
      return reply.code(400).send({ error: 'Bad Request', message: 'Неподдерживаемый формат файла. Используйте .csv или .json' });
    }

    // 4. log
    await db.insert(auditLogs).values({
      userId: request.user.id,
      action: 'import',
      entityType: 'card',
      newValue: { importedCount, skippedCount, filename: data.filename }
    });

    return {
      message: 'Импорт завершён',
      importedCount,
      skippedCount,
      errors: errors.slice(0, 100)
    };
  } catch (error) {
    console.error('Import error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Failed to import cards' });
  }
}