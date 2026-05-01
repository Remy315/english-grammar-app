/**
 * 测试 Drizzle ORM + sql.js 是否能正常工作
 */
import { drizzle } from 'drizzle-orm/sql-js';
import initSqlJs from 'sql.js';
import { sqliteTable, text, integer, index } from 'drizzle-orm/sqlite-core';

console.log('开始测试 Drizzle ORM + sql.js...');

// 定义测试表
const testTable = sqliteTable('test', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name'),
});

try {
  // 初始化 sql.js
  const SQL = await initSqlJs();
  const sqlite = new SQL.Database();
  
  console.log('✅ sql.js 初始化成功');
  
  // 创建 Drizzle 实例
  const db = drizzle(sqlite, { schema: { testTable } });
  
  console.log('✅ Drizzle ORM 实例创建成功');
  console.log('db 对象:', typeof db);
  console.log('db 方法:', Object.keys(db));
  
  // 尝试查询（表还不存在，应该会报错）
  try {
    const result = await db.select().from(testTable);
    console.log('✅ 查询成功:', result);
  } catch (e: any) {
    console.log('⚠️  查询失败（预期，因为表不存在）:', e.message);
  }
  
  // 创建表
  sqlite.exec(`
    CREATE TABLE IF NOT EXISTS test (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT
    );
  `);
  
  console.log('✅ 测试表创建成功');
  
  // 插入数据
  await db.insert(testTable).values({ name: 'test1' });
  console.log('✅ 数据插入成功');
  
  // 查询数据
  const result = await db.select().from(testTable);
  console.log('✅ 数据查询成功:', result);
  
  console.log('\n🎉 所有测试通过！Drizzle ORM + sql.js 工作正常。');
  
  sqlite.close();
  
} catch (error: any) {
  console.error('❌ 测试失败:', error.message);
  console.error('错误堆栈:', error.stack);
}
