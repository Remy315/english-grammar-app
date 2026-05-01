/**
 * 测试 SQLite 数据库是否正常工作
 */
import initSqlJs from 'sql.js';

console.log('开始测试 SQLite 数据库...');

try {
  // 初始化 sql.js
  const SQL = await initSqlJs();
  console.log('✅ sql.js 加载成功');
  
  // 创建内存数据库
  const db = new SQL.Database();
  console.log('✅ 数据库实例创建成功');
  
  // 创建测试表
  db.exec(`
    CREATE TABLE test (
      id INTEGER PRIMARY KEY,
      name TEXT
    );
  `);
  console.log('✅ 测试表创建成功');
  
  // 插入数据
  const stmt = db.prepare('INSERT INTO test (name) VALUES (?)');
  stmt.run(['test1']);
  stmt.run(['test2']);
  console.log('✅ 数据插入成功');
  
  // 查询数据
  const result = db.exec('SELECT * FROM test');
  console.log('✅ 数据查询成功:', JSON.stringify(result));
  
  // 导出到文件
  const data = db.export();
  const buffer = Buffer.from(data);
  const fs = await import('fs');
  fs.writeFileSync('./test.db', buffer);
  console.log('✅ 数据库保存到文件成功: ./test.db');
  
  // 读取文件
  const readData = fs.readFileSync('./test.db');
  const uint8Array = new Uint8Array(readData);
  const db2 = new SQL.Database(uint8Array);
  const result2 = db2.exec('SELECT * FROM test');
  console.log('✅ 从文件读取数据库成功:', JSON.stringify(result2));
  
  console.log('\n🎉 所有测试通过！SQLite 数据库工作正常。');
  
  // 清理
  fs.unlinkSync('./test.db');
  db.close();
  db2.close();
  
} catch (error: any) {
  console.error('❌ 测试失败:', error.message);
  console.error('错误堆栈:', error.stack);
}
