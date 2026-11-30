import {
  createBackup,
  listBackups,
  downloadBackup,
  deleteBackup,
  getSchedule,
  updateSchedule,
  restoreBackup,
} from '../controllers/backupController.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';

export default async function backupRoutes(fastify, options) {
  
  fastify.addHook('preHandler', authenticate);
  fastify.addHook('preHandler', requireAdmin);
  
  fastify.post('/', async (request, reply) => {
    return createBackup(request, reply);
  });
  
  fastify.get('/', async (request, reply) => {
    return listBackups(request, reply);
  });

  // Расписание автобэкапов
  fastify.get('/schedule', async (request, reply) => {
    return getSchedule(request, reply);
  });

  fastify.put('/schedule', async (request, reply) => {
    return updateSchedule(request, reply);
  });

  // Восстановление из бэкапа
  fastify.post('/:filename/restore', async (request, reply) => {
    return restoreBackup(request, reply);
  });
  
  fastify.get('/:filename/download', async (request, reply) => {
    return downloadBackup(request, reply);
  });
  
  fastify.delete('/:filename', async (request, reply) => {
    return deleteBackup(request, reply);
  });
}