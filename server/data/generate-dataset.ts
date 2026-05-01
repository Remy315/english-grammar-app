/**
 * Generate Grammar Check Dataset
 * 
 * 从现有语法规则自动生成 (错误句, 正确句) 训练对
 * 
 * 使用方法：
 *   npx tsx server/data/generate-dataset.ts
 * 
 * 输出：
 *   server/data/dataset.jsonl
 */
import * as fs from 'fs';
import * as path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// ====== 从 grammar-simple.ts 导入规则接口 ======
// 此处直接定义规则结构，避免循环依赖

export interface Rule {
  pattern?: string;
  replacement: string;
  message: string;
  type: string;
}

// ====== 现有 55 条规则的变体模板 ======
// 每条规则生成 3-5 个句子对，覆盖不同上下文

interface RuleTemplate {
  sourceTemplate: string;     // 包含 {error} 占位符的错误句子
  targetTemplate: string;     // 修正后的正确句子（{error} 替换为修正内容）
  ruleType: string;           // 规则类别，用于标注
  ruleSubType: string;        // 子类别
}

const ruleTemplates: RuleTemplate[] = [

  // ======== [综合正则规则] ========
  ...generateComboRules(),

  // ======== [be 动词] ========
  ...generateBeVerbRules(),

  // ======== [have/has] ========
  ...generateHaveHasRules(),

  // ======== [don't/doesn't] ========
  ...generateDontDoesntRules(),

  // ======== [冠词] ========
  ...generateArticleRules(),

  // ======== [拼写错误] ========
  ...generateSpellingRules(),

  // ======== [新增：完成时态] ========
  ...generateTenseRules(),

  // ======== [新增：同音词混淆] ========
  ...generateHomophoneRules(),

  // ======== [新增：比较级] ========
  ...generateComparativeRules(),

  // ======== [新增：可数/不可数] ========
  ...generateCountableRules(),
];

function generateComboRules(): RuleTemplate[] {
  const subjects = ['He', 'She', 'It'];
  const verbs = ['like', 'want', 'need', 'go', 'know'];
  const items: RuleTemplate[] = [];

  for (const s of subjects) {
    for (const v of verbs) {
      const verbS = v === 'go' ? 'goes' : v + 's';
      items.push({
        sourceTemplate: `${s} don't ${verbS} {{0}}.`,
        targetTemplate: `${s} doesn't ${v} {{0}}.`,
        ruleType: 'grammar',
        ruleSubType: 'combo_dont_doesnt',
      });
    }
  }
  return items;
}

function generateBeVerbRules(): RuleTemplate[] {
  const templates: RuleTemplate[] = [];

  const pairs: Array<{ word: string; err: string; corr: string }> = [
    { word: 'I', err: 'is', corr: 'am' },
    { word: 'I', err: 'are', corr: 'am' },
    { word: 'He', err: 'are', corr: 'is' },
    { word: 'She', err: 'are', corr: 'is' },
    { word: 'It', err: 'are', corr: 'is' },
    { word: 'They', err: 'is', corr: 'are' },
    { word: 'We', err: 'is', corr: 'are' },
    { word: 'You', err: 'is', corr: 'are' },
    { word: 'He', err: 'were', corr: 'was' },
    { word: 'She', err: 'were', corr: 'was' },
    { word: 'It', err: 'were', corr: 'was' },
  ];

  for (const { word, err, corr } of pairs) {
    for (const adj of ['happy', 'tired', 'ready', 'hungry']) {
      templates.push({
        sourceTemplate: `${word} ${err} ${adj}.`,
        targetTemplate: `${word} ${corr} ${adj}.`,
        ruleType: 'grammar',
        ruleSubType: 'be_verb',
      });
    }
  }
  return templates;
}

