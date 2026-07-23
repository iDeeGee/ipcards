import {
  createCard,
  getCards,
  getCardById,
  updateCard,
  deleteCard,
  copyCard,
  toggleFavorite,
  getColorPalette
} from '../controllers/cardController.js';

import { exportCards, importCards } from '../controllers/importExportController.js';
import { authenticate } from '../middleware/auth.js';

export default async function cardRoutes(fastify, options) {
  
  fastify.addHook('preHandler', authenticate);
  
  // export cards
  fastify.get('/export', async (request, reply) => {
    return exportCards(request, reply);
  });

  // import cards
  fastify.post('/import', async (request, reply) => {
    return importCards(request, reply);
  });

  // get colo pallete
  fastify.get('/colors/palette', async (request, reply) => {
    return getColorPalette(request, reply);
  }); 
  
  // create new card
  fastify.post('/', async (request, reply) => {
    return createCard(request, reply);
  });

  // get list cards
  fastify.get('/', async (request, reply) => {
    return getCards(request, reply);
  });
  
  // status favor on/off
  fastify.post('/:id/favorite', async (request, reply) => {
    return toggleFavorite(request, reply);
  });

  // copy card
  fastify.post('/:id/copy', async (request, reply) => {
    return copyCard(request, reply);
  });

  // get card id
  fastify.get('/:id', async (request, reply) => {
    return getCardById(request, reply);
  });

  // upd card
  fastify.put('/:id', async (request, reply) => {
    return updateCard(request, reply);
  });

  // del card
  fastify.delete('/:id', async (request, reply) => {
    return deleteCard(request, reply);
  });
}