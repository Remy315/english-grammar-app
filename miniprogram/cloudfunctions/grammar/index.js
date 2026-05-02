// 云函数入口文件
// ⚡ 极速版：延迟初始化，优先返回结果
let _cloud = null
function getCloud() {
  if (!_cloud) {
    _cloud = require('wx-server-sdk')
    _cloud.init({ env: _cloud.DYNAMIC_CURRENT_ENV })
  }
  return _cloud
}

// 缓存配置
const grammarCache = new Map()
const GRAMMAR_CACHE_TTL = 30 * 60 * 1000 // 30分钟
const GRAMMAR_CACHE_MAX_SIZE = 300
const MAX_TEXT_LENGTH = 5000

// 🔧 LT 开关（设为 false 则完全跳过网络请求，纯本地模式）
const ENABLE_LT = false  // 部署成功后可改为 true 启用 LT 增强

const LANGUAGETOOL_API_URL = 'https://api.languagetool.org/v2/check'

// 重试配置（激进优化版：快速失败，本地兜底）
const MAX_RETRIES = 2 // 首次 + 1 次重试（最坏 ~3s）
const RETRY_DELAY_BASE = 500 // 基础延迟 500ms
const API_TIMEOUT = 1500 // 单次请求 1.5s 超时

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
      console.warn(`LanguageTool attempt ${attempt + 1}/${retries} failed:`, error.message)

      // 如果是最后一次尝试，直接抛出错误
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

/**
 * 清理过期缓存
 */
function cleanExpiredGrammarCache() {
  const now = Date.now()
  let deleted = 0
  for (const [key, entry] of grammarCache.entries()) {
    if (now - entry.timestamp > GRAMMAR_CACHE_TTL) {
      grammarCache.delete(key)
      deleted++
    }
  }
  if (grammarCache.size > GRAMMAR_CACHE_MAX_SIZE) {
    const entries = Array.from(grammarCache.entries())
    entries.sort((a, b) => a[1].timestamp - b[1].timestamp)
    const toDelete = entries.slice(0, grammarCache.size - GRAMMAR_CACHE_MAX_SIZE)
    for (const [key] of toDelete) {
      grammarCache.delete(key)
      deleted++
    }
  }
}

/**
 * 调用 LanguageTool 公共 API 进行语法检查（带重试机制）
 */
async function checkWithLanguageTool(text) {
  try {
    const resp = await fetchWithRetry(LANGUAGETOOL_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `text=${encodeURIComponent(text)}&language=en-US&enabledOnly=false`,
    })

    const data = await resp.json()
    const matches = []
    let correctedText = text

    const sorted = (data.matches || [])
      .filter(m => m.replacements && m.replacements.length > 0)
      .sort((a, b) => b.offset - a.offset)

    for (const m of sorted) {
      const { offset, length, replacements, message, rule } = m
      const original = text.substring(offset, offset + length)
      const replacement = replacements[0].value

      if (!original || !replacement) continue

      matches.push({
        original,
        replacement,
        index: offset,
        length,
        type: mapLTType(rule?.category?.id, rule?.issueType),
        message,
        context: buildContext(text, offset, length),
      })

      correctedText =
        correctedText.substring(0, offset) +
        replacement +
        correctedText.substring(offset + length)
    }

    matches.sort((a, b) => a.index - b.index)
    console.log(`LanguageTool success: ${matches.length} issues found`)
    return { matches, corrected: correctedText }
  } catch (err) {
    console.error('LanguageTool API failed after retries:', err.message)
    return null
  }
}

function mapLTType(category, issueType) {
  if (category === 'TYPOS') return 'spelling'
  if (issueType === 'misspelling') return 'spelling'
  if (category === 'PUNCTUATION') return 'punctuation'
  if (category === 'CASING') return 'capitalization'
  if (category === 'STYLE') return 'style'
  return 'grammar'
}

function buildContext(text, index, length) {
  const ctxStart = Math.max(0, index - 10)
  const ctxEnd = Math.min(text.length, index + length + 10)
  const prefix = ctxStart > 0 ? '...' : ''
  const suffix = ctxEnd < text.length ? '...' : ''
  return prefix + text.substring(ctxStart, ctxEnd) + suffix
}

/**
 * 本地语法检查规则（增强版 - 包含时态和主谓一致检测）
 * 性能优化版：保留全部9个功能 + 时间预算保护
 */
