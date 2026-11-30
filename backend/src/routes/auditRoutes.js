import {
    getAuditLogs,
    deleteAuditLogs,
    getRetention,
    updateRetention,
} from '../controllers/auditController.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';

export default async function auditRoutes(fastify, options) {
    
    fastify.addHook('preHandler', authenticate);
    fastify.addHook('preHandler', requireAdmin);

    fastify.get('/', async (request, reply) => {
        return getAuditLogs(request, reply);
    });

    fastify.delete('/', async (request, reply) => {
        return deleteAuditLogs(request, reply);
    });

    fastify.get('/retention', async (request, reply) => {
        return getRetention(request, reply);
    });

    fastify.put('/retention', async (request, reply) => {
        return updateRetention(request, reply);
    });
}

// only admin role