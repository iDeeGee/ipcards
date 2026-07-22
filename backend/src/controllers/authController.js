import { db } from '../config/database.js';
import { users, auditLogs } from '../models/schema.js';
import { eq } from 'drizzle-orm';
import bcrypt from 'bcryptjs';

// POST /api/auth/login
export async function login(request, reply) {
  try {
    const { username, password } = request.body;

    if (!username || !password) {
      return reply.code(400).send({ error: 'Bad Request', message: 'Username and password are required' });
    }

    const user = await db.select().from(users).where(eq(users.username, username)).limit(1);

    if (user.length === 0) {
      return reply.code(401).send({ error: 'Unauthorized', message: 'Invalid username or password' });
    }

    const isValidPassword = await bcrypt.compare(password, user[0].passwordHash);

    if (!isValidPassword) {
      return reply.code(401).send({ error: 'Unauthorized', message: 'Invalid username or password' });
    }

    
    const token = await reply.jwtSign({
      id: user[0].id,
      username: user[0].username,
      role: user[0].role,
    });

    // debug
    try {
      await db.insert(auditLogs).values({
        userId: user[0].id,
        action: 'login',
        entityType: 'user',
        entityId: user[0].id,
      });
    } catch (logError) {
      console.error('=== ОШИБКА ЗАПИСИ ===');
      console.error(logError);
      console.error('=============================================');
    }

    return {
      token,
      user: {
        id: user[0].id,
        username: user[0].username,
        role: user[0].role,
      },
    };
  } catch (error) {
    console.error('===== КРИТИЧЕСКАЯ ОШИБКА =====');
    console.error(error);
    console.error('==================================');
    
    return reply.code(500).send({
      error: 'Internal Server Error',
      message: 'Login failed',
    });
  }
}

// GET /api/auth/me
export async function getMe(request, reply) {
  try {
    const user = request.user;
    return {
      id: user.id,
      username: user.username,
      role: user.role,
      createdAt: user.createdAt,
    };
  } catch (error) {
    console.error(error);
    return reply.code(500).send({ error: 'Internal Server Error', message: 'Failed to get user info' });
  }
}