function generateHaveHasRules(): RuleTemplate[] {
  const templates: RuleTemplate[] = [];

  const pairs: Array<{ word: string; err: string; corr: string }> = [
    { word: 'I', err: 'has', corr: 'have' },
    { word: 'He', err: 'have', corr: 'has' },
    { word: 'She', err: 'have', corr: 'has' },
    { word: 'It', err: 'have', corr: 'has' },
    { word: 'They', err: 'has', corr: 'have' },
    { word: 'We', err: 'has', corr: 'have' },
    { word: 'You', err: 'has', corr: 'have' },
  ];

  for (const { word, err, corr } of pairs) {
    for (const noun of ['a dog', 'a car', 'some money', 'an idea']) {
      templates.push({
        sourceTemplate: `${word} ${err} ${noun}.`,
        targetTemplate: `${word} ${corr} ${noun}.`,
        ruleType: 'grammar',
        ruleSubType: 'have_has',
      });
    }
  }
  return templates;
}

function generateDontDoesntRules(): RuleTemplate[] {
  const templates: RuleTemplate[] = [];

  const pairs: Array<{ word: string; err: string; corr: string }> = [
    { word: 'He', err: "don't", corr: "doesn't" },
    { word: 'She', err: "don't", corr: "doesn't" },
    { word: 'It', err: "don't", corr: "doesn't" },
    { word: 'They', err: "doesn't", corr: "don't" },
    { word: 'We', err: "doesn't", corr: "don't" },
    { word: 'I', err: "doesn't", corr: "don't" },
    { word: 'You', err: "doesn't", corr: "don't" },
  ];

  for (const { word, err, corr } of pairs) {
    for (const verb of ['like', 'know', 'want', 'have']) {
      templates.push({
        sourceTemplate: `${word} ${err} ${verb} it.`,
        targetTemplate: `${word} ${corr} ${verb} it.`,
        ruleType: 'grammar',
        ruleSubType: 'dont_doesnt',
      });
    }
  }
  return templates;
}

function generateArticleRules(): RuleTemplate[] {
  const templates: RuleTemplate[] = [];

  // a → an (before vowel sound)
  const aToAn: Array<{ word: string; article: string }> = [
    { word: 'apple', article: 'an' },
    { word: 'orange', article: 'an' },
    { word: 'egg', article: 'an' },
    { word: 'idea', article: 'an' },
    { word: 'hour', article: 'an' },
  ];
  for (const { word, article } of aToAn) {
    templates.push({
      sourceTemplate: `I want a ${word}.`,
      targetTemplate: `I want ${article} ${word}.`,
      ruleType: 'article',
      ruleSubType: 'a_to_an',
    });
    templates.push({
      sourceTemplate: `It is a ${word}.`,
      targetTemplate: `It is ${article} ${word}.`,
      ruleType: 'article',
      ruleSubType: 'a_to_an',
    });
  }

  // an → a (before consonant sound)
  const anToA: Array<{ word: string }> = [
    { word: 'banana' },
    { word: 'book' },
    { word: 'university' },
    { word: 'european' },
    { word: 'dog' },
  ];
  for (const { word } of anToA) {
    templates.push({
      sourceTemplate: `I want an ${word}.`,
      targetTemplate: `I want a ${word}.`,
      ruleType: 'article',
      ruleSubType: 'an_to_a',
    });
  }

  return templates;
}

function generateSpellingRules(): RuleTemplate[] {
  const spellings: Array<{ wrong: string; correct: string }> = [
    { wrong: 'recieve', correct: 'receive' },
    { wrong: 'definately', correct: 'definitely' },
    { wrong: 'seperate', correct: 'separate' },
    { wrong: 'occured', correct: 'occurred' },
    { wrong: 'tommorow', correct: 'tomorrow' },
    { wrong: 'beleive', correct: 'believe' },
    { wrong: 'acheive', correct: 'achieve' },
    { wrong: 'adress', correct: 'address' },
    { wrong: 'embarass', correct: 'embarrass' },
    { wrong: 'environement', correct: 'environment' },
    { wrong: 'goverment', correct: 'government' },
    { wrong: 'occassion', correct: 'occasion' },
    { wrong: 'suprise', correct: 'surprise' },
  ];

  const templates: RuleTemplate[] = [];
  for (const { wrong, correct } of spellings) {
    templates.push({
      sourceTemplate: `Please ${wrong} it.`,
      targetTemplate: `Please ${correct} it.`,
      ruleType: 'spelling',
      ruleSubType: 'common_spelling',
    });
    templates.push({
      sourceTemplate: `I will ${wrong} it.`,
      targetTemplate: `I will ${correct} it.`,
      ruleType: 'spelling',
      ruleSubType: 'common_spelling',
    });
    templates.push({
      sourceTemplate: `Did you ${wrong} it?`,
      targetTemplate: `Did you ${correct} it?`,
      ruleType: 'spelling',
      ruleSubType: 'common_spelling',
    });
  }
  return templates;
}