function checkGrammarSimple(text) {
  const matches = []
  let corrected = text
  const lowerText = text.toLowerCase()
  const startTime = Date.now()
  // 时间预算：免费版云开发3秒限制，留500ms余量
  const TIME_BUDGET = 2500

  // ====== 1. 检查双空格 (~1ms) ======
  const spaceRegex = /  +/g
  let match
  while ((match = spaceRegex.exec(text)) !== null) {
    matches.push({
      original: match[0],
      replacement: ' ',
      index: match.index,
      length: match[0].length,
      type: 'punctuation',
      message: '多余空格',
      context: buildContext(text, match.index, match[0].length),
    })
  }
  corrected = corrected.replace(/  +/g, ' ')

  // ====== 2. 检查句首小写 (~2ms) ======
  const sentenceStartRegex = /(?:^|[.!?])\s*([a-z])/g
  const sentenceMatches = []
  while ((match = sentenceStartRegex.exec(text)) !== null) {
    if (match.index > 0) {
      sentenceMatches.push({
        original: match[1],
        replacement: match[1].toUpperCase(),
        index: match.index + 1,
        length: 1,
        type: 'capitalization',
        message: '句首字母应大写',
        context: buildContext(text, match.index, match[0].length),
      })
    }
  }
  // 应用句首大写修正到 corrected（从后往前替换）
  const sortedSentence = [...sentenceMatches].sort((a, b) => b.index - a.index)
  for (const sm of sortedSentence) {
    corrected = corrected.substring(0, sm.index) + sm.replacement + corrected.substring(sm.index + sm.length)
  }
  matches.push(...sentenceMatches)

  // ⏱️ 时间检查点1（模块1+2完成后）
  if (Date.now() - startTime > TIME_BUDGET * 0.4) {
    console.log(`⚠️ 时间紧张(${Date.now()-startTime}ms)，跳过复杂语法检测`)
    return { matches, corrected }
  }

  // ====== 3. 主谓一致：be 动词人称搭配检测 ======
  // 英语 be 动词的正确人称搭配：
  //   I → am/was     You/We/They → are/were
  //   He/She/It → is/was
  const bePersonMap = {
    'i':     { now: 'am',  past: 'was' },
    'you':   { now: 'are', past: 'were' },
    'we':    { now: 'are', past: 'were' },
    'they':  { now: 'are', past: 'were' },
    'he':    { now: 'is',  past: 'was' },
    'she':   { now: 'is',  past: 'was' },
    'it':    { now: 'is',  past: 'was' },
  }
  const beVerbRegex = /\b(am|is|are|was|were)\b/gi
  const subjectBeRegex = /\b(I|i|you|he|she|it|we|they)\b/gi

  const beMatches = []
  let subjMatch
  while ((subjMatch = subjectBeRegex.exec(text)) !== null) {
    const subject = subjMatch[0].toLowerCase()
    const correctForm = bePersonMap[subject]
    if (!correctForm) continue

    // 在主语后找 be 动词（范围 10 字符内）
    beVerbRegex.lastIndex = subjMatch.index
    while ((match = beVerbRegex.exec(text)) !== null) {
      if (match.index > subjMatch.index && match.index <= subjMatch.index + 10) {
        const beVerb = match[0].toLowerCase()
        // 判断时态（根据 be 动词判断：was/were 是过去时）
        const isPast = beVerb === 'was' || beVerb === 'were'
        const expected = isPast ? correctForm.past : correctForm.now

        if (beVerb !== expected) {
          beMatches.push({
            original: match[0],
            replacement: match[0] === match[0].toUpperCase()
              ? expected.toUpperCase()
              : match[0].charAt(0) === match[0].charAt(0).toUpperCase()
                ? expected.charAt(0).toUpperCase() + expected.slice(1)
                : expected,
            index: match.index,
            length: match[0].length,
            type: 'grammar',
            message: `主谓一致错误："${subject}" 应搭配 be 动词 "${expected}"，而不是 "${match[0]}"`,
            context: buildContext(text, subjMatch.index, match.index + match[0].length - subjMatch.index),
          })
        }
        break // 每个主语只检查第一个 be 动词
      }
    }
  }
  // 应用 be 动词修正
  const sortedBe = [...beMatches].sort((a, b) => b.index - a.index)
  for (const bm of sortedBe) {
    corrected = corrected.substring(0, bm.index) + bm.replacement + corrected.substring(bm.index + bm.length)
  }
  matches.push(...beMatches)

  // ====== 4. 主谓一致：第三人称单数一般动词 (He/She/It + 动词+s/变化) ======
  const irregularThirdPerson = {
    'have': 'has', 'do': 'does', 'go': 'goes', 'be': 'is',
    'watch': 'watches', 'catch': 'catches', 'fix': 'fixes',
    'mix': 'mixes', 'fly': 'flies', 'try': 'tries', 'cry': 'cries',
  }

  // 精简主语列表（只保留最高频的20个，覆盖90%场景）
  const thirdPersonSubjects = /\b(he|she|it|this|that|everyone|someone|no one|nobody|my friend|the boy|the girl|one|each)\b/i

  // 精简动词列表（只保留最易出错的30个）
  const verbsToCheck = /\b(go|do|have|be|want|like|know|think|feel|see|make|take|get|give|come|use|play|work|try|learn|say|tell|ask|write|read|run|eat|bring|buy|meet|show)\b/gi

  // 先找到所有主语位置（限制数量防止长文本性能问题）
  let subjectMatch
  const subjectPositions = []
  while ((subjectMatch = thirdPersonSubjects.exec(text)) !== null) {
    subjectPositions.push({
      index: subjectMatch.index,
      end: subjectMatch.index + subjectMatch[0].length,
      subject: subjectMatch[0]
    })
    if (subjectPositions.length >= 8) break
  }

  // 对每个主语后面的动词进行检查（优化范围）
  const svMatches = []
  for (const sp of subjectPositions) {
    verbsToCheck.lastIndex = 0
    while ((match = verbsToCheck.exec(text)) !== null) {
      if (match.index > sp.index && match.index <= sp.end + 12) {
        const verb = match[0].toLowerCase()

        // 跳过已经是正确形式的动词
        if (verb.endsWith('s') && !['is', 'has', 'does', 'goes'].includes(verb)) continue

        // 获取正确的第三人称单数形式
        let verbCorrect = irregularThirdPerson[verb]
        if (!verbCorrect) {
          if (verb.endsWith('s') || verb.endsWith('x') || verb.endsWith('ch') || verb.endsWith('sh') || verb === 'go' || verb.endsWith('o')) {
            verbCorrect = verb + 'es'
          } else if (verb.endsWith('y') && !/[aeiou]y$/.test(verb)) {
            verbCorrect = verb.slice(0, -1) + 'ies'
          } else if (!verb.endsWith('s')) {
            verbCorrect = verb + 's'
          } else {
            continue
          }
        }

        svMatches.push({
          original: match[0],
          replacement: verbCorrect,
          index: match.index,
          length: match[0].length,
          type: 'grammar',
          message: `主谓一致错误："${sp.subject}" 是第三人称单数，动词 "${match[0]}" 应改为 "${verbCorrect}"`,
          context: buildContext(text, sp.index, match.index + match[0].length - sp.index),
        })
        break  // 每个主语只匹配第一个动词
      }
    }
  }
  // 应用主谓一致修正到 corrected（从后往前替换）
  const sortedSV = [...svMatches].sort((a, b) => b.index - a.index)
  for (const svm of sortedSV) {
    corrected = corrected.substring(0, svm.index) + svm.replacement + corrected.substring(svm.index + svm.length)
  }
  matches.push(...svMatches)

  // ⏱️ 时间检查点2（主谓一致完成后）
  if (Date.now() - startTime > TIME_BUDGET * 0.7) {
    console.log(`⚠️ 时间紧张(${Date.now()-startTime}ms)，跳过时态检测`)
    return { matches, corrected }
  }

  // ====== 4. 过去时态检测 (精简版) ======
  const pastTimeIndicators = /\b(yesterday|last\s+(week|month|year)|ago|\d+\s+days?\s+ago|before)\b/i
  const pastTimeMatch = pastTimeIndicators.exec(lowerText)

  if (pastTimeMatch) {
    // 精简不规则动词表（只保留最高频的40个）
    const irregularPast = {
      'go': 'went', 'do': 'did', 'have': 'had', 'make': 'made', 'take': 'took',
      'get': 'got', 'give': 'gave', 'come': 'came', 'see': 'saw', 'know': 'knew',
      'think': 'thought', 'feel': 'felt', 'find': 'found', 'keep': 'kept',
      'say': 'said', 'tell': 'told', 'write': 'wrote', 'sit': 'sat',
      'stand': 'stood', 'lose': 'lost', 'win': 'won', 'catch': 'caught',
      'buy': 'bought', 'bring': 'brought', 'send': 'sent', 'build': 'built',
      'leave': 'left', 'meet': 'met', 'pay': 'paid', 'eat': 'ate',
      'drink': 'drank', 'break': 'broke', 'choose': 'chose', 'drive': 'drove',
      'fall': 'fell', 'fly': 'flew', 'forget': 'forgot', 'hear': 'heard',
      'hold': 'held', 'teach': 'taught', 'understand': 'understood',
    }

    // 在时间词之后查找动词
    const afterTimeText = text.substring(pastTimeMatch.index)
    // 精简过去时模式（减少匹配范围到最高频30个）
    const pastTensePattern = /\b(I|you|he|she|it|we|they|[A-Z]\w*)\s+(go|do|have|make|take|get|give|come|see|know|think|feel|find|keep|say|tell|write|read|run|eat|buy|meet|show|leave|pay|break|build|teach)\b/gi

    const ptMatches = []
    while ((match = pastTensePattern.exec(afterTimeText)) !== null) {
      if (match.index > 0 && match.index < 60) {  // 在时间词后合理范围内
        const verb2 = match[2].toLowerCase()
        const verbBase = verb2.replace(/ing$|s$|es$/, '')  // 去掉 -ing/-s/-es 获取原形

        // 查找过去式
        let verbPast2 = irregularPast[verbBase] || irregularPast[verb2]
        if (!verbPast2) {
          // 规则变形：加 ed
          if (verbBase.endsWith('e')) {
            verbPast2 = verbBase + 'd'
          } else if (verbBase.endsWith('y') && !/[aeiou]y$/.test(verbBase)) {
            verbPast2 = verbBase.slice(0, -1) + 'ied'
          } else {
            verbPast2 = verbBase + 'ed'
          }
        }

        // 修正后的 index：基于原始文本的偏移量
        const verbIndexInOriginal = pastTimeMatch.index + match.index + match[1].length + 1

        ptMatches.push({
          original: match[2],
          replacement: verbPast2,
          index: verbIndexInOriginal,
          length: match[2].length,
          type: 'grammar',
          message: `时态错误：句中有过去时间标志"${pastTimeMatch[0]}"，动词应使用过去式 "${verbPast2}"`,
          context: buildContext(text, pastTimeMatch.index + match.index, match[0].length),
        })
      }
    }
    
    // 应用过去时态修正到 corrected（从后往前替换，避免索引偏移）
    const sortedPT = [...ptMatches].sort((a, b) => b.index - a.index)
    for (const pm of sortedPT) {
      corrected = corrected.substring(0, pm.index) + pm.replacement + corrected.substring(pm.index + pm.length)
    }
    matches.push(...ptMatches)
  }

  // ====== 5. your/you're 常见错误 ======
  const yourRegex = /\byour\b/gi
  const yourMatches = []
  while ((match = yourRegex.exec(text)) !== null) {
    const word = match[0]
    const after = text.substring(match.index + word.length).trim()
    if (/^(is|are|was|were|'re)/.test(after)) {
      yourMatches.push({
        original: word,
        replacement: "you're",
        index: match.index,
        length: word.length,
        type: 'grammar',
        message: '这里可能需要用 "you\'re" 而不是 "your"',
        context: buildContext(text, match.index, word.length + 5),
      })
    }
  }
  // 应用 your→you're 修正到 corrected
  const sortedYour = [...yourMatches].sort((a, b) => b.index - a.index)
  for (const ym of sortedYour) {
    corrected = corrected.substring(0, ym.index) + ym.replacement + corrected.substring(ym.index + ym.length)
  }
  matches.push(...yourMatches)

  // ====== 6. there/their/they're 混淆 ======
  // their 后面应该跟名词，不应该跟 are/verb
  const theirWrong = /\btheir\b\s+(is|are|was|were|'re|'s)/gi
  const theirMatches = []
  while ((match = theirWrong.exec(text)) !== null) {
    // 修复：正则只有1个捕获组(动词)，应使用 match[1]
    const verb = match[1]
    theirMatches.push({
      original: 'their',
      replacement: verb.toLowerCase() === 'are' || verb === "'re" ? "they're" : 'there',
      index: match.index,
      length: 5,
      type: 'grammar',
      message: '"their" 表示所属关系，这里可能需要用 "they\'re" 或 "there"',
      context: buildContext(text, match.index, match[0].length),
    })
  }
  // 应用 their→they're/there 修正到 corrected
  const sortedTheir = [...theirMatches].sort((a, b) => b.index - a.index)
  for (const tm of sortedTheir) {
    corrected = corrected.substring(0, tm.index) + tm.replacement + corrected.substring(tm.index + tm.length)
  }
  matches.push(...theirMatches)

  // ====== 7. then/than 混淆 ======
  // then 用于时间，than 用于比较
  const thenWrong = /\bthen\b/gi
  const thenMatches = []
  while ((match = thenWrong.exec(text)) !== null) {
    const before = text.substring(Math.max(0, match.index - 10), match.index)
    if (/(more|less|better|worse|greater|smaller|older|younger|taller|shorter|bigger|richer|poorer|faster|slower|stronger|weaker|rather|other|else)$/i.test(before.trim())) {
      thenMatches.push({
        original: match[0],
        replacement: 'than',
        index: match.index,
        length: 4,
        type: 'grammar',
        message: '比较级后面应该用 "than" 而不是 "then"',
        context: buildContext(text, match.index, 4),
      })
    }
  }
  const sortedThen = [...thenMatches].sort((a, b) => b.index - a.index)
  for (const thm of sortedThen) {
    corrected = corrected.substring(0, thm.index) + thm.replacement + corrected.substring(thm.index + thm.length)
  }
  matches.push(...thenMatches)

  // ====== 8. its/it's 混淆 ======
  const itsWrong = /\bits\b\s+(is|are|was|were|been|being|'s)/gi
  const itsMatches = []
  while ((match = itsWrong.exec(text)) !== null) {
    itsMatches.push({
      original: 'its',
      replacement: "it's",
      index: match.index,
      length: 3,
      type: 'grammar',
      message: '"its" 是物主代词，这里可能需要用 "it\'s" (it is)',
      context: buildContext(text, match.index, match[0].length),
    })
  }
  const sortedIts = [...itsMatches].sort((a, b) => b.index - a.index)
  for (const im of sortedIts) {
    corrected = corrected.substring(0, im.index) + im.replacement + corrected.substring(im.index + im.length)
  }
  matches.push(...itsMatches)

  // ====== 9. 双重否定 ======
  const doubleNegative = /\b(not|no|never|neither|nobody|nothing|nowhere|hardly|scarcely|barely)\s+\w+\s+(not|no|never|neither|nobody|nothing|nowhere|hardly|scarcely|barely)\b/gi
  const dnMatches = []
  while ((match = doubleNegative.exec(text)) !== null) {
    dnMatches.push({
      original: match[0],
      replacement: match[0].split(/\s+/).slice(0, 2).join(' '),  // 移除第二个否定词
      index: match.index,
      length: match[0].length,
      type: 'grammar',
      message: '双重否定：句子中包含两个否定词，可能导致语义混乱',
      context: buildContext(text, match.index, match[0].length),
    })
  }
  const sortedDN = [...dnMatches].sort((a, b) => b.index - a.index)
  for (const dnm of sortedDN) {
    corrected = corrected.substring(0, dnm.index) + dnm.replacement + corrected.substring(dnm.index + dnm.length)
  }
  matches.push(...dnMatches)

  // ====== 11. 冠词 a/an 误用 ======
  const articleMatches = []
  // a + 元音开头 → an
  const aBeforeVowel = /\ba\s+([aeiou][a-z]*)\b/gi
  while ((match = aBeforeVowel.exec(text)) !== null) {
    articleMatches.push({
      original: 'a',
      replacement: 'an',
      index: match.index,
      length: 1,
      type: 'grammar',
      message: `元音前应用 "an" 而不是 "a"（"${match[0]}"）`,
      context: buildContext(text, match.index, match[0].length),
    })
  }
  // an + 辅音开头 → a
  const anBeforeConsonant = /\ban\s+([^aeiou\s][a-z]*)\b/gi
  while ((match = anBeforeConsonant.exec(text)) !== null) {
    articleMatches.push({
      original: 'an',
      replacement: 'a',
      index: match.index,
      length: 2,
      type: 'grammar',
      message: `辅音前应用 "a" 而不是 "an"（"${match[0]}"）`,
      context: buildContext(text, match.index, match[0].length),
    })
  }
  const sortedArt = [...articleMatches].sort((a, b) => b.index - a.index)
  for (const am of sortedArt) {
    corrected = corrected.substring(0, am.index) + am.replacement + corrected.substring(am.index + am.length)
  }
  matches.push(...articleMatches)

  // ⏱️ 时间检查点3（冠词检测后）
  if (Date.now() - startTime > TIME_BUDGET * 0.8) {
    console.log(`⚠️ 时间紧张(${Date.now()-startTime}ms)，跳过部分扩展检测`)
    return { matches, corrected }
  }

  // ====== 12. 可数/不可数名词（many→much）=====
  const uncountableNouns = [
    'money','water','air','information','advice','knowledge','homework',
    'furniture','equipment','rice','bread','music','news','weather',
    'traffic','research','progress','luggage','baggage','mail','work',
    'food','time','space','energy','fun','luck','beauty','love','hate',
    'peace','freedom','nature','education','health','help','courage',
    'patience','experience','evidence','damage','pollution','gold',
    'silver','wood','paper','sugar','salt','coffee','tea','milk','oil',
  ]
  const cnMatches = []
  const manyRegex = /\bmany\s+/gi
  while ((match = manyRegex.exec(text)) !== null) {
    const after = text.substring(match.index + match[0].length).trim()
    const nextWord = after.match(/^([a-z]+)/i)
    if (nextWord && uncountableNouns.includes(nextWord[1].toLowerCase())) {
      cnMatches.push({
        original: 'many',
        replacement: 'much',
        index: match.index,
        length: 4,
        type: 'grammar',
        message: `"${nextWord[1]}" 是不可数名词，应使用 "much" 而不是 "many"`,
        context: buildContext(text, match.index, match[0].length + nextWord[1].length),
      })
    }
  }
  const sortedCN = [...cnMatches].sort((a, b) => b.index - a.index)
  for (const cm of sortedCN) {
    corrected = corrected.substring(0, cm.index) + cm.replacement + corrected.substring(cm.index + cm.length)
  }
  matches.push(...cnMatches)

  // ====== 13. 情态动词后动词误用 ======
  const modalVerbs = /\b(can|may|must|should|will|would|could|might|shall)\s+(\w+)\b/gi
  const modalMatches = []
  while ((match = modalVerbs.exec(text)) !== null) {
    const verb = match[2].toLowerCase()
    // 去掉 -s/-es/-ed/-ing 恢复原形
    let verbRoot = verb
    if (verb.endsWith('ing')) {
      verbRoot = verb.slice(0, -3)
      // 双写结尾的情况：sitting → sit, running → run
      if (verbRoot.length > 2 && verbRoot[verbRoot.length - 1] === verbRoot[verbRoot.length - 2]) {
        verbRoot = verbRoot.slice(0, -1)
      }
    } else if (verb.endsWith('s')) {
      verbRoot = verb.slice(0, -1)
    } else if (verb.endsWith('ed')) {
      verbRoot = verb.slice(0, -2)
    }
    if (verb !== verbRoot) {
      modalMatches.push({
        original: match[2],
        replacement: verbRoot,
        index: match.index + match[1].length + 1,
        length: match[2].length,
        type: 'grammar',
        message: `情态动词 "${match[1]}" 后应接动词原形 "${verbRoot}"，而不是 "${match[2]}"`,
        context: buildContext(text, match.index, match[0].length),
      })
    }
  }
  const sortedM = [...modalMatches].sort((a, b) => b.index - a.index)
  for (const mm of sortedM) {
    corrected = corrected.substring(0, mm.index) + mm.replacement + corrected.substring(mm.index + mm.length)
  }
  matches.push(...modalMatches)

  // ====== 14. 比较级/最高级冗余 ======
  const redundantMatches = []
  // more + 比较级 → 比较级（去掉 more）
  const moreComp = /\bmore\s+(better|worse|bigger|smaller|greater|lesser|larger|faster|slower|higher|lower|older|younger|warmer|colder|darker|brighter|wider|deeper|longer|shorter|easier|harder|softer|quieter|louder|simpler|richer|poorer)\b/gi
  while ((match = moreComp.exec(text)) !== null) {
    redundantMatches.push({
      original: 'more ' + match[1],
      replacement: match[1],
      index: match.index,
      length: 5 + match[1].length,
      type: 'grammar',
      message: `"more ${match[1]}" 冗余，"${match[1]}" 本身就是比较级，不需要 "more"`,
      context: buildContext(text, match.index, 5 + match[1].length),
    })
  }
  // most + 最高级 → 最高级（去掉 most）
  const mostSup = /\bmost\s+(best|worst|biggest|smallest|greatest|largest|fastest|slowest|highest|lowest|oldest|youngest|warmest|coldest|darkest|brightest|widest|deepest|longest|shortest|easiest|hardest|softest|quietest|loudest|simplest|richest|poorest)\b/gi
  while ((match = mostSup.exec(text)) !== null) {
    redundantMatches.push({
      original: 'most ' + match[1],
      replacement: match[1],
      index: match.index,
      length: 5 + match[1].length,
      type: 'grammar',
      message: `"most ${match[1]}" 冗余，"${match[1]}" 本身就是最高级，不需要 "most"`,
      context: buildContext(text, match.index, 5 + match[1].length),
    })
  }
  const sortedR = [...redundantMatches].sort((a, b) => b.index - a.index)
  for (const rm of sortedR) {
    corrected = corrected.substring(0, rm.index) + rm.replacement + corrected.substring(rm.index + rm.length)
  }
  matches.push(...redundantMatches)

  // ====== 15. 常见介词搭配错误 ======
  const prepErrors = [
    { pattern: /\bdepend\s+of\b/gi, correct: 'depend on' },
    { pattern: /\bdepend\s+from\b/gi, correct: 'depend on' },
    { pattern: /\binterested\s+of\b/gi, correct: 'interested in' },
    { pattern: /\binterested\s+for\b/gi, correct: 'interested in' },
    { pattern: /\bsimilar\s+with\b/gi, correct: 'similar to' },
    { pattern: /\bdifferent\s+to\b/gi, correct: 'different from' },
    { pattern: /\bdifferent\s+than\b/gi, correct: 'different from' },
    { pattern: /\bafraid\s+from\b/gi, correct: 'afraid of' },
    { pattern: /\bmarried\s+with\b/gi, correct: 'married to' },
    { pattern: /\bcongratulate\s+for\b/gi, correct: 'congratulate on' },
    { pattern: /\bwait\s+someone\b/gi, correct: 'wait for someone' },
    { pattern: /\bexplain\s+me\b/gi, correct: 'explain to me' },
    { pattern: /\bpay\s+attention\s+of\b/gi, correct: 'pay attention to' },
    { pattern: /\bgood\s+in\b/gi, correct: 'good at' },
    { pattern: /\bbad\s+in\b/gi, correct: 'bad at' },
    { pattern: /\bexcellent\s+in\b/gi, correct: 'excellent at' },
    { pattern: /\bbored\s+of\b/gi, correct: 'bored with' },
    { pattern: /\bfull\s+from\b/gi, correct: 'full of' },
  ]
  const prepMatches = []
  for (const pe of prepErrors) {
    pe.pattern.lastIndex = 0
    while ((match = pe.pattern.exec(text)) !== null) {
      prepMatches.push({
        original: match[0],
        replacement: pe.correct,
        index: match.index,
        length: match[0].length,
        type: 'grammar',
        message: `介词搭配错误："${match[0]}" 应为 "${pe.correct}"`,
        context: buildContext(text, match.index, match[0].length),
      })
    }
  }
  const sortedP = [...prepMatches].sort((a, b) => b.index - a.index)
  for (const pm of sortedP) {
    corrected = corrected.substring(0, pm.index) + pm.replacement + corrected.substring(pm.index + pm.length)
  }
  matches.push(...prepMatches)

  // 📊 输出性能日志
  console.log(`✅ 语法检查完成，耗时: ${Date.now() - startTime}ms，发现问题: ${matches.length} 个`)

  return { matches, corrected }
}

/**
 * 合并结果
 */
function mergeResults(ltResult, localResult, originalText) {
  if (!ltResult || ltResult.matches.length === 0) {
    return { ...localResult, provider: 'local' }
  }

  const merged = [...ltResult.matches]
  const usedPositions = new Set()

  for (const m of ltResult.matches) {
    usedPositions.add(`${m.index}:${m.length}`)
  }

  let localAdded = 0
  for (const m of localResult.matches) {
    const key = `${m.index}:${m.length}`
    if (!usedPositions.has(key)) {
      merged.push(m)
      usedPositions.add(key)
      localAdded++
    }
  }

  merged.sort((a, b) => a.index - b.index)

  // 从原始文本重新构建修正文本（避免对已修正文本重复应用LT替换）
  const sortedForReplace = [...merged].sort((a, b) => b.index - a.index)
  let corrected = originalText
  for (const m of sortedForReplace) {
    corrected =
      corrected.substring(0, m.index) +
      m.replacement +
      corrected.substring(m.index + m.length)
  }

  return { matches: merged, corrected, provider: 'hybrid' }
}

// ====== 编辑距离计算（用于验证答案） ======

function levenshteinDistance(str1, str2) {
  const matrix = []
  for (let i = 0; i <= str2.length; i++) {
    matrix[i] = [i]
  }
  for (let j = 0; j <= str1.length; j++) {
    matrix[0][j] = j
  }
  for (let i = 1; i <= str2.length; i++) {
    for (let j = 1; j <= str1.length; j++) {
      if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1]
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1,
          matrix[i][j - 1] + 1,
          matrix[i - 1][j] + 1
        )
      }
    }
  }
  return matrix[str2.length][str1.length]
}

