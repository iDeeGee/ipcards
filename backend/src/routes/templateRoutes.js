import { getCsvTemplate, getJsonTemplate } from '../controllers/templateController.js';
import { authenticate } from '../middleware/auth.js';

export default async function templateRoutes(fastify, options) {
  fastify.addHook('preHandler', authenticate);
  
  fastify.get('/csv', async (request, reply) => {
    return getCsvTemplate(request, reply);
  });
  
  fastify.get('/json', async (request, reply) => {
    return getJsonTemplate(request, reply);
  });
}