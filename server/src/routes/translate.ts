import express from 'express';
import type { Request, Response } from 'express';
import { validateBody } from '../middleware/validate';
import { translateLimiter } from '../middleware/rateLimit';
import { translateSchema } from '../validation/schemas';
import translate from 'google-translate-api-x';

const router = express.Router();

// Translation API configuration
const TRANSLATE_PROVIDER = process.env.TRANSLATE_PROVIDER || 'libretranslate';
const LIBRETRANSLATE_URL = process.env.LIBRETRANSLATE_URL || 'https://libretranslate.com/translate';
const DEEPSEEK_API_KEY = process.env.DEEPSEEK_API_KEY;
const DEEPSEEK_BASE_URL = process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com';

// 性能优化：缓存配置
interface CacheEntry {
  translatedText: string;
  timestamp: number;
  provider: string;
}
const translationCache = new Map<string, CacheEntry>();
const CACHE_TTL = 60 * 60 * 1000; // 1小时
const CACHE_MAX_SIZE = 500;

// 性能优化：请求去重（防止并发相同请求）
const pendingTranslations = new Map<string, Promise<string>>();

// 性能优化：API 超时配置
const API_TIMEOUT = 10000; // 10秒

// Fallback dictionary for offline use - 大幅扩充
const fallbackDictionary: Record<string, string> = {
  // 基础问候
  'hello': '你好', 'hi': '你好', 'hey': '嘿', 'goodbye': '再见', 'bye': '再见',
  'good morning': '早上好', 'good afternoon': '下午好', 'good evening': '晚上好', 'good night': '晚安',
  'how are you': '你好吗', 'i am fine': '我很好', 'nice to meet you': '很高兴认识你',
  'see you later': '回头见', 'see you': '再见',
  'how are you doing': '你怎么样', 'what is up': '怎么了', 'long time no see': '好久不见',

  // 礼貌用语
  'please': '请', 'thank you': '谢谢', 'thanks': '谢谢', 'sorry': '对不起',
  'excuse me': '打扰一下', 'no problem': '没问题', 'you are welcome': '不客气',
  'my pleasure': '我的荣幸', 'never mind': '没关系', 'it is okay': '没关系',

  // 常见动词
  'help': '帮助', 'go': '去', 'come': '来', 'eat': '吃', 'drink': '喝',
  'sleep': '睡觉', 'walk': '走路', 'run': '跑', 'sit': '坐', 'stand': '站',
  'read': '阅读', 'write': '写', 'listen': '听', 'speak': '说', 'talk': '谈话',
  'see': '看见', 'watch': '观看', 'look': '看', 'make': '做', 'do': '做',
  'have': '有', 'get': '得到', 'take': '拿', 'give': '给', 'put': '放',
  'find': '找到', 'keep': '保持', 'know': '知道', 'think': '认为', 'want': '想要',
  'need': '需要', 'like': '喜欢', 'love': '爱', 'hate': '讨厌', 'hope': '希望',
  'work': '工作', 'study': '学习', 'learn': '学习', 'teach': '教', 'play': '玩',
  'buy': '买', 'sell': '卖', 'pay': '支付', 'use': '使用', 'open': '打开',
  'close': '关闭', 'start': '开始', 'stop': '停止', 'wait': '等待', 'try': '尝试',

  // 名词 - 人物
  'person': '人', 'people': '人们', 'man': '男人', 'woman': '女人',
  'boy': '男孩', 'girl': '女孩', 'child': '孩子', 'baby': '婴儿',
  'friend': '朋友', 'family': '家人', 'mother': '母亲', 'father': '父亲',
  'sister': '姐妹', 'brother': '兄弟', 'teacher': '老师', 'student': '学生',

  // 名词 - 日常
  'water': '水', 'food': '食物', 'tea': '茶', 'coffee': '咖啡', 'milk': '牛奶',
  'bread': '面包', 'rice': '米饭', 'meat': '肉', 'fruit': '水果', 'vegetable': '蔬菜',
  'book': '书', 'pen': '笔', 'phone': '电话', 'computer': '电脑', 'car': '汽车',
  'house': '房子', 'home': '家', 'room': '房间', 'door': '门', 'window': '窗户',
  'table': '桌子', 'chair': '椅子', 'bed': '床', 'key': '钥匙', 'bag': '包',
  'shoes': '鞋子', 'clothes': '衣服', 'watch': '手表', 'money': '钱', 'card': '卡',

  // 时间
  'time': '时间', 'day': '天', 'night': '夜晚', 'week': '周', 'month': '月', 'year': '年',
  'today': '今天', 'tomorrow': '明天', 'yesterday': '昨天',
  'morning': '早上', 'afternoon': '下午', 'evening': '晚上',
  'now': '现在', 'later': '以后', 'soon': '很快', 'always': '总是', 'never': '从不',
  'monday': '周一', 'tuesday': '周二', 'wednesday': '周三',
  'thursday': '周四', 'friday': '周五', 'saturday': '周六', 'sunday': '周日',

  // 形容词
  'good': '好', 'bad': '坏', 'big': '大', 'small': '小', 'hot': '热', 'cold': '冷',
  'new': '新', 'old': '旧', 'young': '年轻', 'beautiful': '美丽', 'ugly': '丑',
  'happy': '快乐', 'sad': '伤心', 'angry': '生气', 'tired': '累', 'hungry': '饿',
  'thirsty': '渴', 'sick': '生病', 'healthy': '健康', 'rich': '富有', 'poor': '贫穷',
  'cheap': '便宜', 'expensive': '昂贵', 'fast': '快', 'slow': '慢', 'easy': '容易',
  'difficult': '困难', 'important': '重要', 'possible': '可能', 'necessary': '必要',

  // 地点
  'school': '学校', 'hospital': '医院', 'bank': '银行', 'shop': '商店',
  'market': '市场', 'restaurant': '餐厅', 'hotel': '酒店', 'airport': '机场',
  'station': '车站', 'park': '公园', 'office': '办公室', 'library': '图书馆',
  'museum': '博物馆', 'cinema': '电影院', 'theater': '剧院',

  // 数字和疑问词
  'what': '什么', 'who': '谁', 'where': '哪里', 'when': '什么时候',
  'why': '为什么', 'how': '如何', 'which': '哪个', 'how much': '多少钱',
  'how many': '多少个', 'how long': '多久', 'how far': '多远', 'yes': '是', 'no': '不',
  'one': '一', 'two': '二', 'three': '三', 'four': '四', 'five': '五',
  'six': '六', 'seven': '七', 'eight': '八', 'nine': '九', 'ten': '十',
};