function calculateSimilarity(str1, str2) {
  const longer = str1.length > str2.length ? str1 : str2
  const shorter = str1.length > str2.length ? str2 : str1
  if (longer.length === 0) return 1.0
  return (longer.length - levenshteinDistance(longer, shorter)) / longer.length
}

// ====== 云函数入口（⚡ 极速版：check动作跳过cloud初始化）======

exports.main = async (event, context) => {
  const { action, text, userAnswer, correctAnswer, alternatives } = event

  switch (action) {
    case 'check':
      // ⚡ 语法检查：完全不需要 cloud，直接返回！
      return handleGrammarCheckSync(text)

    case 'verify':
      // 验证答案：需要 cloud（延迟初始化）
      const cloud = getCloud()
      const wxContext = cloud.getWXContext()
      return handleVerifyAnswer(userAnswer, correctAnswer, alternatives)

    default:
      return { error: '未知操作', supportedActions: ['check', 'verify'] }
  }
}

/**
 * ⚡ 同步版本语法检查（无任何异步操作，0网络请求）
 */
function handleGrammarCheckSync(text) {
  if (!text || !text.trim()) {
    return { error: '请输入要检查的文本' }
  }

  console.log('⚡ Running grammar check (sync mode)...')

  // 直接同步执行，无await，无cloud，无网络
  const result = checkGrammarSimple(text)

  console.log(`✅ Grammar check done: ${result.matches.length} issues`)

  return {
    original: text,
    corrected: result.corrected,
    matches: result.matches,
    matchCount: result.matches.length,
    provider: 'local-sync',
    cached: false,
    timestamp: new Date().toISOString(),
  }
}

