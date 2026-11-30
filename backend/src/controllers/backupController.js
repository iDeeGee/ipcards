import {
  performBackup,
  restoreBackup as restoreBackupFile,
  getBackupSchedule,
  applyBackupSchedule,
} from '../services/backupService.js';
import { setSetting } from '../services/settingsService.js';
import { auditLogs } from '../models/schema.js';
import { db } from '../config/database.js';
import { createReadStream, promises as fs } from 'fs';
import path from 'path';
import cron from 'node-cron';

const BACKUP_DIR = path.join(process.cwd(), 'backups');


// POST /api/backups - manual create backup
export async function createBackup(request, reply) {
  try {
    const result = await performBackup();
    
    await db.insert(auditLogs).values({
      userId: request.user.id,
      action: 'backup',
      entityType: 'system',
      newValue: { filename: result.filename }
    });
    
    return reply.code(201).send({ 
      message: 'Бэкап успешно создан', 
      filename: result.filename 
    });
  } catch (error) {
    console.error('Create backup error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: error.message });
  }
}

// GET /api/backups - list available backups
export async function listBackups(request, reply) {
  try {
    await fs.mkdir(BACKUP_DIR, { recursive: true });
    const files = await fs.readdir(BACKUP_DIR);
    const backups = files
      .filter(f => f.startsWith('ipcards_backup_') && f.endsWith('.sql'))
      .sort((a, b) => b.localeCompare(a));
    
    const backupDetails = await Promise.all(backups.map(async (filename) => {
      const stats = await fs.stat(path.join(BACKUP_DIR, filename));
      return {
        filename,
        size: stats.size,
        createdAt: stats.birthtime
      };
    }));
    
    return backupDetails;
  } catch (error) {
    console.error('List backups error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Не удалось получить список бэкапов' });
  }
}

// GET /api/backups/:filename/download - download backup
export async function downloadBackup(request, reply) {
  try {
    const { filename } = request.params;
    
    // validation file name 
    if (!filename.match(/^ipcards_backup_.*\.sql$/)) {
      return reply.code(400).send({ error: 'Bad Request', message: 'Недопустимое имя файла' });
    }
    
    const filepath = path.join(BACKUP_DIR, filename);
    await fs.access(filepath);
    
    const fileStream = createReadStream(filepath);
    
    reply.type('application/sql')
         .header('Content-Disposition', `attachment; filename="${filename}"`);
         
    return reply.send(fileStream);
  } catch (error) {
    return reply.code(404).send({ error: 'Not Found', message: 'Файл бэкапа не найден' });
  }
}

// GET /api/backups/schedule - текущее расписание автобэкапа
export async function getSchedule(request, reply) {
  try {
    return await getBackupSchedule();
  } catch (error) {
    console.error('Get backup schedule error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Не удалось получить расписание' });
  }
}

// PUT /api/backups/schedule - изменить расписание автобэкапа
export async function updateSchedule(request, reply) {
  try {
    const { enabled, cron: expression } = request.body || {};

    if (typeof expression !== 'string' || !cron.validate(expression.trim())) {
      return reply.code(400).send({
        error: 'Bad Request',
        message: 'Некорректное cron-выражение. Пример: 0 2 * * * (ежедневно в 02:00)',
      });
    }

    const schedule = { enabled: Boolean(enabled), cron: expression.trim() };
    await setSetting('backupSchedule', schedule);
    applyBackupSchedule(schedule);

    await db.insert(auditLogs).values({
      userId: request.user.id,
      action: 'update_backup_schedule',
      entityType: 'system',
      newValue: schedule,
    });

    return await getBackupSchedule();
  } catch (error) {
    console.error('Update backup schedule error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: error.message });
  }
}

// POST /api/backups/:filename/restore - восстановление из бэкапа
export async function restoreBackup(request, reply) {
  try {
    const { filename } = request.params;

    if (!filename.match(/^ipcards_backup_.*\.sql$/)) {
      return reply.code(400).send({ error: 'Bad Request', message: 'Недопустимое имя файла' });
    }

    const result = await restoreBackupFile(filename);

    await db.insert(auditLogs).values({
      userId: request.user.id,
      action: 'restore_backup',
      entityType: 'system',
      newValue: { filename, safetyBackup: result.safetyBackup },
    });

    return {
      message: 'База данных восстановлена из бэкапа',
      filename,
      safetyBackup: result.safetyBackup,
    };
  } catch (error) {
    console.error('Restore backup error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: error.message });
  }
}

// DELETE /api/backups/:filename - del backup
export async function deleteBackup(request, reply) {
  try {
    const { filename } = request.params;
    
    if (!filename.match(/^ipcards_backup_.*\.sql$/)) {
      return reply.code(400).send({ error: 'Bad Request', message: 'Недопустимое имя файла' });
    }
    
    const filepath = path.join(BACKUP_DIR, filename);
    await fs.unlink(filepath);
    
    await db.insert(auditLogs).values({
      userId: request.user.id,
      action: 'delete_backup',
      entityType: 'system',
      oldValue: { filename }
    });
    
    return { message: 'Бэкап успешно удалён' };
  } catch (error) {
    return reply.code(404).send({ error: 'Not Found', message: 'Файл бэкапа не найден' });
  }
}