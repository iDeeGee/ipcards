import { exec } from 'child_process';
import { promisify } from 'util';
import { createReadStream, promises as fs } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import cron from 'node-cron';
import { getSetting, getAllSettings } from './settingsService.js';

const execAsync = promisify(exec);
const BACKUP_DIR = path.join(process.cwd(), 'backups');
const MODULE_DIR = path.dirname(fileURLToPath(import.meta.url));
const UPGRADE_SQL_PATH = path.join(MODULE_DIR, '..', 'db', 'upgrade.sql');

let backupTask = null;
let currentSchedule = { enabled: true, cron: '0 2 * * *' };

// Каталог бэкапов должен существовать.
export async function ensureBackupDir() {
  try {
    await fs.mkdir(BACKUP_DIR, { recursive: true });
  } catch (error) {
    console.error('Failed to create backup dir:', error);
    throw new Error('Не удалось создать директорию для бэкапов');
  }
}

// Создание дампа БД через pg_dump.
export async function performBackup() {
  await ensureBackupDir();

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `ipcards_backup_${timestamp}.sql`;
  const filepath = path.join(BACKUP_DIR, filename);

  const { DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD } = process.env;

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

// Удаление старых бэкапов (храним последние 10).
export async function cleanupOldBackups(retention = 10) {
  try {
    const files = await fs.readdir(BACKUP_DIR);
    const sqlFiles = files
      .filter((file) => file.startsWith('ipcards_backup_') && file.endsWith('.sql'))
      .sort((a, b) => b.localeCompare(a));
    if (sqlFiles.length > retention) {
      const toDelete = sqlFiles.slice(retention);
      for (const file of toDelete) {
        await fs.unlink(path.join(BACKUP_DIR, file));
      }
      console.log(`Cleaned up ${toDelete.length} old backups.`);
    }
  } catch (error) {
    console.error('Cleanup old backups failed:', error);
  }
}

// Планирование (перепланирование) автоматического бэкапа.
export function applyBackupSchedule(schedule) {
  const next = {
    enabled: Boolean(schedule?.enabled),
    cron: typeof schedule?.cron === 'string' ? schedule.cron.trim() : '0 2 * * *',
  };

  if (backupTask) {
    backupTask.destroy();
    backupTask = null;
  }

  if (!next.enabled) {
    currentSchedule = next;
    console.log('[CRON] Auto-backup disabled');
    return { ...next, active: false, nextRun: null };
  }

  if (!cron.validate(next.cron)) {
    throw new Error(`Некорректное cron-выражение: ${next.cron}`);
  }

  backupTask = cron.schedule(next.cron, async () => {
    console.log('[CRON] Running scheduled backup...');
    try {
      await performBackup();
      console.log('[CRON] Scheduled backup completed successfully.');
    } catch (error) {
      console.error('[CRON] Scheduled backup failed:', error);
    }
  });

  currentSchedule = next;
  console.log(`[CRON] Auto-backup scheduler started (${next.cron})`);

  return { ...next, active: true, nextRun: backupTask.getNextRun?.() || null };
}

// Загрузка расписания из настроек.
export async function startAutoBackup() {
  const schedule = await getSetting('backupSchedule');
  try {
    applyBackupSchedule(schedule);
  } catch (error) {
    console.error('[CRON] Failed to start auto-backup, using default schedule:', error.message);
    applyBackupSchedule({ enabled: true, cron: '0 2 * * *' });
  }
}

export async function getBackupSchedule() {
  const schedule = await getSetting('backupSchedule');
  return {
    ...schedule,
    active: Boolean(backupTask),
    nextRun: backupTask?.getNextRun?.() || null,
  };
}

export async function getBackupSettings() {
  return getAllSettings();
}

// Восстановление БД из SQL-дампа.
// Перед восстановлением создаётся страховочная копия текущего состояния.
export async function restoreBackup(filename) {
  if (!/^ipcards_backup_.*\.sql$/.test(filename)) {
    throw new Error('Недопустимое имя файла');
  }

  const filepath = path.join(BACKUP_DIR, filename);
  await fs.access(filepath);

  const { DB_HOST, DB_PORT, DB_NAME, DB_USER, DB_PASSWORD } = process.env;
  const prefix = `PGPASSWORD="${DB_PASSWORD}" psql -h "${DB_HOST}" -p "${DB_PORT}" -U "${DB_USER}" -d "${DB_NAME}" -v ON_ERROR_STOP=1`;

  // Страховочная копия перед изменениями.
  let safetyBackup = null;
  try {
    const safety = await performBackup();
    safetyBackup = safety.filename;
  } catch (error) {
    console.error('Safety backup before restore failed:', error);
    throw new Error(`Не удалось создать страховочную копию перед восстановлением: ${error.message}`);
  }

  try {
    await execAsync(`${prefix} -c "DROP SCHEMA public CASCADE; CREATE SCHEMA public;"`);
    await execAsync(`${prefix} -f "${filepath}"`);

    // Досоздаём объекты, которых могло не быть в старом дампе.
    await execAsync(`${prefix} -f "${UPGRADE_SQL_PATH}"`);
  } catch (error) {
    console.error('Restore failed:', error);
    throw new Error(`Ошибка восстановления: ${error.message}`);
  }

  // Расписание могло быть перезаписано дампом — перечитываем настройки.
  await startAutoBackup();

  return { filename, safetyBackup };
}

export { BACKUP_DIR, createReadStream };
