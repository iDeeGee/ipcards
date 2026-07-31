import { db } from '../config/database.js';
import { cards } from '../models/schema.js';
import { eq, ne, and } from 'drizzle-orm';

/**
 * 
 * @param {string} ip - check ip addr
 * @param {number} [excludeCardId] - ID excep
 * @returns {Promise<{isDuplicate: boolean, existingCardId: number|null}>}
 */
export async function checkIpDuplicate(ip, excludeCardId = null) {
  if (!ip || ip.trim() === '') {
    return { isDuplicate: false, existingCardId: null };
  }
  
  const conditions = [eq(cards.ip, ip)];

  if (excludeCardId) {
    conditions.push(ne(cards.id, excludeCardId));
  }

  
  const result = await db
    .select({ id: cards.id })
    .from(cards)
    .where(and(...conditions))
    .limit(1);

  if (result.length > 0) {
    return { isDuplicate: true, existingCardId: result[0].id };
  }
  return { isDuplicate: false, existingCardId: null };
}