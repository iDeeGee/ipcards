import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from '../models/schema.js';
import dotenv from 'dotenv';

dotenv.config();

// create connections pool pgsql
const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 5432,
  user: process.env.DB_USER || 'ipcards_user',
  password: process.env.DB_PASSWORD || 'ipcards_secure_password_2026',
  database: process.env.DB_NAME || 'ipcards',
  max: 20, // connections
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 2000,
});

// drizzle ORM
export const db = drizzle(pool, { schema });

export { pool };

// test connection
export async function testConnection() {
  try {
    const client = await pool.connect();
    const result = await client.query('SELECT NOW()');
    client.release();
    console.log('✅ Database connected successfully at', result.rows[0].now);
    return true;
  } catch (error) {
    console.error('❌ Database connection failed:', error.message);
    return false;
  }
}