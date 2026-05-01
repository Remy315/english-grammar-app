/**
 * Drizzle ORM Schema - SQLite 版本
 * 定义数据库表结构
 */
import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';

/**
 * history 表 - 存储用户历史记录
 * 支持 grammar（语法检查）和 translate（翻译）两种类型
 */
export const history = sqliteTable(
  'history',
  {
    id: text('id').primaryKey(),
    userId: text('user_id').notNull(),
    type: text('type').notNull(),
    original: text('original').notNull(),
    result: text('result').notNull(),
    metadata: text('metadata'), // SQLite 不支持 jsonb，用 text 存储 JSON 字符串
    createdAt: integer('created_at', { mode: 'timestamp' }).notNull(),
  },
  (table) => [
    index('idx_history_user_id').on(table.userId),
    index('idx_history_created_at').on(table.createdAt),
  ]
);

/**
 * TypeScript 类型推导
 */
export type HistoryRecord = typeof history.$inferSelect;
export type NewHistoryRecord = typeof history.$inferInsert;
