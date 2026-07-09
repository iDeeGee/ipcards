import Fastify from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import dotenv from 'dotenv';

dotenv.config();

const fastify = Fastify({
  logger: true,
});

async function initPlugins() {
  
  await fastify.register(cors, {
    origin: ['http://localhost:5173', 'http://172.16.20.72:5173'],
    credentials: true,
  });
  
  await fastify.register(jwt, {
    secret: process.env.JWT_SECRET || 'default-secret-change-me',
  });
}

// main route
fastify.get('/', async (request, reply) => {
  return {
    message: 'IPcards API is running',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
  };
});

// health check docker
fastify.get('/health', async (request, reply) => {
  return { status: 'ok' };
});

// Run
const start = async () => {
  try {
    await initPlugins();

    const port = Number(process.env.PORT) || 3000;
    const host = '0.0.0.0'; 

    await fastify.listen({ port, host });
    fastify.log.info(`Server started on http://${host}:${port}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();