// ====== 新增规则的数据集 ======

function generateTenseRules(): RuleTemplate[] {
  const templates: RuleTemplate[] = [];

  const tenseErrors: Array<{ wrong: string; correct: string }> = [
    { wrong: 'have went', correct: 'have gone' },
    { wrong: 'have wrote', correct: 'have written' },
    { wrong: 'have saw', correct: 'have seen' },
    { wrong: 'have took', correct: 'have taken' },
    { wrong: 'have ate', correct: 'have eaten' },
    { wrong: 'has went', correct: 'has gone' },
    { wrong: 'has wrote', correct: 'has written' },
    { wrong: 'has saw', correct: 'has seen' },
    { wrong: 'have came', correct: 'have come' },
    { wrong: 'have did', correct: 'have done' },
  ];

  for (const { wrong, correct } of tenseErrors) {
    templates.push({
      sourceTemplate: `I ${wrong} there before.`,
      targetTemplate: `I ${correct} there before.`,
      ruleType: 'grammar',
      ruleSubType: 'tense_perfect',
    });
    templates.push({
      sourceTemplate: `She ${wrong} home.`,
      targetTemplate: `She ${correct} home.`,
      ruleType: 'grammar',
      ruleSubType: 'tense_perfect',
    });
  }
  return templates;
}

function generateHomophoneRules(): RuleTemplate[] {
  const templates: RuleTemplate[] = [];

  const homophones: Array<{ context: string; wrong: string; correct: string }> = [
    { context: 'There are many.', wrong: 'Their', correct: 'There' },
    { context: 'Their house is big.', wrong: 'There', correct: 'Their' },
    { context: "They're happy.", wrong: 'Their', correct: "They're" },
    { context: "They're going.", wrong: 'There', correct: "They're" },
    { context: "You're welcome.", wrong: 'Your', correct: "You're" },
    { context: "You're right.", wrong: 'Your', correct: "You're" },
    { context: "It's a cat.", wrong: 'Its', correct: "It's" },
    { context: "It's mine.", wrong: 'Its', correct: "It's" },
  ];

  for (const { context, wrong, correct } of homophones) {
    const correctedContext = context.replace(wrong, correct);
    templates.push({
      sourceTemplate: context,
      targetTemplate: correctedContext,
      ruleType: 'grammar',
      ruleSubType: 'homophone',
    });
  }
  return templates;
}

function generateComparativeRules(): RuleTemplate[] {
  return [
    { sourceTemplate: 'This is more better.', targetTemplate: 'This is better.', ruleType: 'grammar', ruleSubType: 'comparative' },
    { sourceTemplate: 'It is more bigger.', targetTemplate: 'It is bigger.', ruleType: 'grammar', ruleSubType: 'comparative' },
    { sourceTemplate: 'She is more smarter.', targetTemplate: 'She is smarter.', ruleType: 'grammar', ruleSubType: 'comparative' },
    { sourceTemplate: 'He runs more faster.', targetTemplate: 'He runs faster.', ruleType: 'grammar', ruleSubType: 'comparative' },
    { sourceTemplate: 'This is most easiest.', targetTemplate: 'This is easiest.', ruleType: 'grammar', ruleSubType: 'superlative' },
    { sourceTemplate: 'She is most happiest.', targetTemplate: 'She is happiest.', ruleType: 'grammar', ruleSubType: 'superlative' },
  ];
}

