import {
  createCard, getCards, getCardById, updateCard, deleteCard, copyCard,
  toggleFavorite, getColorPalette, getCardHistory
} from '../controllers/cardController.js';
import { exportCards, importCards } from '../controllers/importExportController.js';
import { authenticate } from '../middleware/auth.js';

export default async function cardRoutes(fastify, options) {
  fastify.addHook('preHandler', authenticate);
  
  // static routes
  fastify.get('/export', async (request, reply) => { return exportCards(request, reply); });
  fastify.post('/import', async (request, reply) => { return importCards(request, reply); });
  fastify.get('/colors/palette', async (request, reply) => { return getColorPalette(request, reply); });
  
  // CRUD
  fastify.post('/', async (request, reply) => { return createCard(request, reply); });
  fastify.get('/', async (request, reply) => { return getCards(request, reply); });
  
  // routes id
  fastify.post('/:id/favorite', async (request, reply) => { return toggleFavorite(request, reply); });
  fastify.post('/:id/copy', async (request, reply) => { return copyCard(request, reply); });
  
  // history
  fastify.get('/:id/history', async (request, reply) => { return getCardHistory(request, reply); });
  
  fastify.get('/:id', async (request, reply) => { return getCardById(request, reply); });
  fastify.put('/:id', async (request, reply) => { return updateCard(request, reply); });
  fastify.delete('/:id', async (request, reply) => { return deleteCard(request, reply); });
}