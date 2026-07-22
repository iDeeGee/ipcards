import {
  createCard, getCards, getCardById, updateCard, deleteCard, copyCard,
  toggleFavorite, getColorPalette
} from '../controllers/cardController.js';
import { authenticate } from '../middleware/auth.js';

export default async function cardRoutes(fastify, options) {
  fastify.addHook('preHandler', authenticate);
  
  
  fastify.get('/colors/palette', async (request, reply) => {
    return getColorPalette(request, reply);
  });
  
  // FAVORIT
  fastify.post('/:id/favorite', async (request, reply) => {
    return toggleFavorite(request, reply);
  });
  
  // COPY
  fastify.post('/:id/copy', async (request, reply) => {
    return copyCard(request, reply);
  });
  
  // CRUD
  fastify.post('/', async (request, reply) => {
    return createCard(request, reply);
  });
  
  fastify.get('/', async (request, reply) => {
    return getCards(request, reply);
  });
  
  fastify.get('/:id', async (request, reply) => {
    return getCardById(request, reply);
  });
  
  fastify.put('/:id', async (request, reply) => {
    return updateCard(request, reply);
  });
  
  fastify.delete('/:id', async (request, reply) => {
    return deleteCard(request, reply);
  });
}