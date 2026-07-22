import { login, getMe } from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';

export default async function authRoutes(fastify, options) {
  // POST /api/auth/login
  fastify.post('/login', async (request, reply) => {
    return login(request, reply);
  });

  // GET /api/auth/me
  fastify.get('/me', { preHandler: [authenticate] }, async (request, reply) => {
    return getMe(request, reply);
  });
}