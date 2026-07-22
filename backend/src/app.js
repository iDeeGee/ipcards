import Fastify from 'fastify';
import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import dotenv from 'dotenv';
import { testConnection } from './config/database.js';
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import cardRoutes from './routes/cardRoutes.js';

dotenv.config();

const fastify = Fastify({
  logger: true,
});

async function initPlugins() {  
  await fastify.register(cors, {
    origin: ['http://localhost:5173', 'http://172.16.20.71:5173', 'http://172.16.20.72:5173'],
    credentials: true,
  });

  // JWT
  await fastify.register(jwt, {
    secret: process.env.JWT_SECRET || 'default-secret-change-me',
  });
}

// routes
async function initRoutes() {  
  await fastify.register(authRoutes, { prefix: '/api/auth' });  
  await fastify.register(userRoutes, { prefix: '/api/users' });
  await fastify.register(cardRoutes, { prefix: '/api/cards' });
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

// run server
const start = async () => {
  try {
    // check connection db
    const dbConnected = await testConnection();
    if (!dbConnected) {
      throw new Error('Database connection failed');
    }

    await initPlugins();
    await initRoutes();

    const port = Number(process.env.PORT) || 3001;
    const host = '0.0.0.0'; 

    await fastify.listen({ port, host });
    fastify.log.info(`Server started on http://${host}:${port}`);
  } catch (err) {
    fastify.log.error(err);
    process.exit(1);
  }
};

start();