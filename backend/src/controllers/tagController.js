import { db } from '../config/database.js';
import { tags, auditLogs } from '../models/schema.js';
import { eq } from 'drizzle-orm';

// Допустимые цвета тегов (совпадают с палитрой antd Tag).
const TAG_COLORS = [
  'red', 'volcano', 'orange', 'gold', 'green', 'cyan',
  'blue', 'geekblue', 'purple', 'magenta', 'pink', 'lime',
];

const colorForId = (id) => TAG_COLORS[id % TAG_COLORS.length];

const validateColor = (color) => {
  if (color === undefined || color === null || color === '') return null;
  if (!TAG_COLORS.includes(color)) return false;
  return color;
};

// GET /api/tags - get all tag
export async function getTags(request, reply) {
  try {
    const allTags = await db.select().from(tags).orderBy(tags.name);
    return allTags;
  } catch (error) {
    console.error('Get tags error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Failed to get tags' });
  }
}

// POST /api/tags - create tag - admin
export async function createTag(request, reply) {
  try {
    const { name, color } = request.body;

    if (!name || name.trim() === '') {
      return reply.code(400).send({ error: 'Bad Request', message: 'Tag name is required' });
    }

    const checkedColor = validateColor(color);
    if (checkedColor === false) {
      return reply.code(400).send({ error: 'Bad Request', message: 'Недопустимый цвет тега' });
    }

    const trimmedName = name.trim();

    // check dup tag
    const existing = await db.select().from(tags).where(eq(tags.name, trimmedName)).limit(1);
    if (existing.length > 0) {
      return reply.code(409).send({ error: 'Conflict', message: `Тег "${trimmedName}" уже существует` });
    }

    const [inserted] = await db.insert(tags).values({ name: trimmedName }).returning();
    const finalColor = checkedColor || colorForId(inserted.id);

    const [newTag] = await db.update(tags)
      .set({ color: finalColor })
      .where(eq(tags.id, inserted.id))
      .returning();

    await db.insert(auditLogs).values({
      userId: request.user.id,
      action: 'create',
      entityType: 'tag',
      entityId: newTag.id,
      newValue: { name: trimmedName, color: finalColor },
    });

    return reply.code(201).send(newTag);
  } catch (error) {
    console.error('Create tag error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Failed to create tag' });
  }
}

// PUT /api/tags/:id - upd tag - admin
export async function updateTag(request, reply) {
  try {
    const { id } = request.params;
    const { name, color } = request.body;

    if (!name || name.trim() === '') {
      return reply.code(400).send({ error: 'Bad Request', message: 'Tag name is required' });
    }

    const checkedColor = validateColor(color);
    if (checkedColor === false) {
      return reply.code(400).send({ error: 'Bad Request', message: 'Недопустимый цвет тега' });
    }

    const trimmedName = name.trim();
    const tagId = Number(id);

    const [existingTag] = await db.select().from(tags).where(eq(tags.id, tagId)).limit(1);
    if (!existingTag) {
      return reply.code(404).send({ error: 'Not Found', message: 'Tag not found' });
    }

    // check dup tag (except current)
    const conflict = await db.select().from(tags).where(eq(tags.name, trimmedName)).limit(1);
    if (conflict.length > 0 && conflict[0].id !== tagId) {
      return reply.code(409).send({ error: 'Conflict', message: `Тег "${trimmedName}" уже существует` });
    }

    const finalColor = checkedColor || existingTag.color || colorForId(tagId);

    const [updatedTag] = await db.update(tags)
      .set({ name: trimmedName, color: finalColor })
      .where(eq(tags.id, tagId))
      .returning();

    await db.insert(auditLogs).values({
      userId: request.user.id,
      action: 'update',
      entityType: 'tag',
      entityId: tagId,
      oldValue: { name: existingTag.name, color: existingTag.color },
      newValue: { name: trimmedName, color: finalColor },
    });

    return updatedTag;
  } catch (error) {
    console.error('Update tag error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Failed to update tag' });
  }
}

// DELETE /api/tags/:id - del tag
export async function deleteTag(request, reply) {
  try {
    const { id } = request.params;
    const tagId = Number(id);

    const [existingTag] = await db.select().from(tags).where(eq(tags.id, tagId)).limit(1);
    if (!existingTag) {
      return reply.code(404).send({ error: 'Not Found', message: 'Tag not found' });
    }

    // del cascade in card_tags
    await db.delete(tags).where(eq(tags.id, tagId));

    await db.insert(auditLogs).values({
      userId: request.user.id,
      action: 'delete',
      entityType: 'tag',
      entityId: tagId,
      oldValue: { name: existingTag.name, color: existingTag.color },
    });

    return { message: 'Tag deleted successfully' };
  } catch (error) {
    console.error('Delete tag error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Failed to delete tag' });
  }
}
