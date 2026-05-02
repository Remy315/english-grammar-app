// 云函数入口文件
const cloud = require('wx-server-sdk')
cloud.init({
  env: cloud.DYNAMIC_CURRENT_ENV
})

// 性能优化：缓存配置
const translationCache = new Map()
const CACHE_TTL = 60 * 60 * 1000 // 1小时
const CACHE_MAX_SIZE = 500

// 性能优化：请求去重（防止并发相同请求）
const pendingTranslations = new Map()

// API 超时配置
const API_TIMEOUT = 3000 // 缩短到 3秒，仍有兜底翻译

// 重试配置
const MAX_RETRIES = 1 // 只尝试一次，避免超时
const RETRY_DELAY_BASE = 1000 // 基础延迟 1秒

/**
 * 延迟函数（用于重试间隔）
 */
function delay(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

/**
 * 带重试的 fetch 请求
 */
async function fetchWithRetry(url, options = {}, retries = MAX_RETRIES) {
  let lastError = null

  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const controller = new AbortController()
      const timeout = setTimeout(() => controller.abort(), API_TIMEOUT)

      const resp = await fetch(url, { ...options, signal: controller.signal })
      clearTimeout(timeout)

      if (!resp.ok) {
        throw new Error(`HTTP ${resp.status}: ${resp.statusText}`)
      }

      return resp
    } catch (error) {
      lastError = error
      console.warn(`API attempt ${attempt + 1}/${retries} failed:`, error.message)

      if (attempt < retries - 1) {
        // 指数退避：1s, 2s, 4s
        const delayMs = RETRY_DELAY_BASE * Math.pow(2, attempt)
        console.log(`Retrying in ${delayMs}ms...`)
        await delay(delayMs)
      }
    }
  }

  throw lastError
}

// Fallback dictionary for offline use
const fallbackDictionary = {
  // 基础问候
  'hello': '你好', 'hi': '你好', 'hey': '嘿', 'goodbye': '再见', 'bye': '再见',
  'good morning': '早上好', 'good afternoon': '下午好', 'good evening': '晚上好', 'good night': '晚安',
  'how are you': '你好吗', 'i am fine': '我很好', 'nice to meet you': '很高兴认识你',
  'see you later': '回头见', 'see you': '再见',

  // 礼貌用语
  'please': '请', 'thank you': '谢谢', 'thanks': '谢谢', 'sorry': '对不起',
  'excuse me': '打扰一下', 'no problem': '没问题', 'you are welcome': '不客气',

  // 常见动词
  'help': '帮助', 'go': '去', 'come': '来', 'eat': '吃', 'drink': '喝',
  'sleep': '睡觉', 'walk': '走路', 'run': '跑', 'sit': '坐', 'stand': '站',
  'read': '阅读', 'write': '写', 'listen': '听', 'speak': '说', 'talk': '谈话',
  'see': '看见', 'watch': '观看', 'look': '看', 'make': '做', 'do': '做',
  'have': '有', 'get': '得到', 'take': '拿', 'give': '给', 'put': '放',
  'find': '找到', 'keep': '保持', 'know': '知道', 'think': '认为', 'want': '想要',
  'need': '需要', 'like': '喜欢', 'love': '爱', 'hope': '希望',
  'work': '工作', 'study': '学习', 'learn': '学习', 'teach': '教', 'play': '玩',
  'buy': '买', 'sell': '卖', 'pay': '支付', 'use': '使用', 'open': '打开',
  'close': '关闭', 'start': '开始', 'stop': '停止', 'wait': '等待', 'try': '尝试',

  // 名词 - 人物
  'person': '人', 'people': '人们', 'man': '男人', 'woman': '女人',
  'boy': '男孩', 'girl': '女孩', 'child': '孩子', 'baby': '婴儿',
  'friend': '朋友', 'family': '家人', 'mother': '母亲', 'father': '父亲',
  'teacher': '老师', 'student': '学生',

  // 名词 - 日常
  'water': '水', 'food': '食物', 'tea': '茶', 'coffee': '咖啡', 'milk': '牛奶',
  'bread': '面包', 'rice': '米饭', 'meat': '肉', 'fruit': '水果', 'vegetable': '蔬菜',
  'book': '书', 'pen': '笔', 'phone': '电话', 'computer': '电脑', 'car': '汽车',
  'house': '房子', 'home': '家', 'room': '房间', 'door': '门', 'window': '窗户',
  'table': '桌子', 'chair': '椅子', 'bed': '床', 'money': '钱',

  // 时间
  'time': '时间', 'day': '天', 'night': '夜晚', 'week': '周', 'month': '月', 'year': '年',
  'today': '今天', 'tomorrow': '明天', 'yesterday': '昨天',
  'morning': '早上', 'afternoon': '下午', 'evening': '晚上',
  'now': '现在', 'later': '以后', 'soon': '很快', 'always': '总是', 'never': '从不',

  // 形容词
  'good': '好', 'bad': '坏', 'big': '大', 'small': '小', 'hot': '热', 'cold': '冷',
  'new': '新', 'old': '旧', 'young': '年轻', 'beautiful': '美丽', 'ugly': '丑',
  'happy': '快乐', 'sad': '伤心', 'angry': '生气', 'tired': '累', 'hungry': '饿',
  'thirsty': '渴', 'sick': '生病', 'healthy': '健康', 'rich': '富有', 'poor': '贫穷',
  'cheap': '便宜', 'expensive': '昂贵', 'fast': '快', 'slow': '慢', 'easy': '容易',
  'difficult': '困难', 'important': '重要', 'possible': '可能', 'necessary': '必要',

  // 疑问词
  'what': '什么', 'who': '谁', 'where': '哪里', 'when': '什么时候',
  'why': '为什么', 'how': '如何', 'which': '哪个', 'yes': '是', 'no': '不',
}

