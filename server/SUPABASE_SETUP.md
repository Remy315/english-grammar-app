# Supabase 数据库设置指南

## 第一步：创建 Supabase 项目

1. 访问 https://supabase.com 并登录
2. 点击 "New Project"
3. 填写项目名称（如 `grammarfloat`）
4. 设置数据库密码（请妥善保管）
5. 选择区域（建议选择离用户最近的）
6. 点击 "Create new project"

## 第二步：获取数据库连接字符串

1. 在项目仪表板，点击左侧 **Settings** > **Database**
2. 在 **Connection string** 部分：
   - 选择 **URI** 格式
   - 将 `YOUR-PASSWORD` 替换为你的数据库密码
   - 复制完整的连接字符串

示例格式：
```
postgresql://postgres:你的密码@db.xxxxx.supabase.co:5432/postgres
```

3. 将连接字符串填入 `server/.env` 的 `DATABASE_URL` 字段

## 第三步：创建 history 表

在 Supabase 仪表板，点击左侧 **SQL Editor**，执行以下 SQL：

```sql
-- 创建 history 表
CREATE TABLE IF NOT EXISTS history (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id VARCHAR(255) NOT NULL,
  type VARCHAR(50) NOT NULL CHECK (type IN ('grammar', 'translate')),
  original TEXT NOT NULL,
  result TEXT NOT NULL,
  metadata JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 创建索引以提高查询性能
CREATE INDEX IF NOT EXISTS idx_history_user_id ON history(user_id);
CREATE INDEX IF NOT EXISTS idx_history_created_at ON history(created_at DESC);

-- 可选：启用行级安全（推荐）
ALTER TABLE history ENABLE ROW LEVEL SECURITY;

-- 可选：创建策略（让用户可以只访问自己的数据）
CREATE POLICY "Users can view own history"
  ON history FOR SELECT
  USING (auth.uid()::text = user_id);

CREATE POLICY "Users can insert own history"
  ON history FOR INSERT
  WITH CHECK (auth.uid()::text = user_id);

CREATE POLICY "Users can delete own history"
  ON history FOR DELETE
  USING (auth.uid()::text = user_id);
```

## 第四步：测试连接

启动服务器，查看是否显示 `✅ 数据库连接成功`：

```bash
cd server
pnpm dev
```

## 第五步：生成迁移文件（可选）

如果需要使用 Drizzle Kit 管理数据库迁移：

```bash
# 生成迁移文件
pnpm drizzle-kit push

# 或使用 generate + migrate（更安全的生产环境做法）
pnpm drizzle-kit generate
pnpm drizzle-kit migrate
```

在 `package.json` 中添加脚本：

```json
{
  "scripts": {
    "db:push": "drizzle-kit push",
    "db:generate": "drizzle-kit generate",
    "db:migrate": "node -r tsx/esm drizzle/migrate.ts"
  }
}
```
