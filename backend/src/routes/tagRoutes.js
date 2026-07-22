import { getTags, createTag, updateTag, deleteTag } from '../controllers/tagController.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';

export default async function tagRoutes(fastify, options) {
  // GET /api/tags
  fastify.get('/', { preHandler: [authenticate] }, async (request, reply) => {
    return getTags(request, reply);
  });
  
  // POST, PUT, DELETE — admin
  fastify.post('/', { preHandler: [authenticate, requireAdmin] }, async (request, reply) => {
    return createTag(request, reply);
  });
  
  fastify.put('/:id', { preHandler: [authenticate, requireAdmin] }, async (request, reply) => {
    return updateTag(request, reply);
  });
  
  fastify.delete('/:id', { preHandler: [authenticate, requireAdmin] }, async (request, reply) => {
    return deleteTag(request, reply);
  });
}