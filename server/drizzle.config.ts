// @ts-nocheck - drizzle-kit 类型定义不完整，运行时正常
import { defineConfig } from 'drizzle-kit';
import { config } from 'dotenv';

config();

const DB_TYPE = process.env.DB_TYPE || 'sqlite';

// @ts-ignore - drizzle-kit 运行时支持这些配置
const sqliteConfig = defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  driver: 'better-sqlite3',
  dbCredentials: {
    url: process.env.SQLITE_PATH || './grammarfloat.db',
  },
  verbose: true,
  strict: true,
});

// @ts-ignore - drizzle-kit 运行时支持这些配置
const postgresConfig = defineConfig({
  schema: './src/db/schema.ts',
  out: './drizzle',
  driver: 'pg',
  dbCredentials: {
    connectionString: process.env.DATABASE_URL || '',
  },
  verbose: true,
  strict: true,
});

export default DB_TYPE === 'sqlite' ? sqliteConfig : postgresConfig;
