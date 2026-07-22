import { db } from '../config/database.js';
import { users, auditLogs } from '../models/schema.js';
import { eq } from 'drizzle-orm';
import bcrypt from 'bcryptjs';

// GET /api/users
export async function getUsers(request, reply) {
  try {
    const allUsers = await db.select({
      id: users.id,
      username: users.username,
      role: users.role,
      createdAt: users.createdAt,
    }).from(users);

    return allUsers;
  } catch (error) {
    request.log.error(error);
    return reply.code(500).send({
      error: 'Internal Server Error',
      message: 'Failed to get users',
    });
  }
}

// POST /api/users
export async function createUser(request, reply) {
  try {
    const { username, password, role } = request.body;

    // validation
    if (!username || !password) {
      return reply.code(400).send({
        error: 'Bad Request',
        message: 'Username and password are required',
      });
    }

    if (!['admin', 'user'].includes(role)) {
      return reply.code(400).send({
        error: 'Bad Request',
        message: 'Invalid role',
      });
    }

    // check user
    const existingUser = await db.select().from(users).where(eq(users.username, username)).limit(1);

    if (existingUser.length > 0) {
      return reply.code(409).send({
        error: 'Conflict',
        message: 'Username already exists',
      });
    }

    // hash pass
    const passwordHash = await bcrypt.hash(password, 10);

    // create user
    const newUser = await db.insert(users).values({
      username,
      passwordHash,
      role: role || 'user',
    }).returning();

    // log
    await db.insert(auditLogs).values({
      userId: request.user.id,
      action: 'create',
      entityType: 'user',
      entityId: newUser[0].id,
      newValue: { username, role },
    });

    return reply.code(201).send({
      id: newUser[0].id,
      username: newUser[0].username,
      role: newUser[0].role,
    });
  } catch (error) {
    request.log.error(error);
    return reply.code(500).send({
      error: 'Internal Server Error',
      message: 'Failed to create user',
    });
  }
}

// PUT /api/users/:id
export async function updateUser(request, reply) {
  try {
    const { id } = request.params;
    const { username, password, role } = request.body;

    // check user
    const existingUser = await db.select().from(users).where(eq(users.id, Number(id))).limit(1);

    if (existingUser.length === 0) {
      return reply.code(404).send({
        error: 'Not Found',
        message: 'User not found',
      });
    }

    const oldValues = {
      username: existingUser[0].username,
      role: existingUser[0].role,
    };

    // upd
    const updateData = {};

    if (username) {
      // check name (username)
      const usernameExists = await db.select().from(users)
        .where(eq(users.username, username))
        .limit(1);

      if (usernameExists.length > 0 && usernameExists[0].id !== Number(id)) {
        return reply.code(409).send({
          error: 'Conflict',
          message: 'Username already exists',
        });
      }
      updateData.username = username;
    }

    if (password) {
      updateData.passwordHash = await bcrypt.hash(password, 10);
    }

    if (role) {
      if (!['admin', 'user'].includes(role)) {
        return reply.code(400).send({
          error: 'Bad Request',
          message: 'Invalid role',
        });
      }
      updateData.role = role;
    }

    updateData.updatedAt = new Date();

    // user upd
    const updatedUser = await db.update(users)
      .set(updateData)
      .where(eq(users.id, Number(id)))
      .returning();

    // log
    await db.insert(auditLogs).values({
      userId: request.user.id,
      action: 'update',
      entityType: 'user',
      entityId: Number(id),
      oldValue: oldValues,
      newValue: updateData,
    });

    return {
      id: updatedUser[0].id,
      username: updatedUser[0].username,
      role: updatedUser[0].role,
    };
  } catch (error) {
    request.log.error(error);
    return reply.code(500).send({
      error: 'Internal Server Error',
      message: 'Failed to update user',
    });
  }
}

// DELETE /api/users/:id
export async function deleteUser(request, reply) {
  try {
    const { id } = request.params;

    // protection from self-deletion
    if (Number(id) === request.user.id) {
      return reply.code(400).send({
        error: 'Bad Request',
        message: 'Cannot delete yourself',
      });
    }

    // check user
    const existingUser = await db.select().from(users).where(eq(users.id, Number(id))).limit(1);

    if (existingUser.length === 0) {
      return reply.code(404).send({
        error: 'Not Found',
        message: 'User not found',
      });
    }

    // del user
    await db.delete(users).where(eq(users.id, Number(id)));

    // log
    await db.insert(auditLogs).values({
      userId: request.user.id,
      action: 'delete',
      entityType: 'user',
      entityId: Number(id),
      oldValue: { username: existingUser[0].username, role: existingUser[0].role },
    });

    return { message: 'User deleted successfully' };
  } catch (error) {
    request.log.error(error);
    return reply.code(500).send({
      error: 'Internal Server Error',
      message: 'Failed to delete user',
    });
  }
}