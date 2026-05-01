/**
 * Database Connection - 使用 sql.js (纯 JavaScript)
 * 不依赖 Drizzle ORM，直接使用 sql.js API
 * 数据持久化到磁盘
 */
import * as fs from 'fs';
import * as path from 'path';

const SQLITE_PATH = process.env.SQLITE_PATH || './grammarfloat.db';

let sqliteInstance: any = null;
let saveTimer: NodeJS.Timeout | null = null;
let isDirty = false;
let initPromise: Promise<void> | null = null;

/**
 * 初始化数据库
 */
async function initDatabase(): Promise<void> {
  try {
    // 动态导入 sql.js
    const initSqlJs = (await import('sql.js')).default;
    const SQL = await initSqlJs();

    const dbPath = path.resolve(SQLITE_PATH);

    if (fs.existsSync(dbPath)) {
      // 读取现有的数据库文件
      const buffer = fs.readFileSync(dbPath);
      const data = new Uint8Array(buffer);
      sqliteInstance = new SQL.Database(data);
      console.log(`✅ SQLite 数据库加载成功: ${dbPath}`);
    } else {
      // 创建新数据库
      sqliteInstance = new SQL.Database();
      console.log(`✅ SQLite 数据库创建成功: ${dbPath}`);
    }

    // 创建表（如果不存在）
    sqliteInstance.exec(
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

    // 创建索引
    try {
      sqliteInstance.exec("CREATE INDEX IF NOT EXISTS idx_history_user_id ON history(user_id);");
      sqliteInstance.exec("CREATE INDEX IF NOT EXISTS idx_history_created_at ON history(created_at DESC);");
    } catch (e) {
      // 忽略索引创建错误
    }

    console.log('✅ history 表已就绪');

    // 启动自动保存
    startAutoSave();

  } catch (error: any) {
    console.error('❌ SQLite 数据库连接失败:', error.message);
    console.warn('⚠️  数据库功能将不可用，但核心功能可正常使用');
  }
}

/**
 * 等待数据库初始化完成
 */
async function ensureReady(): Promise<void> {
  if (sqliteInstance) return;
  if (initPromise) {
    await initPromise;
  }
  if (!sqliteInstance) {
    throw new Error('数据库未连接');
  }
}

/**
 * 启动自动保存定时器
 */
function startAutoSave() {
  if (saveTimer) return;
  saveTimer = setInterval(() => {
    if (isDirty && sqliteInstance) {
      saveDatabase();
    }
  }, 5000);
}

/**
 * 保存数据库到磁盘
 */
function saveDatabase() {
  if (!sqliteInstance) return;
  try {
    const data = sqliteInstance.export();
    const buffer = Buffer.from(data);
    const dbPath = path.resolve(SQLITE_PATH);
    fs.writeFileSync(dbPath, buffer);
    isDirty = false;
    console.log('💾 数据库已保存到磁盘');
  } catch (error: any) {
    console.error('❌ 保存数据库失败:', error.message);
  }
}

/**
 * 标记数据库为脏（有未保存的更改）
 */
function markDirty() {
  isDirty = true;
}

// 延迟初始化数据库（启动时自动调用）
initPromise = initDatabase();

/**
 * 数据库操作封装 - 使用 sql.js 正确的 API
 */
const db = {
  /**
   * 插入历史记录
   */
  insert: async (table: string, data: any) => {
    await ensureReady();

    const { id, user_id, type, original, result, metadata, created_at } = data;
    sqliteInstance.run(
      "INSERT INTO history (id, user_id, type, original, result, metadata, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      [id, user_id, type, original, result, metadata, created_at]
    );
    markDirty();
    return data;
  },

  /**
   * 查询历史记录
   */
  select: async (table: string, options: any = {}) => {
    await ensureReady();

    let sql = "SELECT * FROM history";
    const params: any[] = [];
    const whereClauses: string[] = [];

    if (options.where) {
      if (options.where.user_id) {
        whereClauses.push("user_id = ?");
        params.push(options.where.user_id);
      }
      if (options.where.id) {
        whereClauses.push("id = ?");
        params.push(options.where.id);
      }
    }

    if (whereClauses.length > 0) {
      sql += " WHERE " + whereClauses.join(" AND ");
    }

    if (options.orderBy) {
      if (options.orderBy.created_at === 'desc') {
        sql += " ORDER BY created_at DESC";
      }
    }

    if (options.limit) {
      sql += " LIMIT ?";
      params.push(options.limit);
    }

    if (options.offset) {
      sql += " OFFSET ?";
      params.push(options.offset);
    }

    // 使用 prepare + bind + step + getAsObject 方式查询
    // 注意：不直接使用 stmt.all(params)，因为在某些 sql.js 版本中行为不一致
    const stmt = sqliteInstance.prepare(sql);
    try {
      if (params.length > 0) {
        stmt.bind(params);
      }
      const rows: any[] = [];
      while (stmt.step()) {
        rows.push(stmt.getAsObject());
      }
      return rows;
    } finally {
      stmt.free();
    }
  },

  /**
   * 删除历史记录
   */
  delete: async (table: string, options: any = {}) => {
    await ensureReady();

    let sql = "DELETE FROM history";
    const params: any[] = [];
    const whereClauses: string[] = [];

    if (options.where) {
      if (options.where.id) {
        whereClauses.push("id = ?");
        params.push(options.where.id);
      }
      if (options.where.user_id) {
        whereClauses.push("user_id = ?");
        params.push(options.where.user_id);
      }
    }

    if (whereClauses.length > 0) {
      sql += " WHERE " + whereClauses.join(" AND ");
    }

    const stmt = sqliteInstance.prepare(sql);
    try {
      const result = stmt.run(params);
      markDirty();
      return { changes: result.changes };
    } finally {
      stmt.free();
    }
  }
};

// 导出
export { db, sqliteInstance as sqlite };

/**
 * 检查数据库连接
 */
export async function testConnection(): Promise<boolean> {
  await ensureReady();
  if (!sqliteInstance) return false;
  try {
    const stmt = sqliteInstance.prepare("SELECT 1");
    stmt.get();
    console.log('✅ 数据库连接正常 (SQLite/sql.js)');
    return true;
  } catch (error: any) {
    console.error('❌ 数据库连接失败:', error.message);
    return false;
  }
}

/**
 * 优雅关闭数据库连接
 */
export async function closeConnection(): Promise<void> {
  try {
    if (saveTimer) {
      clearInterval(saveTimer);
      saveTimer = null;
    }

    if (sqliteInstance) {
      saveDatabase();
      sqliteInstance.close();
      console.log('🔌 SQLite 数据库连接已关闭');
    }
  } catch (error: any) {
    console.error('❌ 关闭数据库连接时出错:', error.message);
  }
}
