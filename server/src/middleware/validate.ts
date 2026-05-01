/**
 * Validation Middleware
 * 使用 Zod schema 验证请求输入，返回结构化错误响应
 */
import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import type { ZodType } from 'zod';

/**
 * 通用验证中间件工厂
 * @param schema Zod schema 用于验证 req.body
 * @param source 验证来源：body | query | params
 */
export function validateBody<T extends ZodType>(schema: T) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const result = schema.parse(req.body);
      // 用验证后的数据安全替换（类型已校验）
      req.body = result;
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        const fieldErrors = err.issues.map((e: any) => ({
          field: e.path.join('.'),
          message: e.message,
          code: e.code,
        }));
        res.status(400).json({
          error: '输入验证失败',
          details: fieldErrors,
        });
        return;
      }
      next(err);
    }
  };
}

/**
 * 验证查询参数
 */
export function validateQuery<T extends ZodType>(schema: T) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const result = schema.parse(req.query);
      req.query = result as any;
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        const fieldErrors = err.issues.map((e: any) => ({
          field: e.path.join('.'),
          message: e.message,
          code: e.code,
        }));
        res.status(400).json({
          error: '查询参数验证失败',
          details: fieldErrors,
        });
        return;
      }
      next(err);
    }
  };
}

/**
 * 验证路由参数
 */
export function validateParams<T extends ZodType>(schema: T) {
  return (req: Request, res: Response, next: NextFunction): void => {
    try {
      const result = schema.parse(req.params);
      req.params = result as any;
      next();
    } catch (err) {
      if (err instanceof ZodError) {
        const fieldErrors = err.issues.map((e: any) => ({
          field: e.path.join('.'),
          message: e.message,
          code: e.code,
        }));
        res.status(400).json({
          error: '路由参数验证失败',
          details: fieldErrors,
        });
        return;
      }
      next(err);
    }
  };
}
