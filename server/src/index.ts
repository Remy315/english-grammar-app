// 必须在任何其他代码之前加载 .env 文件
import 'dotenv/config';

import express from "express";
import type { Request, Response, NextFunction } from "express";
import cors from "cors";
import compression from "compression";
import { generalLimiter } from "./middleware/rateLimit.js";
import { testConnection } from "./db/index.js";

const app = express();
const port = process.env.PORT || 9091;

// Security: Global rate limiting (applied to all routes)
app.use(generalLimiter);

// 性能优化：响应压缩（减少传输数据量 60-70%）
app.use(compression({
  filter: (req, res) => {
    // 压缩所有响应
    return true;
  },
  threshold: 1024, // 只有大于 1KB 的响应才压缩
  compress: {
    brotli: {
      enabled: true,
      zlib: {
        level: 6, // 平衡速度和压缩率
      },
    },
  },
}));

// 性能优化：全局请求超时（30秒）
app.use((req: Request, res: Response, next: NextFunction) => {
  req.setTimeout(30000, () => {
    if (!res.headersSent) {
      console.warn(`⏱️ Request timeout: ${req.method} ${req.url}`);
      res.status(408).json({ 
        error: '请求超时，请稍后再试',
        path: req.url,
        method: req.method,
        timestamp: new Date().toISOString(),
      });
    }
  });
  next();
});

// Middleware
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// Health check
app.get('/api/v1/health', (req, res) => {
  console.log('Health check success');
  res.status(200).json({ 
    status: 'ok',
    timestamp: new Date().toISOString(),
    database: process.env.DATABASE_URL ? 'configured' : 'not configured',
  });
});

// Import routes
import grammarRouter from './routes/grammar.js';
import translateRouter from './routes/translate.js';
import historyRouter from './routes/history.js';
import ocrRouter from './routes/ocr.js';

// Mount routes (specific rate limiters are applied inside each route)
app.use('/api/v1/grammar', grammarRouter);
app.use('/api/v1/translate', translateRouter);
app.use('/api/v1/history', historyRouter);
app.use('/api/v1/ocr', ocrRouter);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// Error handler
app.use((err: Error, req: Request, res: Response, next: NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Internal server error' });
});

// Start server
app.listen(port, async () => {
  console.log(`🚀 GrammarFloat API server listening at http://localhost:${port}/`);
  
  // 根据数据库类型测试连接
  const dbType = process.env.DB_TYPE || 'sqlite';
  
  try {
    if (dbType === 'postgres') {
      // PostgreSQL 需要 DATABASE_URL
      if (process.env.DATABASE_URL) {
        await testConnection();
        console.log('✅ PostgreSQL database connected successfully');
      } else {
        console.warn('⚠️  DATABASE_URL not set, PostgreSQL connection unavailable');
      }
    } else if (dbType === 'sqlite') {
      // SQLite 不需要 DATABASE_URL
      await testConnection();
      console.log('✅ SQLite database connected successfully');
    } else {
      console.log(`ℹ️  Database type: ${dbType}`);
      await testConnection();
    }
  } catch (error) {
    console.error('❌ Database connection failed:', error);
  }
});

// Graceful shutdown
process.on('SIGTERM', async () => {
  console.log('SIGTERM received, shutting down gracefully...');
  const { closeConnection } = await import('./db/index.js');
  await closeConnection();
  process.exit(0);
});

process.on('SIGINT', async () => {
  console.log('SIGINT received, shutting down gracefully...');
  const { closeConnection } = await import('./db/index.js');
  await closeConnection();
  process.exit(0);
});
