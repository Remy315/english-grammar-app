/**
 * History Router
 * 使用 sql.js 持久化历史记录
 */
import { Router } from 'express';
import type { Request, Response } from 'express';
import { db } from '../db/index';
import { validateBody, validateParams, validateQuery } from '../middleware/validate';
import { addHistorySchema, historyQuerySchema } from '../validation/schemas';
import { v4 as uuidv4 } from 'uuid';
import dayjs from 'dayjs';

const router = Router();

/**
 * POST /api/v1/history/add
 * 添加历史记录
 */
router.post(
  '/add',
  validateBody(addHistorySchema),
  async (req: Request, res: Response) => {
    try {
      if (!db) {
        return res.status(503).json({ error: '数据库不可用，请稍后再试' });
      }

      const { userId, type, original, result, metadata } = req.body;

      const record = {
        id: uuidv4(),
        user_id: userId,
        type: type || 'translate',
        original,
        result,
        metadata: metadata ? JSON.stringify(metadata) : null,
        created_at: Math.floor(Date.now() / 1000),
      };

      await db.insert('history', record);

      // 为前端兼容性添加 camelCase 别名
      res.json({ success: true, record: { ...record, createdAt: record.created_at } });
    } catch (error: any) {
      console.error('Add history error:', error.message);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

/**
 * GET /api/v1/history/:userId
 * 获取用户历史记录
 */
router.get(
  '/:userId',
  validateQuery(historyQuerySchema),
  async (req: Request, res: Response) => {
    try {
      if (!db) {
        return res.status(503).json({ error: '数据库不可用，请稍后再试' });
      }

      const { userId } = req.params;
      const limit = parseInt(req.query.limit as string) || 50;
      const offset = parseInt(req.query.offset as string) || 0;

      // 查询记录
      const records = await db.select('history', {
        where: { user_id: userId },
        orderBy: { created_at: 'desc' },
        limit,
        offset,
      });

      // 查询总数
      const allRecords = await db.select('history', {
        where: { user_id: userId },
      });

      // 为前端兼容性添加 createdAt camelCase 别名
      const mappedRecords = (records || []).map(r => ({ ...r, createdAt: r.created_at }));
      res.json({
        records: mappedRecords,
        total: allRecords?.length || 0,
        limit,
        offset,
      });
    } catch (error: any) {
      console.error('Get history error:', error.message);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

/**
 * GET /api/v1/history/:userId/:recordId
 * 获取单条历史记录
 */
router.get(
  '/:userId/:recordId',
  async (req: Request, res: Response) => {
    try {
      if (!db) {
        return res.status(503).json({ error: '数据库不可用，请稍后再试' });
      }

      const { userId, recordId } = req.params;

      const records = await db.select('history', {
        where: { id: recordId },
      });

      const record = records && records[0];

      if (!record || record.user_id !== userId) {
        return res.status(404).json({ error: 'Record not found' });
      }

      res.json({ record });
    } catch (error: any) {
      console.error('Get record error:', error.message);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

/**
 * DELETE /api/v1/history/:userId/:recordId
 * 删除单条历史记录
 */
router.delete(
  '/:userId/:recordId',
  async (req: Request, res: Response) => {
    try {
      if (!db) {
        return res.status(503).json({ error: '数据库不可用，请稍后再试' });
      }

      const { userId, recordId } = req.params;

      // 先查询记录是否存在
      const records = await db.select('history', {
        where: { id: recordId },
      });

      const record = records && records[0];

      if (!record || record.user_id !== userId) {
        return res.status(404).json({ error: 'Record not found' });
      }

      // 删除记录
      await db.delete('history', { where: { id: recordId } });

      res.json({ success: true, message: 'Record deleted' });
    } catch (error: any) {
      console.error('Delete history error:', error.message);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

/**
 * DELETE /api/v1/history/:userId
 * 清空用户所有历史记录
 */
router.delete(
  '/:userId',
  async (req: Request, res: Response) => {
    try {
      if (!db) {
        return res.status(503).json({ error: '数据库不可用，请稍后再试' });
      }

      const { userId } = req.params;

      await db.delete('history', { where: { user_id: userId } });

      res.json({ success: true, message: 'History cleared' });
    } catch (error: any) {
      console.error('Clear history error:', error.message);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

export default router;
