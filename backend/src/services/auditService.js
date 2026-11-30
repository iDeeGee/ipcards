import cron from 'node-cron';
import { db } from '../config/database.js';
import { auditLogs } from '../models/schema.js';
import { lt } from 'drizzle-orm';
import { getSetting } from './settingsService.js';

let cleanupTask = null;
let currentRetention = { enabled: true, days: 90 };

/**
 * Удаляет логи аудита.
 * @param {{ all?: boolean, olderThanDays?: number }} options
 * @returns {Promise<{deleted: number, olderThanDays: number|null, all: boolean}>}
 */
export async function cleanupAuditLogs({ all = false, olderThanDays = null } = {}) {
  if (all) {
    const deleted = await db.delete(auditLogs).returning({ id: auditLogs.id });
    return { deleted: deleted.length, olderThanDays: null, all: true };
  }

  const days = Number(olderThanDays);
  if (!Number.isFinite(days) || days <= 0) {
    throw new Error('Укажите количество дней больше нуля');
  }

  const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const deleted = await db
    .delete(auditLogs)
    .where(lt(auditLogs.createdAt, cutoff))
    .returning({ id: auditLogs.id });

  return { deleted: deleted.length, olderThanDays: days, all: false };
}

// Перепланирование ежедневной автоочистки.
export function applyAuditRetention(retention) {
  if (cleanupTask) {
    cleanupTask.destroy();
    cleanupTask = null;
  }

  currentRetention = {
    enabled: Boolean(retention?.enabled),
    days: Number(retention?.days) > 0 ? Number(retention.days) : 90,
  };

  if (!currentRetention.enabled) {
    console.log('[CRON] Audit auto-cleanup disabled');
    return { ...currentRetention, active: false, nextRun: null };
  }

  cleanupTask = cron.schedule('10 3 * * *', async () => {
    try {
      const result = await cleanupAuditLogs({ olderThanDays: currentRetention.days });
      console.log(`[CRON] Audit cleanup: removed ${result.deleted} logs older than ${currentRetention.days} days`);
    } catch (error) {
      console.error('[CRON] Audit cleanup failed:', error);
    }
  });

  console.log(`[CRON] Audit auto-cleanup started (daily 03:10, ${currentRetention.days} days)`);

  return {
    ...currentRetention,
    active: true,
    nextRun: cleanupTask.getNextRun?.() || null,
  };
}

export async function startAuditCleanup() {
  const retention = await getSetting('auditRetention');
  return applyAuditRetention(retention);
}

export async function getAuditRetention() {
  const retention = await getSetting('auditRetention');
  return {
    ...retention,
    active: Boolean(cleanupTask),
    nextRun: cleanupTask?.getNextRun?.() || null,
  };
}
