import { exec } from 'child_process';
import { promisify } from 'util';
import { createReadStream, promises as fs } from 'fs';
import path from 'path';
import cron from 'node-cron';

const execAsync = promisify(exec);
const BACKUP_DIR = path.join(process.cwd(), 'backups');

// dir backup garant life
export async function ensureBackupDir() {
  try {
    await fs.mkdir(BACKUP_DIR, { recursive: true });
  } catch (err) {
    console.error('Failed to create backup dir:', err);
    throw new Error('Не удалось создать директорию для бэкапов');
  }
}

// create dump db
export async function performBackup() {
  await ensureBackupDir();
  
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `ipcards_backup_${timestamp}.sql`;
  const filepath = path.join(BACKUP_DIR, filename);

  const { DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD } = process.env;

  // cmd pg_dump
  const command = `PGPASSWORD="${DB_PASSWORD}" pg_dump -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d "${DB_NAME}" -F p -f "${filepath}"`;

  try {
    await execAsync(command);
    await cleanupOldBackups();
    return { success: true, filename, filepath };
  } catch (error) {
    console.error('Backup failed:', error);
    throw new Error(`Ошибка создания бэкапа: ${error.message}`);
  }
}

// del recent backups
export async function cleanupOldBackups() {
  try {
    const files = await fs.readdir(BACKUP_DIR);
    const sqlFiles = files
      .filter(f => f.startsWith('ipcards_backup_') && f.endsWith('.sql'))
      .sort((a, b) => b.localeCompare(a)); // sort backups
    if (sqlFiles.length > 10) {
      const toDelete = sqlFiles.slice(10);
      for (const file of toDelete) {
        await fs.unlink(path.join(BACKUP_DIR, file));
      }
      console.log(`Cleaned up ${toDelete.length} old backups.`);
    }
  } catch (error) {
    console.error('Cleanup old backups failed:', error);
  }
}

// auto run backups 
export function startAutoBackup() {
  cron.schedule('0 2 * * *', async () => {
    console.log('[CRON] Running scheduled backup...');
    try {
      await performBackup();
      console.log('[CRON] Scheduled backup completed successfully.');
    } catch (error) {
      console.error('[CRON] Scheduled backup failed:', error);
    }
  });
  console.log('[CRON] Auto-backup scheduler started (Daily at 02:00)');
}