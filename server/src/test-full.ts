/**
 * 完整的数据库集成测试 - 修复版本
 */
import initSqlJs from 'sql.js';
import * as fs from 'fs';
import * as path from 'path';

console.log('开始完整的数据库集成测试...\n');

try {
  // 1. 初始化 sql.js
  console.log('1. 初始化 sql.js...');
  const SQL = await initSqlJs();
  const sqlite = new SQL.Database();
  console.log('✅ sql.js 初始化成功\n');
  
  // 2. 创建表
  console.log('2. 创建 history 表...');
  sqlite.exec(
    "CREATE TABLE IF NOT EXISTS history (" +
    "id TEXT PRIMARY KEY, " +
    "user_id TEXT NOT NULL, " +
    "type TEXT NOT NULL, " +
    "original TEXT NOT NULL, " +
    "result TEXT NOT NULL, " +
    "metadata TEXT, " +
    "created_at INTEGER NOT NULL" +
    ");"
  );
  console.log('✅ history 表创建成功\n');
  
  // 3. 插入数据 - 使用正确的参数绑定
  console.log('3. 测试插入数据...');
  const testId = 'test-' + Date.now();
  
  // sql.js 使用问号占位符，参数作为数组传递
  sqlite.run(
    "INSERT INTO history (id, user_id, type, original, result, metadata, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
    [testId, 'user123', 'translate', 'Hello World', '你好世界', null, Math.floor(Date.now() / 1000)]
  );
  console.log('✅ 数据插入成功\n');
  
  // 4. 查询数据
  console.log('4. 测试查询数据...');
  const selectResult = sqlite.exec("SELECT * FROM history");
  console.log('✅ 数据查询成功');
  console.log('   查询结果:', JSON.stringify(selectResult), '\n');
  
  // 5. 使用 prepare + get 查询
  console.log('5. 测试 prepare + get...');
  const stmt = sqlite.prepare("SELECT * FROM history WHERE user_id = ?");
  const userRecords = stmt.get(['user123']);
  console.log('✅ 条件查询成功');
  console.log('   查询结果:', JSON.stringify(userRecords), '\n');
  
  // 6. 删除数据
  console.log('6. 测试删除数据...');
  sqlite.run("DELETE FROM history WHERE id = ?", [testId]);
  console.log('✅ 数据删除成功\n');
  
  // 7. 保存到文件
  console.log('7. 测试保存到文件...');
  const data = sqlite.export();
  const buffer = Buffer.from(data);
  const dbPath = path.resolve('./test-full.db');
  fs.writeFileSync(dbPath, buffer);
  console.log('✅ 数据库保存到文件成功:', dbPath, '\n');
  
  // 8. 从文件读取
  console.log('8. 测试从文件读取...');
  const readBuffer = fs.readFileSync(dbPath);
  const uint8Array = new Uint8Array(readBuffer);
  const sqlite2 = new SQL.Database(uint8Array);
  const selectResult2 = sqlite2.exec("SELECT * FROM history");
  console.log('✅ 从文件读取成功');
  console.log('   记录数:', selectResult2.length, '\n');
  
  // 清理
  fs.unlinkSync(dbPath);
  sqlite.close();
  sqlite2.close();
  
  console.log('🎉 所有测试通过！SQLite 数据库工作正常。');
  console.log('💡 关键发现: sql.js 使用 sqlite.run() 和数组参数');
  
} catch (error: any) {
  console.error('\n❌ 测试失败!');
  console.error('错误信息:', error.message);
  console.error('错误堆栈:', error.stack);
}