/**
 * 生成缓存键
 */
function getCacheKey(text: string, sourceLang: string, targetLang: string): string {
  return `${sourceLang}|${targetLang}|${text}`;
}

/**
 * 清理过期缓存
 */
function cleanExpiredCache(): void {
  const now = Date.now();
  let deleted = 0;
  
  for (const [key, entry] of translationCache.entries()) {
    if (now - entry.timestamp > CACHE_TTL) {
      translationCache.delete(key);
      deleted++;
    }
  }
  
  // 如果缓存过大，删除最旧的条目
  if (translationCache.size > CACHE_MAX_SIZE) {
    const entries = Array.from(translationCache.entries());
    entries.sort((a, b) => a[1].timestamp - b[1].timestamp);
    const toDelete = entries.slice(0, translationCache.size - CACHE_MAX_SIZE);
    for (const [key] of toDelete) {
      translationCache.delete(key);
      deleted++;
    }
  }
  
  if (deleted > 0) {
    console.log(`🧹 Cleaned ${deleted} expired cache entries`);
  }
}

/**
 * POST /api/v1/translate
 * Translate text between Chinese and English using AI APIs
 */
router.post(
  '/',
  translateLimiter,
  validateBody(translateSchema),
  async (req: Request, res: Response) => {
    try {
      const { text, targetLang, sourceLang } = req.body;

      // Auto-detect source language if not provided
      const finalSourceLang = sourceLang || detectLanguage(text);
      const finalTargetLang = targetLang || (finalSourceLang === 'en' ? 'zh' : 'en');

      // 性能优化：检查缓存
      const cacheKey = getCacheKey(text, finalSourceLang, finalTargetLang);
      const cached = translationCache.get(cacheKey);
      if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
        console.log(`⚡ Translation served from cache (${cached.provider})`);
        return res.json({
          original: text,
          translated: cached.translatedText,
          sourceLang: finalSourceLang,
          targetLang: finalTargetLang,
          provider: cached.provider + ' (cached)',
          usedAPI: true,
          cached: true,
          timestamp: new Date().toISOString(),
        });
      }

      // 性能优化：请求去重（如果相同请求正在进行中，等待其结果）
      const pendingKey = `${finalSourceLang}|${finalTargetLang}|${text}`;
      if (pendingTranslations.has(pendingKey)) {
        console.log('🔄 Waiting for pending translation request...');
        try {
          const translatedText = await pendingTranslations.get(pendingKey);
          return res.json({
            original: text,
            translated: translatedText,
            sourceLang: finalSourceLang,
            targetLang: finalTargetLang,
            provider: 'deduplicated',
            usedAPI: true,
            timestamp: new Date().toISOString(),
          });
        } catch (error) {
          // 如果 pending 请求失败，继续执行新的翻译
          console.warn('⚠️ Pending translation failed, starting new request');
        }
      }

      let translatedText = '';
      let usedAPI = false;
      let provider = '';

      // 创建翻译 Promise 并存储到 pending  map（用于去重）
      const translationPromise = (async () => {
        // 1. 优先使用 Google Translate（google-translate-api-x）- 免费、快速、稳定
        try {
          translatedText = await translateWithGoogleTranslate(text, finalSourceLang, finalTargetLang);
          usedAPI = true;
          provider = 'google-translate-api-x';
          console.log('✅ Translation via Google Translate (google-translate-api-x)');
        } catch (apiError) {
          console.warn('⚠️ Google Translate failed:', (apiError as Error).message);
        }

        // 2. 后备：DeepSeek API（有 key 就尝试，不限 provider 配置）
        if (!usedAPI && DEEPSEEK_API_KEY) {
          try {
            translatedText = await translateWithDeepSeek(text, finalSourceLang, finalTargetLang);
            usedAPI = true;
            provider = 'deepseek';
            console.log('✅ Translation via DeepSeek API');
          } catch (apiError) {
            console.warn('⚠️ DeepSeek API failed:', (apiError as Error).message);
          }
        }

        // 3. 后备：LibreTranslate
        if (!usedAPI) {
          try {
            translatedText = await translateWithLibreTranslate(text, finalSourceLang, finalTargetLang);
            usedAPI = true;
            provider = 'libretranslate';
            console.log('✅ Translation via LibreTranslate API');
          } catch (apiError) {
            console.warn('⚠️ LibreTranslate API failed:', (apiError as Error).message);
          }
        }

        return { translatedText, usedAPI, provider };
      })();

      pendingTranslations.set(pendingKey, translationPromise.then(r => r.translatedText));

      const result = await translationPromise;
      translatedText = result.translatedText;
      usedAPI = result.usedAPI;
      provider = result.provider;

      // 清理 pending map
      pendingTranslations.delete(pendingKey);

      // If all APIs failed, use dictionary fallback
      if (!usedAPI) {
        console.log('📖 All translation APIs failed, using dictionary fallback');
        translatedText = translateWithFallbackDictionary(text, finalSourceLang);
        provider = 'dictionary';
        // 如果字典能翻译，标记为成功；否则返回原文
        if (translatedText !== text) {
          usedAPI = false;
          console.log(`✅ Dictionary fallback produced: "${translatedText}"`);
        } else {
          console.log('⚠️ Dictionary fallback also failed, returning original text');
        }
      }

      // 性能优化：保存到缓存
      translationCache.set(cacheKey, {
        translatedText,
        timestamp: Date.now(),
        provider,
      });

      // 定期清理过期缓存（每10次请求清理一次）
      if (Math.random() < 0.1) {
        cleanExpiredCache();
      }

      res.json({
        original: text,
        translated: translatedText,
        sourceLang: finalSourceLang,
        targetLang: finalTargetLang,
        provider,
        usedAPI,
        cached: false,
        timestamp: new Date().toISOString(),
      });
    } catch (error) {
      console.error('Translation error:', error);
      res.status(500).json({ error: 'Translation failed' });
    }
  }
);

