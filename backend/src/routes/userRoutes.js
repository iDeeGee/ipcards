import { getUsers, createUser, updateUser, deleteUser } from '../controllers/userController.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';

export default async function userRoutes(fastify, options) {
  
  fastify.addHook('preHandler', authenticate);
  fastify.addHook('preHandler', requireAdmin);

  // GET /api/users
  fastify.get('/', async (request, reply) => {
    return getUsers(request, reply);
  });

  // POST /api/users
  fastify.post('/', async (request, reply) => {
    return createUser(request, reply);
  });

  // PUT /api/users/:id
  fastify.put('/:id', async (request, reply) => {
    return updateUser(request, reply);
  });

  // DELETE /api/users/:id
  fastify.delete('/:id', async (request, reply) => {
    return deleteUser(request, reply);
  });
}