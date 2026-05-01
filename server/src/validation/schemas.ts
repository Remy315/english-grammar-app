/**
 * Zod Validation Schemas
 * 所有 API 输入验证规则集中管理
 */
import { z } from 'zod';

// XSS 攻击模式检测
const xssPattern = /<script|javascript:|on\w+\s*=/i;

// 基础文本验证（复用）
const textField = (fieldName: string) =>
  z.string({
    message: `${fieldName} 必须是字符串`,
  })
    .min(1, { message: `${fieldName} 不能为空` })
    .max(5000, { message: `${fieldName} 不能超过 5000 个字符` })
    .refine((text) => !xssPattern.test(text), {
      message: '输入内容包含不安全的内容，请移除脚本标签或 JavaScript 协议',
    });

/**
 * POST /api/v1/grammar/check
 */
export const grammarCheckSchema = z.object({
  text: textField('text'),
});

/**
 * POST /api/v1/grammar/verify
 */
export const verifyAnswerSchema = z.object({
  original: z.string().min(1).max(5000).optional(),
  userAnswer: textField('userAnswer'),
  correctAnswer: textField('correctAnswer'),
  alternatives: z.array(z.string().max(5000)).optional(),
});

/**
 * POST /api/v1/translate
 * Supports more languages: en, zh, ja, ko, fr, de, es, pt, ru, etc.
 */
export const translateSchema = z.object({
  text: textField('text'),
  targetLang: z.string().optional().default('en'),
  sourceLang: z.string().optional(),
});

/**
 * POST /api/v1/history/add
 */
export const addHistorySchema = z.object({
  userId: z.string().min(1, { message: 'userId 不能为空' }),
  type: z.enum(['grammar', 'translate'], {
    message: 'type 必须是 grammar 或 translate',
  }),
  original: textField('original'),
  result: z.string({ message: 'result 必须是字符串' })
    .min(1, { message: 'result 不能为空' })
    .max(10000, { message: 'result 不能超过 10000 个字符' }),
  metadata: z.record(z.string(), z.unknown()).optional(),
});

/**
 * GET /api/v1/history/:userId
 * 查询参数验证
 */
export const historyQuerySchema = z.object({
  limit: z.string().regex(/^\d+$/).transform(Number).pipe(
    z.number().min(1).max(100)
  ).optional().default('20'),
  offset: z.string().regex(/^\d+$/).transform(Number).pipe(
    z.number().min(0)
  ).optional().default('0'),
});