/**
 * Translate using Google Translate (via google-translate-api-x)
 * 免费、快速、稳定
 */
async function translateWithGoogleTranslate(text: string, sourceLang: string, targetLang: string): Promise<string> {
  const result = await translate(text, {
    from: sourceLang === 'zh' ? 'zh-CN' : 'en',
    to: targetLang === 'zh' ? 'zh-CN' : 'en',
  });
  return result.text;
}

/**
 * Translate using LibreTranslate API (free, open-source)
 */
async function translateWithLibreTranslate(text: string, sourceLang: string, targetLang: string): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), API_TIMEOUT);

  try {
    const response = await fetch(LIBRETRANSLATE_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        q: text,
        source: sourceLang === 'zh' ? 'zh' : 'en',
        target: targetLang === 'zh' ? 'zh' : 'en',
        format: 'text',
      }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!response.ok) {
      throw new Error(`LibreTranslate API error: ${response.statusText}`);
    }

    const data = await response.json() as { translatedText: string };
    return data.translatedText;
  } catch (error: any) {
    clearTimeout(timeout);
    if (error.name === 'AbortError') {
      throw new Error(`LibreTranslate API timeout after ${API_TIMEOUT}ms`);
    }
    throw error;
  }
}

/**
 * Translate using DeepSeek API (high quality)
 */
