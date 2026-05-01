/**
 * SQLite 数据库初始化脚本
 * 使用 sql.js（已在依赖中）创建数据库和表结构
 */
import * as fs from 'fs';
import * as path from 'path';
import * as url from 'url';

// 获取当前文件目录
const __filename = url.fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// 数据库文件路径
const dbPath = path.join(__dirname, '..', '..', 'grammarfloat.db');

console.log('📦 正在初始化 SQLite 数据库...');
console.log(`📍 数据库路径: ${dbPath}`);

async function main() {
  try {
    // 动态导入 sql.js
    const initSqlJs = (await import('sql.js')).default;
    const SQL = await initSqlJs();

    let db: any;
    if (fs.existsSync(dbPath)) {
      const buffer = fs.readFileSync(dbPath);
      db = new SQL.Database(new Uint8Array(buffer));
      console.log('✅ 数据库文件已存在，已加载');
    } else {
      db = new SQL.Database();
      console.log('✅ 新数据库已创建');
    }

    // 创建 history 表
    db.exec(`
      CREATE TABLE IF NOT EXISTS history (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT 'translate',
        original TEXT NOT NULL,
        result TEXT NOT NULL,
        metadata TEXT,
        created_at INTEGER NOT NULL
      );
    `);

    // 创建索引
    try {
      db.exec("CREATE INDEX IF NOT EXISTS idx_history_user_id ON history(user_id);");
      db.exec("CREATE INDEX IF NOT EXISTS idx_history_created_at ON history(created_at DESC);");
    } catch (e) {
      // 忽略索引创建错误
    }

    console.log('✅ history 表创建成功');

    // 保存到磁盘
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(dbPath, buffer);
    console.log('💾 数据库已保存到磁盘');

    // 查看表信息
    const tables = db.exec("SELECT name FROM sqlite_master WHERE type='table'");
    console.log('📊 数据库中的表:', tables);

    db.close();
    console.log('🔌 数据库连接已关闭');
    console.log('🎉 数据库初始化完成！');
  } catch (error) {
    console.error('❌ 初始化失败:', (error as Error).message);
    process.exit(1);
  }
}

main();
