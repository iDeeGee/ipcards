import { db } from '../config/database.js';
import { settings } from '../models/schema.js';

export const DEFAULT_SETTINGS = {
  backupSchedule: { enabled: true, cron: '0 2 * * *' },
  auditRetention: { enabled: true, days: 90 },
};

function withDefaults(values = {}) {
  const result = {};
  for (const [key, defaultValue] of Object.entries(DEFAULT_SETTINGS)) {
    const stored = values[key];
    result[key] = stored && typeof stored === 'object'
      ? { ...defaultValue, ...stored }
      : { ...defaultValue };
  }
  return result;
}

// Все настройки с применением значений по умолчанию.
export async function getAllSettings() {
  try {
    const rows = await db.select().from(settings);
    const values = {};
    for (const row of rows) values[row.key] = row.value;
    return withDefaults(values);
  } catch (error) {
    console.error('Get settings error:', error);
    return withDefaults();
  }
}

export async function getSetting(key) {
  const all = await getAllSettings();
  return all[key];
}

// Сохраняет настройку (upsert).
export async function setSetting(key, value) {
  const [row] = await db
    .insert(settings)
    .values({ key, value })
    .onConflictDoUpdate({
      target: settings.key,
      set: { value, updatedAt: new Date() },
    })
    .returning();
  return row;
}
