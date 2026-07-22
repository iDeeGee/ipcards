import { db } from '../config/database.js';
import { cards } from '../models/schema.js';
import { eq, ne } from 'drizzle-orm';

/**
 * check ip in cards
 * @param {string} ip - check ip
 * @param {number} [excludeCardId] - ID cards
 * @returns {Promise<{isDuplicate: boolean, existingCardId: number|null}>}
 */
export async function checkIpDuplicate(ip, excludeCardId = null) {
  if (!ip || ip.trim() === '') {
    return { isDuplicate: false, existingCardId: null };
  }

  let query = db.select({ id: cards.id }).from(cards).where(eq(cards.ip, ip));

  // if update, exclude card review
  if (excludeCardId) {
    query = query.where(ne(cards.id, excludeCardId));
  }

  const result = await query.limit(1);

  if (result.length > 0) {
    return { isDuplicate: true, existingCardId: result[0].id };
  }

  return { isDuplicate: false, existingCardId: null };
}