/**
 * 生成缓存键
 */
function getCacheKey(text, sourceLang, targetLang) {
  return `${sourceLang}|${targetLang}|${text}`
}

/**
 * 清理过期缓存
 */
function cleanExpiredCache() {
  const now = Date.now()
  let deleted = 0
  
  for (const [key, entry] of translationCache.entries()) {
    if (now - entry.timestamp > CACHE_TTL) {
      translationCache.delete(key)
      deleted++
    }
  }
  
  if (translationCache.size > CACHE_MAX_SIZE) {
    const entries = Array.from(translationCache.entries())
    entries.sort((a, b) => a[1].timestamp - b[1].timestamp)
    const toDelete = entries.slice(0, translationCache.size - CACHE_MAX_SIZE)
    for (const [key] of toDelete) {
      translationCache.delete(key)
      deleted++
    }
  }
  
  if (deleted > 0) {
    console.log(`Cleaned ${deleted} expired cache entries`)
  }
}

/**
 * Detect language
 */
function detectLanguage(text) {
  const chineseRegex = /[\u4e00-\u9fff]/
  const chineseChars = (text.match(chineseRegex) || []).length
  return chineseChars > text.length * 0.3 ? 'zh' : 'en'
}

// ====== 翻译引擎 ======

/**
 * Google Translate via free API (带重试机制)
 */
