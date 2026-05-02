/**
 * Grammar Check Router
 * 并行架构：LanguageTool API（免费）+ 本地规则，取并集去重
 */
import { Router } from 'express';
import type { Request, Response } from 'express';
import { validateBody } from '../middleware/validate';
import { strictLimiter } from '../middleware/rateLimit';
import { grammarCheckSchema, verifyAnswerSchema } from '../validation/schemas';
import { checkGrammarSimple } from './grammar-simple';

const router = Router();

interface GrammarMatch {
  original: string;
  replacement: string;
  index: number;
  length: number;
  type: string;
  message: string;
  context: string;
}

// 缓存配置
interface GrammarCacheEntry {
  matches: GrammarMatch[];
  correctedText: string;
  timestamp: number;
  provider: string;
}
const grammarCache = new Map<string, GrammarCacheEntry>();
const GRAMMAR_CACHE_TTL = 30 * 60 * 1000; // 30分钟
const GRAMMAR_CACHE_MAX_SIZE = 300;
const MAX_TEXT_LENGTH = 5000;

// LanguageTool 重试配置
const LT_MAX_RETRIES = 3;
const LT_RETRY_DELAY_BASE = 1000; // 基础延迟 1秒
const LT_API_TIMEOUT = 5000; // 单次请求超时

const LANGUAGETOOL_API_URL = process.env.LANGUAGETOOL_API_URL || 'https://api.languagetool.org/v2/check';

/**
 * 延迟函数（用于重试间隔）
 */
function delay(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * 清理过期缓存
 */
function cleanExpiredGrammarCache(): void {
  const now = Date.now();
  let deleted = 0;
  for (const [key, entry] of grammarCache.entries()) {
    if (now - entry.timestamp > GRAMMAR_CACHE_TTL) {
      grammarCache.delete(key);
      deleted++;
    }
  }
  if (grammarCache.size > GRAMMAR_CACHE_MAX_SIZE) {
    const entries = Array.from(grammarCache.entries());
    entries.sort((a, b) => a[1].timestamp - b[1].timestamp);
    const toDelete = entries.slice(0, grammarCache.size - GRAMMAR_CACHE_MAX_SIZE);
    for (const [key] of toDelete) {
      grammarCache.delete(key);
      deleted++;
    }
  }
  if (deleted > 0) {
    console.log(`🧹 Cleaned ${deleted} expired grammar cache entries`);
  }
}

// ====== LanguageTool API（免费公共 API，无需 Key） ======

interface LTMatch {
  message: string;
  shortMessage: string;
  offset: number;
  length: number;
  replacements: Array<{ value: string }>;
  rule: {
    id: string;
    description: string;
    issueType: string;
    category: { id: string; name: string };
  };
}

/**
 * 调用 LanguageTool 公共 API 进行语法检查（带重试机制）
 * 免费，无需 API Key
 */
async function checkWithLanguageTool(text: string): Promise<{ matches: GrammarMatch[]; corrected: string } | null> {
  let lastError: Error | null = null;

  for (let attempt = 0; attempt < LT_MAX_RETRIES; attempt++) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), LT_API_TIMEOUT);

      const resp = await fetch(LANGUAGETOOL_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `text=${encodeURIComponent(text)}&language=en-US&enabledOnly=false`,
        signal: controller.signal,
      });
      clearTimeout(timeout);

      if (!resp.ok) {
        console.warn(`⚠️ LanguageTool API returned ${resp.status}`);
        // HTTP 错误不重试（非瞬态错误）
        return null;
      }

      const data = await resp.json() as { matches: LTMatch[] };
      const matches: GrammarMatch[] = [];
      let correctedText = text;

      // 从后往前排序，逐个应用替换
      const sorted = data.matches
        .filter(m => m.replacements && m.replacements.length > 0)
        .sort((a, b) => b.offset - a.offset);

      for (const m of sorted) {
        const { offset, length, replacements, message, rule } = m;
        const original = text.substring(offset, offset + length);
        const replacement = replacements[0].value;

        if (!original || !replacement) continue;

        matches.push({
          original,
          replacement,
          index: offset,
          length,
          type: mapLTType(rule.category.id, rule.issueType),
          message,
          context: buildContext(text, offset, length),
        });

        correctedText =
          correctedText.substring(0, offset) +
          replacement +
          correctedText.substring(offset + length);
      }

      matches.sort((a, b) => a.index - b.index);
      console.log(`✅ LanguageTool found ${matches.length} issues (attempt ${attempt + 1})`);
      return { matches, corrected: correctedText };
    } catch (err: any) {
      lastError = err;
      
      if (err.name === 'AbortError') {
        console.warn(`⚠️ LanguageTool attempt ${attempt + 1}/${LT_MAX_RETRIES} timed out`);
      } else {
        console.warn(`⚠️ LanguageTool attempt ${attempt + 1}/${LT_MAX_RETRIES} error:`, err.message);
      }

      // 如果不是最后一次尝试，等待后重试
      if (attempt < LT_MAX_RETRIES - 1) {
        const delayMs = LT_RETRY_DELAY_BASE * Math.pow(2, attempt);
        console.log(`🔄 Retrying LanguageTool in ${delayMs}ms...`);
        await delay(delayMs);
      }
    }
  }

  console.warn(`❌ LanguageTool failed after ${LT_MAX_RETRIES} attempts:`, lastError?.message);
  return null;
}

