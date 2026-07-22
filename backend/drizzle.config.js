import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  schema: './src/models/schema.js',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 5432,
    user: process.env.DB_USER || 'ipcards_user',
    password: process.env.DB_PASSWORD || 'ipcards_secure_password_2026',
    database: process.env.DB_NAME || 'ipcards',
  },
});