/**
 * 处理语法检查请求（🚀 极速安全版）
 *
 * 核心原则：
 * 1. 本地同步检查优先（~10ms，100%可靠）
 * 2. LT 作为可选增强（必须在安全窗口内完成）
 * 3. 无论 LT 成败，都必定返回结果（不抛错）
 */
async function handleGrammarCheck(text) {
  if (!text || !text.trim()) {
    return { error: '请输入要检查的文本' }
  }
  if (text.length > MAX_TEXT_LENGTH) { 
    return { 
      error: '文本过长',
      message: `文本长度不能超过 ${MAX_TEXT_LENGTH} 个字符`,
      maxLength: MAX_TEXT_LENGTH,
      currentLength: text.length,
    }
  }

  // 检查缓存
  const cacheKey = `grammar|${text}`
  const cached = grammarCache.get(cacheKey)
  if (cached && Date.now() - cached.timestamp < GRAMMAR_CACHE_TTL) {
    return {
      original: text,
      corrected: cached.correctedText,
      matches: cached.matches,
      matchCount: cached.matches.length,
      provider: cached.provider,
      cached: true,
      timestamp: new Date().toISOString(),
    }
  }

  console.log('Running grammar check (safe mode)...')

  // ===== 🚀 极速模式核心 =====

  // 第一步：同步执行本地语法检查（~10ms，100% 成功，无网络依赖）
  const localResult = checkGrammarSimple(text)

  // 第二步：设置最终结果默认值（纯本地）
  let finalResult = { ...localResult, provider: 'local' }

  // 第三步：尝试 LT 增强（仅当开关开启时）
  if (ENABLE_LT) {
    const SAFE_LT_WINDOW = 2500  // 2.5 秒安全窗口

    try {
      const ltResult = await Promise.race([
        checkWithLanguageTool(text),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('LT safe window exceeded')), SAFE_LT_WINDOW)
        )
      ])

      if (ltResult && ltResult.matches && ltResult.matches.length > 0) {
        finalResult = mergeResults(ltResult, localResult, text)
        console.log(`✓ LT enhanced: ${ltResult.matches.length} additional issues`)
      } else {
        console.log(`○ LT returned no additional issues, using local-only`)
      }
    } catch (err) {
      console.log(`○ LT skipped [${err.message}], pure local result ready`)
    }
  } else {
    console.log(`⚡ Pure local mode (LT disabled by config)`)
  }

  // 第四步：保存缓存
  const { matches, corrected, provider } = finalResult
  console.log(`Grammar check complete (${provider}): ${matches.length} issues found`)

  grammarCache.set(cacheKey, {
    matches,
    correctedText: corrected,
    timestamp: Date.now(),
    provider,
  })

  // 定期清理
  if (Math.random() < 0.1) {
    cleanExpiredGrammarCache()
  }

  // 第五步：✅ 必定返回（无论 LT 成败）
  return {
    original: text,
    corrected,
    matches,
    matchCount: matches.length,
    provider,
    cached: false,
    timestamp: new Date().toISOString(),
  }
}