function mapLTType(category: string, issueType: string): string {
  if (category === 'TYPOS') return 'spelling';
  if (issueType === 'misspelling') return 'spelling';
  if (category === 'PUNCTUATION') return 'punctuation';
  if (category === 'CASING') return 'capitalization';
  if (category === 'STYLE') return 'style';
  return 'grammar';
}

function buildContext(text: string, index: number, length: number): string {
  const ctxStart = Math.max(0, index - 10);
  const ctxEnd = Math.min(text.length, index + length + 10);
  const prefix = ctxStart > 0 ? '...' : '';
  const suffix = ctxEnd < text.length ? '...' : '';
  return prefix + text.substring(ctxStart, ctxEnd) + suffix;
}

// ====== 结果合并 ======

/**
 * 合并 LanguageTool 和本地规则的结果
 * 策略：先取 LT 结果，再用本地规则补漏（按位置去重）
 */
function mergeResults(
  ltResult: { matches: GrammarMatch[]; corrected?: string } | null,
  localResult: { matches: GrammarMatch[]; corrected: string },
  originalText: string
): { matches: GrammarMatch[]; corrected: string; provider: string } {
  if (!ltResult || ltResult.matches.length === 0) {
    return { ...localResult, provider: 'local' };
  }

  // 以 LanguageTool 结果为主
  const merged = [...ltResult.matches];
  const usedPositions = new Set<string>();

  // 记录 LT 已经覆盖的位置范围
  for (const m of ltResult.matches) {
    const key = `${m.index}:${m.length}`;
    usedPositions.add(key);
  }

  // 用本地规则补漏
  let localAdded = 0;
  for (const m of localResult.matches) {
    const key = `${m.index}:${m.length}`;
    if (!usedPositions.has(key)) {
      merged.push(m);
      usedPositions.add(key);
      localAdded++;
    }
  }

  if (localAdded > 0) {
    console.log(`📋 Local rules added ${localAdded} extra issues`);
  }

  // 按位置排序
  merged.sort((a, b) => a.index - b.index);

  // 从原始文本重新构建修正文本（避免重复替换）
  // 对所有匹配（LT + 本地）从后往前应用到原始文本
  const sortedForReplace = [...merged].sort((a, b) => b.index - a.index);
  let corrected = originalText;
  for (const m of sortedForReplace) {
    corrected =
      corrected.substring(0, m.index) +
      m.replacement +
      corrected.substring(m.index + m.length);
  }

  return { matches: merged, corrected, provider: 'hybrid' };
}

// ====== 路由 ======

/**
 * POST /api/v1/grammar/check
 * 并行执行 LanguageTool API + 本地规则，合并去重后返回
 */
