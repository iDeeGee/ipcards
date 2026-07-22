import { db } from '../config/database.js';
import { tags, cardTags, auditLogs } from '../models/schema.js';
import { eq, and } from 'drizzle-orm';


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
    const { name } = request.body;
    
    if (!name || name.trim() === '') {
      return reply.code(400).send({ error: 'Bad Request', message: 'Tag name is required' });
    }
    
    const trimmedName = name.trim();
    
    // check dup tag
    const existing = await db.select().from(tags).where(eq(tags.name, trimmedName)).limit(1);
    if (existing.length > 0) {
      return reply.code(409).send({ error: 'Conflict', message: `Тег "${trimmedName}" уже существует` });
    }
    
    const [newTag] = await db.insert(tags).values({ name: trimmedName }).returning();
    
    await db.insert(auditLogs).values({
      userId: request.user.id,
      action: 'create',
      entityType: 'tag',
      entityId: newTag.id,
      newValue: { name: trimmedName },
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
    const { name } = request.body;
    
    if (!name || name.trim() === '') {
      return reply.code(400).send({ error: 'Bad Request', message: 'Tag name is required' });
    }
    
    const trimmedName = name.trim();
    
    const [existingTag] = await db.select().from(tags).where(eq(tags.id, Number(id))).limit(1);
    if (!existingTag) {
      return reply.code(404).send({ error: 'Not Found', message: 'Tag not found' });
    }
    
    // check dup tag (exс current)
    const duplicate = await db.select().from(tags)
      .where(and(eq(tags.name, trimmedName), eq(tags.id, Number(id)).not ? undefined : eq(tags.name, trimmedName)))
      .limit(1);        
    const allTags = await db.select().from(tags);
    const conflict = allTags.find(t => t.name === trimmedName && t.id !== Number(id));
    if (conflict) {
      return reply.code(409).send({ error: 'Conflict', message: `Тег "${trimmedName}" уже существует` });
    }
    
    const oldName = existingTag.name;
    
    const [updatedTag] = await db.update(tags)
      .set({ name: trimmedName })
      .where(eq(tags.id, Number(id)))
      .returning();
    
    await db.insert(auditLogs).values({
      userId: request.user.id,
      action: 'update',
      entityType: 'tag',
      entityId: Number(id),
      oldValue: { name: oldName },
      newValue: { name: trimmedName },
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
    
    const [existingTag] = await db.select().from(tags).where(eq(tags.id, Number(id))).limit(1);
    if (!existingTag) {
      return reply.code(404).send({ error: 'Not Found', message: 'Tag not found' });
    }
    
    // del cascade in card_tags
    await db.delete(tags).where(eq(tags.id, Number(id)));
    
    await db.insert(auditLogs).values({
      userId: request.user.id,
      action: 'delete',
      entityType: 'tag',
      entityId: Number(id),
      oldValue: { name: existingTag.name },
    });
    
    return { message: 'Tag deleted successfully' };
  } catch (error) {
    console.error('Delete tag error:', error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Failed to delete tag' });
  }
}