async function translateWithDeepSeek(text: string, sourceLang: string, targetLang: string): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), API_TIMEOUT);

  try {
    const targetLangName = targetLang === 'zh' ? '中文' : 'English';
    const sourceLangName = sourceLang === 'zh' ? '中文' : 'English';
    
    const response = await fetch(`${DEEPSEEK_BASE_URL}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${DEEPSEEK_API_KEY}`,
      },
      body: JSON.stringify({
        model: 'deepseek-chat',
        messages: [
          {
            role: 'system',
            content: `You are a professional translator. Translate the given text from ${sourceLangName} to ${targetLangName}. Output ONLY the translated text, no explanations.`,
          },
          {
            role: 'user',
            content: text,
          },
        ],
        temperature: 0.3,
        max_tokens: 1000,
      }),
      signal: controller.signal,
    });

    clearTimeout(timeout);

    if (!response.ok) {
      throw new Error(`DeepSeek API error: ${response.statusText}`);
    }

    const data = await response.json() as any;
    return data.choices[0].message.content.trim();
  } catch (error: any) {
    clearTimeout(timeout);
    if (error.name === 'AbortError') {
      throw new Error(`DeepSeek API timeout after ${API_TIMEOUT}ms`);
    }
    throw error;
  }
}

/**
 * Fallback dictionary-based translation (improved version)
 */
function translateWithFallbackDictionary(text: string, sourceLang: string): string {
  // Try exact match first
  const lowerText = text.toLowerCase().trim();
  if (fallbackDictionary[lowerText]) {
    return fallbackDictionary[lowerText];
  }
  
  if (sourceLang === 'en') {
    const words = text.trim().split(/\s+/);
    const translatedWords = words.map(word => {
      const cleanWord = word.toLowerCase().replace(/[.,!?;:'"()]/g, '');
      const punctuation = word.match(/[.,!?;:'"()]+$/)?.[0] || '';
      return (fallbackDictionary[cleanWord] || cleanWord) + punctuation;
    });
    return translatedWords.join(' ');
  } else {
    // Simple Chinese to English fallback
    for (const [en, zh] of Object.entries(fallbackDictionary)) {
      if (text.includes(zh)) {
        return text.replace(zh, en);
      }
    }
    return text;
  }
}

/**
 * Detect if text is primarily Chinese or English
 */
function detectLanguage(text: string): 'en' | 'zh' {
  const chineseRegex = /[\u4e00-\u9fff]/;
  const chineseChars = (text.match(chineseRegex) || []).length;
  return chineseChars > text.length * 0.3 ? 'zh' : 'en';
}

export default router;