async function translateWithGoogle(text, sourceLang, targetLang) {
  // 使用免费的 Google Translate 接口
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sourceLang === 'zh' ? 'zh-CN' : 'en'}&tl=${targetLang === 'zh' ? 'zh-CN' : 'en'}&dt=t&q=${encodeURIComponent(text)}`

  const resp = await fetchWithRetry(url)

  const data = await resp.json()
  // Google 返回格式: [[["translated","original",...],...],...]
  return data[0].map(item => item[0]).join('')
}

/**
 * LibreTranslate API (free, open-source) (带重试机制)
 */
async function translateWithLibreTranslate(text, sourceLang, targetLang) {
  const response = await fetchWithRetry('https://libretranslate.com/translate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      q: text,
      source: sourceLang === 'zh' ? 'zh' : 'en',
      target: targetLang === 'zh' ? 'zh' : 'en',
      format: 'text',
    }),
  })

  const data = await response.json()
  return data.translatedText
}

/**
 * Fallback dictionary-based translation
 */
function translateWithFallbackDictionary(text, sourceLang) {
  const lowerText = text.toLowerCase().trim()
  if (fallbackDictionary[lowerText]) {
    return fallbackDictionary[lowerText]
  }
  
  if (sourceLang === 'en') {
    const words = text.trim().split(/\s+/)
    const translatedWords = words.map(word => {
      const cleanWord = word.toLowerCase().replace(/[.,!?;:'"()]/g, '')
      const punctuation = word.match(/[.,!?;:'"()]+$/)?.[0] || ''
      return (fallbackDictionary[cleanWord] || cleanWord) + punctuation
    })
    return translatedWords.join(' ')
  } else {
    for (const [en, zh] of Object.entries(fallbackDictionary)) {
      if (text.includes(zh)) {
        return text.replace(zh, en)
      }
    }
    return text
  }
}

// ====== 云函数入口 ======

exports.main = async (event, context) => {
  const { text, targetLang, sourceLang } = event

  if (!text || !text.trim()) {
    return { error: '请输入要翻译的文本' }
  }
  if (text.length > 5000) {
    return { error: '文本长度不能超过5000个字符' }
  }

  const finalSourceLang = sourceLang || detectLanguage(text)
  const finalTargetLang = targetLang || (finalSourceLang === 'en' ? 'zh' : 'en')

  // 检查缓存
  const cacheKey = getCacheKey(text, finalSourceLang, finalTargetLang)
  const cached = translationCache.get(cacheKey)
  if (cached && Date.now() - cached.timestamp < CACHE_TTL) {
    return {
      original: text,
      translated: cached.translatedText,
      sourceLang: finalSourceLang,
      targetLang: finalTargetLang,
      provider: cached.provider + ' (cached)',
      usedAPI: true,
      cached: true,
      timestamp: new Date().toISOString(),
    }
  }

  // 请求去重
  const pendingKey = `${finalSourceLang}|${finalTargetLang}|${text}`
  if (pendingTranslations.has(pendingKey)) {
    try {
      const translatedText = await pendingTranslations.get(pendingKey)
      return {
        original: text,
        translated: translatedText,
        sourceLang: finalSourceLang,
        targetLang: finalTargetLang,
        provider: 'deduplicated',
        usedAPI: true,
        timestamp: new Date().toISOString(),
      }
    } catch (error) {
      console.warn('Pending translation failed, starting new request')
    }
  }

  let translatedText = ''
  let usedAPI = false
  let provider = ''

  const translationPromise = (async () => {
    // 1. Google Translate (免费)
    try {
      translatedText = await translateWithGoogle(text, finalSourceLang, finalTargetLang)
      usedAPI = true
      provider = 'google-translate'
      console.log('Translation via Google Translate')
    } catch (apiError) {
      console.warn('Google Translate failed:', apiError.message)
    }

    // 2. LibreTranslate 后备
    if (!usedAPI) {
      try {
        translatedText = await translateWithLibreTranslate(text, finalSourceLang, finalTargetLang)
        usedAPI = true
        provider = 'libretranslate'
        console.log('Translation via LibreTranslate')
      } catch (apiError) {
        console.warn('LibreTranslate failed:', apiError.message)
      }
    }

    return { translatedText, usedAPI, provider }
  })()

  pendingTranslations.set(pendingKey, translationPromise.then(r => r.translatedText))

  const result = await translationPromise
  translatedText = result.translatedText
  usedAPI = result.usedAPI
  provider = result.provider

  pendingTranslations.delete(pendingKey)

  // If all APIs failed, use dictionary fallback
  if (!usedAPI) {
    console.log('All translation APIs failed, using dictionary fallback')
    translatedText = translateWithFallbackDictionary(text, finalSourceLang)
    provider = 'dictionary'
    if (translatedText !== text) {
      usedAPI = false
    }
  }

  // 保存到缓存
  translationCache.set(cacheKey, {
    translatedText,
    timestamp: Date.now(),
    provider,
  })

  // 定期清理
  if (Math.random() < 0.1) {
    cleanExpiredCache()
  }

  return {
    original: text,
    translated: translatedText,
    sourceLang: finalSourceLang,
    targetLang: finalTargetLang,
    provider,
    usedAPI,
    cached: false,
    timestamp: new Date().toISOString(),
  }
}
