import { db } from '../config/database.js';
import { auditLogs, users } from '../models/schema.js';
import { eq, desc, and, gte, lte, sql } from 'drizzle-orm';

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