router.post(
  '/check',
  strictLimiter,
  validateBody(grammarCheckSchema),
  async (req: Request, res: Response) => {
    try {
      const { text } = req.body;

      // 长度检查
      if (text.length > MAX_TEXT_LENGTH) {
        return res.status(400).json({
          error: '文本过长',
          message: `文本长度不能超过 ${MAX_TEXT_LENGTH} 个字符`,
          maxLength: MAX_TEXT_LENGTH,
          currentLength: text.length,
        });
      }

      // 检查缓存
      const cacheKey = `grammar|${text}`;
      const cached = grammarCache.get(cacheKey);
      if (cached && Date.now() - cached.timestamp < GRAMMAR_CACHE_TTL) {
        return res.json({
          original: text,
          corrected: cached.correctedText,
          matches: cached.matches,
          matchCount: cached.matches.length,
          provider: cached.provider,
          cached: true,
          timestamp: new Date().toISOString(),
        });
      }

      console.log('📝 Running grammar check (parallel)...');

      // 并行执行 LanguageTool（网络）和本地规则
      const [ltResult, localResult] = await Promise.all([
        checkWithLanguageTool(text),
        Promise.resolve(checkGrammarSimple(text)),
      ]);

      // 合并结果
      const { matches, corrected, provider } = mergeResults(ltResult, localResult, text);

      console.log(`✅ Grammar check complete (${provider}): ${matches.length} issues found`);

      // 保存到缓存
      grammarCache.set(cacheKey, {
        matches,
        correctedText: corrected,
        timestamp: Date.now(),
        provider,
      });

      // 定期清理
      if (Math.random() < 0.1) {
        cleanExpiredGrammarCache();
      }

      res.json({
        original: text,
        corrected,
        matches,
        matchCount: matches.length,
        provider,
        cached: false,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      console.error('Grammar check error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

/**
 * POST /api/v1/grammar/verify
 * 验证用户答案
 */
router.post(
  '/verify',
  validateBody(verifyAnswerSchema),
  (req: Request, res: Response) => {
    try {
      const { userAnswer, correctAnswer, alternatives } = req.body;

      const normalizedUser = userAnswer.trim().toLowerCase();
      const normalizedCorrect = correctAnswer.trim().toLowerCase();

      // 精确匹配
      if (normalizedUser === normalizedCorrect) {
        return res.json({
          isCorrect: true,
          score: 100,
          feedback: 'Perfect! Your answer is correct.',
          suggestions: [],
        });
      }

      // 多答案匹配
      const allAnswers = [correctAnswer, ...(alternatives || [])];
      for (const alt of allAnswers) {
        if (normalizedUser === alt.trim().toLowerCase()) {
          return res.json({
            isCorrect: true,
            score: 100,
            feedback: 'Correct! This is an acceptable answer.',
            suggestions: [],
          });
        }
      }

      // 编辑距离相似度
      const similarity = calculateSimilarity(normalizedUser, normalizedCorrect);
      const suggestions = [];
      if (similarity >= 0.7) {
        suggestions.push('Check your spelling and punctuation.');
      }
      if (similarity >= 0.5) {
        suggestions.push('Review the grammar structure.');
      }

      res.json({
        isCorrect: false,
        score: Math.round(similarity * 100),
        feedback: `Your answer is ${Math.round(similarity * 100)}% similar to the correct answer.`,
        suggestions,
        correctAnswer,
      });
    } catch (error) {
      console.error('Verify error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// 编辑距离计算
function calculateSimilarity(str1: string, str2: string): number {
  const longer = str1.length > str2.length ? str1 : str2;
  const shorter = str1.length > str2.length ? str2 : str1;
  if (longer.length === 0) return 1.0;
  return (longer.length - levenshteinDistance(longer, shorter)) / longer.length;
}

function levenshteinDistance(str1: string, str2: string): number {
  const matrix: number[][] = [];
  for (let i = 0; i <= str2.length; i++) {
    matrix[i] = [i];
  }
  for (let j = 0; j <= str1.length; j++) {
    matrix[0][j] = j;
  }
  for (let i = 1; i <= str2.length; i++) {
    for (let j = 1; j <= str1.length; j++) {
      if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(matrix[i - 1][j - 1] + 1, matrix[i][j - 1] + 1, matrix[i - 1][j] + 1);
      }
    }
  }
  return matrix[str2.length][str1.length];
}

export default router;
