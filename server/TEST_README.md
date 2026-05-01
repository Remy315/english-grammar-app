# API 测试指南

本目录包含自动化测试脚本，用于测试改进后的语法检查和翻译 API。

## 📋 改进内容

### 1. 语法检查 API (`/api/v1/grammar/check`)
- ✅ 接入 **LanguageTool API**（免费、专业的语法检查）
- ✅ 支持主谓一致、冠词、拼写、时态等多种错误检测
- ✅ 自动纠正并给出建议
- ✅ 后备方案：正则匹配（当 API 不可用时）

### 2. 翻译 API (`/api/v1/translate`)
- ✅ 接入 **LibreTranslate API**（免费开源翻译）
- ✅ 支持 **DeepSeek API**（可选，更高质量）
- ✅ 支持中英互译
- ✅ 智能选择翻译后端
- ✅ 后备方案：字典翻译（当 API 不可用时）

---

## 🚀 快速开始

### 1. 启动后端服务器

在 `server` 目录下运行：

```bash
cd d:\桌面\projects\server
pnpm dev
```

或者使用 npm：

```bash
npm run dev
```

**成功标志**：
```
✅ Server running on port 5000
📊 Grammar check: LanguageTool API
🌐 Translation: LibreTranslate API
```

### 2. 运行测试

#### 方法一：使用 PowerShell（推荐 Windows 用户）

```powershell
cd d:\桌面\projects\server
.\test-api.ps1
```

#### 方法二：使用 Node.js

```bash
cd d:\桌面\projects\server
node test-api.js
```

#### 方法三：手动测试（使用 curl）

**测试语法检查**：
```bash
curl -X POST http://localhost:5000/api/v1/grammar/check \
  -H "Content-Type: application/json" \
  -d "{\"text\":\"He have a apple.\"}"
```

**测试翻译**：
```bash
curl -X POST http://localhost:5000/api/v1/translate \
  -H "Content-Type: application/json" \
  -d "{\"text\":\"Hello, world!\",\"targetLang\":\"zh\"}"
```

---

## 📊 预期测试结果

### 语法检查测试

**输入**：
```json
{
  "text": "He have a apple. She are happy."
}
```

**预期输出**：
```json
{
  "original": "He have a apple. She are happy.",
  "corrected": "He has an apple. She is happy.",
  "matches": [
    {
      "original": "have",
      "replacement": "has",
      "type": "GRAMMAR_AGREEMENT",
      "message": "Use third-person singular verb"
    },
    {
      "original": "a apple",
      "replacement": "an apple",
      "type": "CONFUSION_RULE",
      "message": "Use 'an' before vowel sound"
    }
  ],
  "matchCount": 3,
  "usedAPI": true
}
```

### 翻译测试

**输入**：
```json
{
  "text": "Hello, how are you?",
  "targetLang": "zh"
}
```

**预期输出**：
```json
{
  "original": "Hello, how are you?",
  "translated": "你好，你好吗？",
  "sourceLang": "en",
  "targetLang": "zh",
  "provider": "libretranslate",
  "usedAPI": true
}
```

---

## ⚙️ 配置说明

### 使用免费 API（无需配置）

默认配置使用 **LibreTranslate 公共实例** 和 **LanguageTool 公共 API**，无需任何 API Key。

### 使用 DeepSeek API（可选，更高质量）

如果您有 DeepSeek API Key：

1. 访问 https://platform.deepseek.com/ 获取 API Key
2. 编辑 `server/.env` 文件：
   ```bash
   DEEPSEEK_API_KEY=your_actual_api_key_here
   TRANSLATE_PROVIDER=deepseek
   USE_DEEPSEEK_FOR_GRAMMAR=true
   ```
3. 重启服务器

---

## 🧪 测试脚本说明

### `test-api.js`（Node.js）

**功能**：
- ✅ 自动化测试语法检查 API
- ✅ 自动化测试翻译 API
- ✅ 自动化测试验证 API
- ✅ 彩色输出，易于阅读
- ✅ 统计测试结果

**适用场景**：
- 完整的功能测试
- CI/CD 集成
- 详细错误报告

### `test-api.ps1`（PowerShell）

**功能**：
- ✅ 快速测试语法检查
- ✅ 快速测试翻译
- ✅ 自动检查服务器状态
- ✅ Windows 风格输出

**适用场景**：
- Windows 用户快速测试
- 手动验证 API 功能
- 教学演示

---

## 📝 测试覆盖

| 功能 | 测试用例 | 预期结果 |
|------|----------|----------|
| **语法检查** | 主谓一致错误 | 检测到 "have" → "has" |
|  | 冠词错误 | 检测到 "a apple" → "an apple" |
|  | 拼写错误 | 检测到 "recieve" → "receive" |
|  | 正确句子 | 无错误（matchCount = 0） |
| **翻译** | 英译中 | "Hello" → "你好" |
|  | 简单短语 | "Thank you" → "谢谢" |
| **验证** | 正确答案 | isCorrect = true, score = 100 |
|  | 错误答案 | isCorrect = false, 给出建议 |

---

## 🔧 故障排查

### 问题 1：服务器无法启动

**错误信息**：`Error: Cannot find module 'express'`

**解决方法**：
```bash
cd d:\桌面\projects\server
pnpm install
```

### 问题 2：API 返回错误

**错误信息**：`Translation failed` 或 `Grammar check error`

**可能原因**：
1. 网络连接问题（无法访问公共 API）
2. API 限流（公共实例有频率限制）

**解决方法**：
- 检查网络连接
- 等待几秒后重试
- 查看服务器日志获取详细错误

### 问题 3：测试结果不符合预期

**现象**：`usedAPI: false`

**原因**：API 调用失败，使用了后备方案

**解决方法**：
- 检查 `.env` 配置
- 确认 API URL 可访问
- 查看服务器控制台日志

---

## 📈 性能对比

| 方案 | 速度 | 质量 | 成本 | 推荐场景 |
|------|------|------|------|----------|
| **LanguageTool API** | 快 | ⭐⭐⭐⭐ | 免费 | 日常语法检查 |
| **LibreTranslate API** | 快 | ⭐⭐⭐ | 免费 | 简单翻译 |
| **DeepSeek API** | 中 | ⭐⭐⭐⭐⭐ | 付费 | 高质量翻译 |
| **后备方案** | 极快 | ⭐⭐ | 免费 | API 不可用时的降级 |

---

## 🎯 下一步

测试通过后，您可以：

1. **在前端测试** - 启动 Expo 应用，测试实际用户体验
2. **调整配置** - 根据需求选择翻译和语法检查提供商
3. **部署到生产** - 使用自己的 API 实例以获得更好性能
4. **扩展功能** - 添加更多语言支持或自定义规则

---

## 📞 支持

如果遇到问题，请：
1. 查看 `server/src/routes/grammar.ts` 和 `translate.ts` 的源代码
2. 检查 `.env` 配置文件
3. 查看服务器控制台日志
4. 确保网络连接正常（可访问外部 API）

---

**🎉 祝测试顺利！**
