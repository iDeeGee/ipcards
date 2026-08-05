import { performBackup, cleanupOldBackups } from '../services/backupService.js';
import { auditLogs } from '../models/schema.js';
import { db } from '../config/database.js';
import { createReadStream, promises as fs } from 'fs';
import path from 'path';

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