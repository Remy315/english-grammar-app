/**
 * API 自动化测试脚本
 * 测试语法检查和翻译功能
 * 
 * 使用方法：
 * 1. 确保后端服务器正在运行（端口 5000）
 * 2. 运行：node test-api.js
 */

const BASE_URL = 'http://localhost:5000/api/v1';

// 测试数据
const testCases = {
  grammar: [
    {
      name: '测试主谓一致错误',
      text: 'He have a book. She are happy.',
      expectedMinMatches: 2,
    },
    {
      name: '测试冠词错误',
      text: 'I have a apple and an cat.',
      expectedMinMatches: 2,
    },
    {
      name: '测试拼写错误',
      text: 'I recieve your letter. It is definately good.',
      expectedMinMatches: 2,
    },
    {
      name: '测试正确句子（应无错误）',
      text: 'This is a correct sentence.',
      expectedMinMatches: 0,
    },
  ],
  translate: [
    {
      name: '测试英译中',
      text: 'Hello, how are you?',
      targetLang: 'zh',
      expectedContains: ['你好', '您'],
    },
    {
      name: '测试简单短语翻译',
      text: 'Thank you',
      targetLang: 'zh',
      expectedContains: ['谢谢'],
    },
  ],
};

// 颜色输出
const colors = {
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  reset: '\x1b[0m',
};

function log(color, message) {
  console.log(`${colors[color]}${message}${colors.reset}`);
}

// 测试语法检查 API
async function testGrammarCheck() {
  log('blue', '\n📝 测试语法检查 API\n' + '='.repeat(50));
  
  let passed = 0;
  let failed = 0;

  for (const testCase of testCases.grammar) {
    try {
      log('yellow', `\n🧪 ${testCase.name}`);
      log('blue', `   输入: "${testCase.text}"`);

      const response = await fetch(`${BASE_URL}/grammar/check`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: testCase.text }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      
      log('blue', `   发现错误数: ${data.matchCount}`);
      log('blue', `   使用 API: ${data.usedAPI}`);
      
      if (data.corrected) {
        log('green', `   纠正后: "${data.corrected}"`);
      }

      // 显示前3个错误
      if (data.matches && data.matches.length > 0) {
        log('yellow', '   错误详情:');
        data.matches.slice(0, 3).forEach((match, idx) => {
          log('blue', `     ${idx + 1}. "${match.original}" → "${match.replacement}"`);
          log('blue', `        类型: ${match.type}, 提示: ${match.message}`);
        });
      }

      // 验证结果
      if (data.matchCount >= testCase.expectedMinMatches) {
        log('green', '   ✅ 测试通过');
        passed++;
      } else {
        log('red', `   ❌ 测试失败: 期望至少 ${testCase.expectedMinMatches} 个错误，实际发现 ${data.matchCount} 个`);
        failed++;
      }
    } catch (error) {
      log('red', `   ❌ 测试失败: ${error.message}`);
      failed++;
    }
  }

  return { passed, failed };
}

