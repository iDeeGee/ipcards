import { 
  createCard, 
  getCards, 
  getCardById, 
  updateCard, 
  deleteCard, 
  copyCard 
} from '../controllers/cardController.js';
import { authenticate } from '../middleware/auth.js';

export default async function cardRoutes(fastify, options) {  
  fastify.addHook('preHandler', authenticate);

  // POST /api/cards
  fastify.post('/', async (request, reply) => {
    return createCard(request, reply);
  });

  // GET /api/cards
  fastify.get('/', async (request, reply) => {
    return getCards(request, reply);
  });

  // GET /api/cards/:id
  fastify.get('/:id', async (request, reply) => {
    return getCardById(request, reply);
  });

  // PUT /api/cards/:id
  fastify.put('/:id', async (request, reply) => {
    return updateCard(request, reply);
  });

  // DELETE /api/cards/:id
  fastify.delete('/:id', async (request, reply) => {
    return deleteCard(request, reply);
  });

  // POST /api/cards/:id/copy
  fastify.post('/:id/copy', async (request, reply) => {
    return copyCard(request, reply);
  });
}