function generateCountableRules(): RuleTemplate[] {
  return [
    { sourceTemplate: 'I have many informations.', targetTemplate: 'I have much information.', ruleType: 'grammar', ruleSubType: 'countable' },
    { sourceTemplate: 'He gave many advices.', targetTemplate: 'He gave much advice.', ruleType: 'grammar', ruleSubType: 'countable' },
    { sourceTemplate: 'We need many equipments.', targetTemplate: 'We need much equipment.', ruleType: 'grammar', ruleSubType: 'countable' },
    { sourceTemplate: 'She has many luggages.', targetTemplate: 'She has much luggage.', ruleType: 'grammar', ruleSubType: 'countable' },
    { sourceTemplate: 'There is much books.', targetTemplate: 'There are many books.', ruleType: 'grammar', ruleSubType: 'countable' },
    { sourceTemplate: 'I have much friends.', targetTemplate: 'I have many friends.', ruleType: 'grammar', ruleSubType: 'countable' },
    { sourceTemplate: 'Many water is needed.', targetTemplate: 'Much water is needed.', ruleType: 'grammar', ruleSubType: 'countable' },
    { sourceTemplate: 'I have many homework.', targetTemplate: 'I have much homework.', ruleType: 'grammar', ruleSubType: 'countable' },
    { sourceTemplate: 'She has a furniture.', targetTemplate: 'She has furniture.', ruleType: 'grammar', ruleSubType: 'countable' },
    { sourceTemplate: 'He gave me an advice.', targetTemplate: 'He gave me some advice.', ruleType: 'grammar', ruleSubType: 'countable' },
  ];
}

// ====== 数据项接口 ======

interface DatasetItem {
  source: string;
  target: string;
  rule: string;
  type: string;
}

// ====== 将模板中的 {{0}} 替换为具体填充词 ======

const fillers = [
  'every day',
  'right now',
  'in the morning',
  'at school',
  'for fun',
];

function instantiateTemplate(template: string, seed: number): string {
  const filler = fillers[seed % fillers.length];
  return template.replace(/\{\{(\d+)\}\}/g, (_, num) => {
    const idx = (seed + parseInt(num)) % fillers.length;
    return fillers[idx];
  });
}

// ====== 主函数 ======

function generateDataset(): DatasetItem[] {
  const items: DatasetItem[] = [];
  const seen = new Set<string>();

  // 去重集合
  const addItem = (item: DatasetItem) => {
    const key = `${item.source}|${item.target}`;
    if (!seen.has(key)) {
      seen.add(key);
      items.push(item);
    }
  };

  for (let i = 0; i < ruleTemplates.length; i++) {
    const tpl = ruleTemplates[i];
    const { sourceTemplate, targetTemplate, ruleType, ruleSubType } = tpl;

    // 替换占位符（combo 规则中的 {{0}}）
    const source = sourceTemplate.includes('{{')
      ? instantiateTemplate(sourceTemplate, i)
      : sourceTemplate;
    const target = targetTemplate.includes('{{')
      ? instantiateTemplate(targetTemplate, i)
      : targetTemplate;

    addItem({
      source,
      target,
      rule: ruleSubType,
      type: ruleType,
    });
  }

  return items;
}

// ====== 输出 ======

function main() {
  const dataset = generateDataset();
  const outputDir = path.resolve(__dirname);
  const outputPath = path.join(outputDir, 'dataset.jsonl');

  // 确保目录存在
  if (!fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true });
  }

  // 写入 JSONL
  const stream = fs.createWriteStream(outputPath, 'utf-8');
  for (const item of dataset) {
    stream.write(JSON.stringify(item) + '\n');
  }
  stream.end();

  // 按类型统计
  const stats: Record<string, number> = {};
  for (const item of dataset) {
    stats[item.type] = (stats[item.type] || 0) + 1;
  }

  console.log(`\n📊 数据集生成完成！`);
  console.log(`   输出路径: ${outputPath}`);
  console.log(`   总条目数: ${dataset.length}`);
  console.log(`\n   分类统计:`);
  for (const [type, count] of Object.entries(stats)) {
    console.log(`     ${type}: ${count} 条`);
  }
  console.log(`\n   运行 npx tsx server/data/generate-dataset.ts 生成`);
}

main();
