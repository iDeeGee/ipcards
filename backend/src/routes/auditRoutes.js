import { getAuditLogs } from '../controllers/auditController.js';
import { authenticate, requireAdmin } from '../middleware/auth.js';

export default async function auditRoutes(fastify, options) {
    
    fastify.addHook('preHandler', authenticate);
    fastify.addHook('preHandler', requireAdmin);

    fastify.get('/', async (request, reply) => {
        return getAuditLogs(request, reply);
    });
}

// only admin role