/**
 * Rate Limiting Middleware
 * 防止 API 滥用和暴力攻击
 */
import rateLimit from 'express-rate-limit';
import type { Request, Response } from 'express';

/**
 * 通用速率限制器
 * 适用于大多数 API 端点
 * 100 次请求 / 15 分钟
 */
export const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 分钟
  max: 100, // 每个 IP 最多 100 次请求
  message: {
    error: '请求过于频繁，请稍后再试',
    retryAfter: '15 分钟后可重新请求',
  },
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: false,
});

/**
 * 严格速率限制器
 * 适用于资源消耗较大的端点（语法检查）
 * 20 次请求 / 小时
 */
export const strictLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 小时
  max: 20, // 每个 IP 最多 20 次请求
  message: {
    error: '语法检查请求次数已达上限，请稍后再试',
    retryAfter: '1 小时后可重新请求',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * 翻译速率限制器
 * 适用于翻译端点
 * 50 次请求 / 小时
 */
export const translateLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 小时
  max: 50, // 每个 IP 最多 50 次请求
  message: {
    error: '翻译请求次数已达上限，请稍后再试',
    retryAfter: '1 小时后可重新请求',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * 历史记录读取限制器
 * 防止历史接口被刷
 * 200 次请求 / 15 分钟
 */
export const historyLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 200,
  message: {
    error: '历史记录请求过于频繁，请稍后再试',
  },
  standardHeaders: true,
  legacyHeaders: false,
});
