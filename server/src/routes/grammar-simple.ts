/**
 * 简单可靠的语法检查 - 字符串替换 + 少量正则辅助
 */

export interface GrammarMatch {
  original: string;
  replacement: string;
  index: number;
  length: number;
  type: string;
  message: string;
  context: string;
}

interface Rule {
  pattern?: string;                                                // 精确文本查找
  regex?: RegExp;                                                  // 正则查找（二选一）
  replacement: string | ((match: RegExpExecArray) => string);      // 替换文本或函数
  message: string;
  type: string;
}

// 按优先级排序的规则列表
// 重要：综合性的正则规则（覆盖多个错误）必须排在简单字符串规则之前
const grammarRules: Rule[] = [

  // ======== [综合规则] 助动词 + 动词形式 ========
  // 第三人称 + don't + verb+s → doesn't + verb（一处替换同时修正两个错误）
  {
    regex: /\b(He|She|It)\s+don'?t\s+(\w+)(?:s|es)\b/gi,
    replacement: (m) => `${m[1]} doesn't ${verbToBase(m[2])}`,
    message: '"don\'t" 改为 "doesn\'t"，且动词用原形',
    type: 'grammar',
  },
  // doesn't + verb+s → doesn't + verb（如 doesn't likes → doesn't like）
  {
    regex: /\b(doesn'?t)\s+(\w+)(?:s|es)\b/gi,
    replacement: (m) => `${m[1]} ${verbToBase(m[2])}`,
    message: '助动词 "doesn\'t" 后动词用原形',
    type: 'grammar',
  },
  // don't + verb+s → don't + verb
  {
    regex: /\bdon'?t\s+(\w+)(?:s|es)\b/gi,
    replacement: (m) => `don't ${verbToBase(m[1])}`,
    message: '助动词 "don\'t" 后动词用原形',
    type: 'grammar',
  },

  // ======== [简单规则] 主谓一致：be 动词 ========
  { pattern: 'I is', replacement: 'I am', message: '"I" 后面用 "am"', type: 'grammar' },
  { pattern: 'I are', replacement: 'I am', message: '"I" 后面用 "am"', type: 'grammar' },
  { pattern: 'He are', replacement: 'He is', message: '"He" 后面用 "is"', type: 'grammar' },
  { pattern: 'She are', replacement: 'She is', message: '"She" 后面用 "is"', type: 'grammar' },
  { pattern: 'It are', replacement: 'It is', message: '"It" 后面用 "is"', type: 'grammar' },
  { pattern: 'They is', replacement: 'They are', message: '"They" 后面用 "are"', type: 'grammar' },
  { pattern: 'We is', replacement: 'We are', message: '"We" 后面用 "are"', type: 'grammar' },
  { pattern: 'You is', replacement: 'You are', message: '"You" 后面用 "are"', type: 'grammar' },
  { pattern: 'He were', replacement: 'He was', message: '"He" 后 "was" 而非 "were"', type: 'grammar' },
  { pattern: 'She were', replacement: 'She was', message: '"She" 后 "was" 而非 "were"', type: 'grammar' },
  { pattern: 'It were', replacement: 'It was', message: '"It" 后 "was" 而非 "were"', type: 'grammar' },

  // ======== [简单规则] 主谓一致：have/has ========
  { pattern: 'I has', replacement: 'I have', message: '"I" 后面用 "have"', type: 'grammar' },
  { pattern: 'He have', replacement: 'He has', message: '"He" 后面用 "has"', type: 'grammar' },
  { pattern: 'She have', replacement: 'She has', message: '"She" 后面用 "has"', type: 'grammar' },
  { pattern: 'It have', replacement: 'It has', message: '"It" 后面用 "has"', type: 'grammar' },
  { pattern: 'They has', replacement: 'They have', message: '"They" 后面用 "have"', type: 'grammar' },
  { pattern: 'We has', replacement: 'We have', message: '"We" 后面用 "have"', type: 'grammar' },
  { pattern: 'You has', replacement: 'You have', message: '"You" 后面用 "have"', type: 'grammar' },

  // ======== [简单规则] 主谓一致：don't/doesn't ========
  { pattern: "He don't", replacement: "He doesn't", message: '"He" 的否定用 "doesn\'t"', type: 'grammar' },
  { pattern: "She don't", replacement: "She doesn't", message: '"She" 的否定用 "doesn\'t"', type: 'grammar' },
  { pattern: "It don't", replacement: "It doesn't", message: '"It" 的否定用 "doesn\'t"', type: 'grammar' },
  { pattern: "They doesn't", replacement: "They don't", message: '"They" 的否定用 "don\'t"', type: 'grammar' },
  { pattern: "We doesn't", replacement: "We don't", message: '"We" 的否定用 "don\'t"', type: 'grammar' },
  { pattern: "I doesn't", replacement: "I don't", message: '"I" 的否定用 "don\'t"', type: 'grammar' },
  { pattern: "You doesn't", replacement: "You don't", message: '"You" 的否定用 "don\'t"', type: 'grammar' },
  // 无撇号版本
  { pattern: 'He dont', replacement: "He doesn't", message: '"He" 的否定用 "doesn\'t"', type: 'grammar' },
  { pattern: 'She dont', replacement: "She doesn't", message: '"She" 的否定用 "doesn\'t"', type: 'grammar' },
  { pattern: 'It dont', replacement: "It doesn't", message: '"It" 的否定用 "doesn\'t"', type: 'grammar' },
  { pattern: 'They doesnt', replacement: "They don't", message: '"They" 的否定用 "don\'t"', type: 'grammar' },
  { pattern: 'We doesnt', replacement: "We don't", message: '"We" 的否定用 "don\'t"', type: 'grammar' },
  { pattern: 'I doesnt', replacement: "I don't", message: '"I" 的否定用 "don\'t"', type: 'grammar' },
  { pattern: 'You doesnt', replacement: "You don't", message: '"You" 的否定用 "don\'t"', type: 'grammar' },

  // ======== 冠词 ========
  { pattern: 'a apple', replacement: 'an apple', message: '"apple" 前用 "an"', type: 'article' },
  { pattern: 'a orange', replacement: 'an orange', message: '"orange" 前用 "an"', type: 'article' },
  { pattern: 'a egg', replacement: 'an egg', message: '"egg" 前用 "an"', type: 'article' },
  { pattern: 'an banana', replacement: 'a banana', message: '"banana" 前用 "a"', type: 'article' },
  { pattern: 'an book', replacement: 'a book', message: '"book" 前用 "a"', type: 'article' },
  { pattern: 'an university', replacement: 'a university', message: '"university" 前用 "a"', type: 'article' },
  { pattern: 'an european', replacement: 'a european', message: '"european" 前用 "a"', type: 'article' },

  // ======== 常见拼写错误 ========
  { pattern: 'recieve', replacement: 'receive', message: '"receive" 拼写错误', type: 'spelling' },
  { pattern: 'definately', replacement: 'definitely', message: '"definitely" 拼写错误', type: 'spelling' },
  { pattern: 'seperate', replacement: 'separate', message: '"separate" 拼写错误', type: 'spelling' },
  { pattern: 'occured', replacement: 'occurred', message: '"occurred" 拼写错误', type: 'spelling' },
  { pattern: 'tommorow', replacement: 'tomorrow', message: '"tomorrow" 拼写错误', type: 'spelling' },
  { pattern: 'beleive', replacement: 'believe', message: '"believe" 拼写错误', type: 'spelling' },
  { pattern: 'acheive', replacement: 'achieve', message: '"achieve" 拼写错误', type: 'spelling' },
  { pattern: 'adress', replacement: 'address', message: '"address" 拼写错误', type: 'spelling' },
  { pattern: 'embarass', replacement: 'embarrass', message: '"embarrass" 拼写错误', type: 'spelling' },
  { pattern: 'environement', replacement: 'environment', message: '"environment" 拼写错误', type: 'spelling' },
  { pattern: 'goverment', replacement: 'government', message: '"government" 拼写错误', type: 'spelling' },
  { pattern: 'occassion', replacement: 'occasion', message: '"occasion" 拼写错误', type: 'spelling' },
  { pattern: 'suprise', replacement: 'surprise', message: '"surprise" 拼写错误', type: 'spelling' },
];

/**
 * 执行语法检查
 */
export function checkGrammarSimple(text: string): { matches: GrammarMatch[]; corrected: string } {
  const matches: GrammarMatch[] = [];
  let corrected = text;

  // 记录已匹配的位置范围
  const usedRanges: Array<{ start: number; end: number }> = [];

  for (const rule of grammarRules) {
    if (rule.pattern) {
      // 精确字符串匹配
      const escaped = rule.pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const regex = new RegExp(escaped, 'gi');
      let match;
      while ((match = regex.exec(text)) !== null) {
        const start = match.index;
        const orig = match[0];
        const end = start + orig.length;
        // 跳过重叠
        if (usedRanges.some(r => start < r.end && end > r.start)) continue;
        usedRanges.push({ start, end });

        matches.push({
          original: orig,
          replacement: rule.replacement as string,
          index: start,
          length: orig.length,
          type: rule.type,
          message: rule.message,
          context: buildContext(text, start, orig.length),
        });
      }
    } else if (rule.regex) {
      // 正则匹配（支持动态替换）
      const regex = new RegExp(rule.regex.source, rule.regex.flags);
      let match;
      while ((match = regex.exec(text)) !== null) {
        const start = match.index;
        const orig = match[0];
        const end = start + orig.length;
        if (usedRanges.some(r => start < r.end && end > r.start)) continue;
        usedRanges.push({ start, end });

        const replacement = typeof rule.replacement === 'function'
          ? rule.replacement(match)
          : rule.replacement;

        matches.push({
          original: orig,
          replacement,
          index: start,
          length: orig.length,
          type: rule.type,
          message: rule.message,
          context: buildContext(text, start, orig.length),
        });
      }
    }
  }

  // 从后往前替换，避免索引偏移
  matches.sort((a, b) => b.index - a.index);
  corrected = text;
  for (const m of matches) {
    corrected = corrected.substring(0, m.index) + m.replacement + corrected.substring(m.index + m.length);
  }

  // 最终按索引正序排列用于展示
  matches.sort((a, b) => a.index - b.index);

  return { matches, corrected };
}

function buildContext(text: string, index: number, length: number): string {
  const ctxStart = Math.max(0, index - 10);
  const ctxEnd = Math.min(text.length, index + length + 10);
  const prefix = ctxStart > 0 ? '...' : '';
  const suffix = ctxEnd < text.length ? '...' : '';
  return prefix + text.substring(ctxStart, ctxEnd) + suffix;
}

/** 将动词的第三人称单数形式恢复为原形 */
function verbToBase(verb: string): string {
  const lower = verb.toLowerCase();
  // -ies → -y（如 carries → carry）
  if (lower.endsWith('ies') && lower.length > 3 && !/[aeiou]ies$/i.test(verb)) {
    return verb.slice(0, -3) + 'y';
  }
  // -es → 去掉 es（如 goes → go, watches → watch, passes → pass）
  if (lower.endsWith('es')) {
    const withoutEs = verb.slice(0, -2);
    // 如果去掉 es 后只有一个字母，保留（如 does → do，但 does 特殊处理）
    if (withoutEs.length >= 1) return withoutEs;
  }
  // -s → 去掉 s（如 likes → like）
  if (lower.endsWith('s') && lower.length > 2 && !lower.endsWith('ss')) {
    return verb.slice(0, -1);
  }
  return verb;
}