// 测试翻译 API
async function testTranslate() {
  log('blue', '\n🌐 测试翻译 API\n' + '='.repeat(50));
  
  let passed = 0;
  let failed = 0;

  for (const testCase of testCases.translate) {
    try {
      log('yellow', `\n🧪 ${testCase.name}`);
      log('blue', `   输入: "${testCase.text}"`);
      log('blue', `   目标语言: ${testCase.targetLang}`);

      const response = await fetch(`${BASE_URL}/translate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          text: testCase.text,
          targetLang: testCase.targetLang,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      
      log('blue', `   翻译结果: "${data.translated}"`);
      log('blue', `   使用提供商: ${data.provider}`);
      log('blue', `   使用 API: ${data.usedAPI}`);

      // 验证翻译结果
      const hasExpectedContent = testCase.expectedContains.some(keyword => 
        data.translated.includes(keyword)
      );

      if (hasExpectedContent) {
        log('green', '   ✅ 测试通过');
        passed++;
      } else {
        log('red', `   ❌ 测试失败: 翻译结果不包含期望的关键词 ${JSON.stringify(testCase.expectedContains)}`);
        failed++;
      }
    } catch (error) {
      log('red', `   ❌ 测试失败: ${error.message}`);
      failed++;
    }
  }

  return { passed, failed };
}

// 测试验证 API
async function testVerify() {
  log('blue', '\n✅ 测试验证 API\n' + '='.repeat(50));
  
  let passed = 0;
  let failed = 0;

  const verifyTests = [
    {
      name: '测试正确答案',
      original: 'He has a book.',
      userAnswer: 'He has a book.',
      correctAnswer: 'He has a book.',
      expectedCorrect: true,
    },
    {
      name: '测试错误答案',
      original: 'He have a book.',
      userAnswer: 'He haves a book.',
      correctAnswer: 'He has a book.',
      expectedCorrect: false,
    },
  ];

  for (const testCase of verifyTests) {
    try {
      log('yellow', `\n🧪 ${testCase.name}`);
      log('blue', `   用户答案: "${testCase.userAnswer}"`);
      log('blue', `   正确答案: "${testCase.correctAnswer}"`);

      const response = await fetch(`${BASE_URL}/grammar/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          original: testCase.original,
          userAnswer: testCase.userAnswer,
          correctAnswer: testCase.correctAnswer,
        }),
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();
      
      log('blue', `   是否正确: ${data.isCorrect}`);
      log('blue', `   得分: ${data.score}`);
      log('blue', `   反馈: ${data.feedback}`);

      if (data.isCorrect === testCase.expectedCorrect) {
        log('green', '   ✅ 测试通过');
        passed++;
      } else {
        log('red', `   ❌ 测试失败: 期望 ${testCase.expectedCorrect}，实际 ${data.isCorrect}`);
        failed++;
      }
    } catch (error) {
      log('red', `   ❌ 测试失败: ${error.message}`);
      failed++;
    }
  }

  return { passed, failed };
}

// 主测试函数
async function runTests() {
  log('green', '\n🚀 开始 API 自动化测试\n' + '='.repeat(50));
  log('yellow', '⚠️  请确保后端服务器正在运行（端口 5000）');
  log('yellow', '⚠️  如果服务器未启动，请运行：cd server && pnpm dev\n');

  const startTime = Date.now();
  
  try {
    // 测试语法检查
    const grammarResults = await testGrammarCheck();
    
    // 测试翻译
    const translateResults = await testTranslate();
    
    // 测试验证
    const verifyResults = await testVerify();

    // 汇总结果
    const totalPassed = grammarResults.passed + translateResults.passed + verifyResults.passed;
    const totalFailed = grammarResults.failed + translateResults.failed + verifyResults.failed;
    const totalTests = totalPassed + totalFailed;
    const duration = ((Date.now() - startTime) / 1000).toFixed(2);

    log('blue', '\n' + '='.repeat(50));
    log('green', `\n✅ 测试完成！`);
    log('blue', `\n📊 测试结果统计:`);
    log('green', `   通过: ${totalPassed}/${totalTests}`);
    if (totalFailed > 0) {
      log('red', `   失败: ${totalFailed}/${totalTests}`);
    }
    log('blue', `   耗时: ${duration}秒`);

    if (totalFailed === 0) {
      log('green', '\n🎉 所有测试通过！API 功能正常。');
    } else {
      log('red', '\n⚠️  部分测试失败，请检查 API 配置和网络连接。');
      log('yellow', '提示：');
      log('yellow', '  1. 检查 .env 文件中的 API 配置');
      log('yellow', '  2. 确认网络连接正常（可访问 LibreTranslate 和 LanguageTool）');
      log('yellow', '  3. 查看服务器日志获取详细错误信息');
    }
  } catch (error) {
    log('red', `\n❌ 测试执行失败: ${error.message}`);
    log('yellow', '提示：请确保后端服务器正在运行（端口 5000）');
    process.exit(1);
  }
}

// 运行测试
runTests();
