import { db } from '../config/database.js';
import { auditLogs, users } from '../models/schema.js';
import { eq, desc, and, gte, lte, sql } from 'drizzle-orm';
import {
  cleanupAuditLogs,
  getAuditRetention,
  applyAuditRetention,
} from '../services/auditService.js';
import { setSetting } from '../services/settingsService.js';

// GET /api/audit-logs (only admin)
export async function getAuditLogs(request, reply) {
  try {
    const { page = 1, limit = 50, userId, action, entityType, dateFrom, dateTo } = request.query;
    const offset = (page - 1) * limit;

    const conditions = [];
    if (userId) conditions.push(eq(auditLogs.userId, Number(userId)));
    if (action) conditions.push(eq(auditLogs.action, action));
    if (entityType) conditions.push(eq(auditLogs.entityType, entityType));
    if (dateFrom) conditions.push(gte(auditLogs.createdAt, new Date(dateFrom)));
    if (dateTo) conditions.push(lte(auditLogs.createdAt, new Date(dateTo)));

    // JOIN get name user
    let query = db.select({
      id: auditLogs.id,
      userId: auditLogs.userId,
      username: users.username,
      action: auditLogs.action,
      entityType: auditLogs.entityType,
      entityId: auditLogs.entityId,
      oldValue: auditLogs.oldValue,
      newValue: auditLogs.newValue,
      createdAt: auditLogs.createdAt,
    })
    .from(auditLogs)
    .leftJoin(users, eq(auditLogs.userId, users.id));

    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }

    query = query.orderBy(desc(auditLogs.createdAt)).limit(Number(limit)).offset(Number(offset));
    const logs = await query;

    
    let countQuery = db.select({ count: sql`count(*)` }).from(auditLogs);
    if (conditions.length > 0) {
      countQuery = countQuery.where(and(...conditions));
    }
    const countRes = await countQuery;
    const totalCount = Number(countRes[0].count);

    return {
      data: logs,
      pagination: {
        page: Number(page),
        limit: Number(limit),
        total: totalCount,
        totalPages: Math.ceil(totalCount / limit),
      },
    };
  } catch (error) {
    console.error('Get audit logs error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Failed to get audit logs' });
  }
}

// DELETE /api/audit-logs - очистка журнала (все или старше N дней)
export async function deleteAuditLogs(request, reply) {
  try {
    const { all, olderThanDays } = request.query;
    const deleteAll = all === 'true' || all === '1';

    const result = await cleanupAuditLogs({
      all: deleteAll,
      olderThanDays: deleteAll ? null : Number(olderThanDays),
    });

    // Фиксируем само действие очистки.
    await db.insert(auditLogs).values({
      userId: request.user.id,
      action: 'delete_audit',
      entityType: 'system',
      newValue: { deleted: result.deleted, all: result.all, olderThanDays: result.olderThanDays },
    });

    return {
      message: 'Журнал аудита очищен',
      deleted: result.deleted,
      all: result.all,
      olderThanDays: result.olderThanDays,
    };
  } catch (error) {
    console.error('Delete audit logs error:', error);
    return reply.code(400).send({ error: 'Bad Request', message: error.message });
  }
}

// GET /api/audit-logs/retention - настройки автоочистки
export async function getRetention(request, reply) {
  try {
    return await getAuditRetention();
  } catch (error) {
    console.error('Get audit retention error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Не удалось получить настройки' });
  }
}

// PUT /api/audit-logs/retention - изменить автоочистку
export async function updateRetention(request, reply) {
  try {
    const { enabled, days } = request.body || {};
    const daysNum = Number(days);

    if (days !== undefined && (!Number.isFinite(daysNum) || daysNum <= 0)) {
      return reply.code(400).send({ error: 'Bad Request', message: 'Количество дней должно быть больше нуля' });
    }

    const retention = {
      enabled: Boolean(enabled),
      days: Number.isFinite(daysNum) && daysNum > 0 ? daysNum : 90,
    };

    await setSetting('auditRetention', retention);
    applyAuditRetention(retention);

    await db.insert(auditLogs).values({
      userId: request.user.id,
      action: 'update_audit_retention',
      entityType: 'system',
      newValue: retention,
    });

    return await getAuditRetention();
  } catch (error) {
    console.error('Update audit retention error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: error.message });
  }
}