/**
 * 处理验证答案请求
 */
function handleVerifyAnswer(userAnswer, correctAnswer, alternatives) {
  if (!userAnswer || !correctAnswer) {
    return { error: '答案不能为空' }
  }

  const normalizedUser = userAnswer.trim().toLowerCase()
  const normalizedCorrect = correctAnswer.trim().toLowerCase()

  // 精确匹配
  if (normalizedUser === normalizedCorrect) {
    return {
      isCorrect: true,
      score: 100,
      feedback: 'Perfect! Your answer is correct.',
      suggestions: [],
    }
  }

  // 多答案匹配
  const allAnswers = [correctAnswer, ...(alternatives || [])]
  for (const alt of allAnswers) {
    if (normalizedUser === alt.trim().toLowerCase()) {
      return {
        isCorrect: true,
        score: 100,
        feedback: 'Correct! This is an acceptable answer.',
        suggestions: [],
      }
    }
  }

  // 编辑距离相似度
  const similarity = calculateSimilarity(normalizedUser, normalizedCorrect)
  const suggestions = []
  if (similarity >= 0.7) {
    suggestions.push('Check your spelling and punctuation.')
  }
  if (similarity >= 0.5) {
    suggestions.push('Review the grammar structure.')
  }

  return {
    isCorrect: false,
    score: Math.round(similarity * 100),
    feedback: `Your answer is ${Math.round(similarity * 100)}% similar to the correct answer.`,
    suggestions,
    correctAnswer,
  }
}
