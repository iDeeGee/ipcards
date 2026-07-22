import { db } from '../config/database.js';
import { users } from '../models/schema.js';
import { eq } from 'drizzle-orm';

// middleware check JWT
export async function authenticate(request, reply) {
  try {
    // get token authorization
    const authHeader = request.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return reply.code(401).send({
        error: 'Unauthorized',
        message: 'No token provided',
      });
    }

    const token = authHeader.substring(7); 

    // check token
    const decoded = await request.jwtVerify();

    // check user
    const user = await db.select().from(users).where(eq(users.id, decoded.id)).limit(1);

    if (user.length === 0) {
      return reply.code(401).send({
        error: 'Unauthorized',
        message: 'User not found',
      });
    }

    // add user in request
    request.user = user[0];
  } catch (error) {
    return reply.code(401).send({
      error: 'Unauthorized',
      message: 'Invalid or expired token',
    });
  }
}

// middleware check admin role
export async function requireAdmin(request, reply) {
  if (request.user.role !== 'admin') {
    return reply.code(403).send({
      error: 'Forbidden',
      message: 'Admin access required',
    });
  }
}

// middleware check user role
export async function requireUser(request, reply) {
  if (!['admin', 'user'].includes(request.user.role)) {
    return reply.code(403).send({
      error: 'Forbidden',
      message: 'Access denied',
    });
  }
}