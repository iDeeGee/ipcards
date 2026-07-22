import { db } from '../config/database.js';
import { users } from '../models/schema.js';
import bcrypt from 'bcryptjs';
import { eq } from 'drizzle-orm';

async function seed() {
  console.log('🌱 Starting database seed...');

  try {
    // check admin
    const existingAdmin = await db.select().from(users).where(eq(users.username, 'admin')).limit(1);

    if (existingAdmin.length > 0) {
      console.log('⚠️  Admin user already exists, skipping...');
      process.exit(0);
    }

    // hash pass
    const password = 'admin123'; // В production обязательно смените!
    const passwordHash = await bcrypt.hash(password, 10);

    // create admin
    await db.insert(users).values({
      username: 'admin',
      passwordHash,
      role: 'admin',
    });

    console.log('✅ Admin user created successfully!');
    console.log('   Username: admin');
    console.log('   Password: admin123');
    console.log('   ⚠️  Change this password in production!');

    process.exit(0);
  } catch (error) {
    console.error('❌ Seed failed:', error);
    process.exit(1);
  }
}

seed();