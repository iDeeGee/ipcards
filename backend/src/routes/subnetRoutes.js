import {
  getSubnetsSummary,
  getFreeIpsForSubnet,
  getOccupiedIpsForSubnet,
} from '../controllers/subnetController.js';
import { authenticate } from '../middleware/auth.js';

export default async function subnetRoutes(fastify, options) {  
  fastify.addHook('preHandler', authenticate);
  
  // GET /api/subnets/summary
  fastify.get('/summary', async (request, reply) => {
    return getSubnetsSummary(request, reply);
  });
  
  // GET /api/subnets/:network/:prefix/free-ips
  fastify.get('/:network/:prefix/free-ips', async (request, reply) => {
    return getFreeIpsForSubnet(request, reply);
  });

  // GET /api/subnets/:network/:prefix/occupied-ips
  fastify.get('/:network/:prefix/occupied-ips', async (request, reply) => {
    return getOccupiedIpsForSubnet(request, reply);
  });
}