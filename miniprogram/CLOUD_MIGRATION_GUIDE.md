# GrammarFloat 云开发迁移指南

## 🎉 恭喜！你已经从 Express.js 后端迁移到微信云开发

**迁移前 vs 迁移后对比：**

| 维度 | 迁移前 (Express + 服务器) | 迁移后 (云开发) |
|------|--------------------------|----------------|
| **成本** | 需要买服务器/云托管 | 开发阶段免费 |
| **部署** | 需要配置 Docker/服务器 | 一键上传部署 |
| **数据库** | SQLite / PostgreSQL | 云数据库（免费） |
| **存储** | 本地文件 | 云存储（免费） |
| **运维** | 自己维护 | 腾讯云托管 |

---

## 📁 新增文件结构

```
miniprogram/
├── cloudfunctions/          # 🆕 云函数目录
│   ├── grammar/            # 语法检查云函数
│   │   ├── index.js
│   │   └── package.json
│   ├── translate/          # 翻译云函数
│   │   ├── index.js
│   │   └── package.json
│   ├── history/            # 历史记录云函数（使用云数据库）
│   │   ├── index.js
│   │   └── package.json
│   └── ocr/                # OCR 文字识别云函数（使用云存储）
│       ├── index.js
│       └── package.json
├── app.js                  # ✏️ 已修改 - 初始化云开发
└── utils/api.js            # ✏️ 已修改 - 改用云函数调用
```

---

## 🚀 快速开始（5步搞定）

### 第1步：打开微信开发者工具

用微信开发者工具打开 `miniprogram` 目录。

你应该能看到 `cloudfunctions/` 目录显示了一个小云朵图标 ☁️，说明云开发已启用！

### 第2步：创建云开发环境

1. 点击工具栏的 **「云开发」** 按钮（或点击 `cloudfunctions/` 文件夹右键）
2. 选择 **「开通云开发」**
3. 创建环境：
   - 环境名称：`grammar-float-prod`（或你喜欢的名字）
   - **选择免费的基础版**
4. 记住你的 **环境 ID**（类似 `grammar-float-xxx`）

### 第3步：配置环境 ID（可选）

如果你有多个云环境，在 `miniprogram/app.js` 中指定：

```javascript
wx.cloud.init({
  env: 'your-env-id',  // 替换为你的环境ID
  traceUser: true,
})
```

> **提示**：如果不指定 `env`，会默认使用创建的第一个环境。

### 第4步：创建数据库集合

1. 打开 **云开发控制台** → **数据库**
2. 点击 **新建集合**
3. 输入集合名称：`history`
4. 权限设置：**仅创建者可读写**（默认即可）

### 第5步：上传部署云函数

在微信开发者工具中：

```
右键 cloudfunctions/grammar 文件夹
    → 选择「上传并部署：云端安装依赖」

右键 cloudfunctions/translate 文件夹  
    → 选择「上传并部署：云端安装依赖」

右键 cloudfunctions/history 文件夹
    → 选择「上传并部署：云端安装依赖」

右键 cloudfunctions/ocr 文件夹
    → 选择「上传并部署：云端安装依赖」
```

> ⚠️ **重要**：每个云函数都要单独上传！等待上传完成后再上传下一个。

---

## ✅ 测试验证

### 1. 语法检查功能测试

```javascript
// 在小程序控制台测试
const api = require('./utils/api')
api.checkGrammar('She go to school yesterday.')
  .then(res => console.log('语法检查结果:', res))
  .catch(err => console.error('错误:', err))
```

**预期输出**：
```json
{
  "original": "She go to school yesterday.",
  "corrected": "She goes to school yesterday.", 
  "matches": [...],
  "matchCount": 1,
  "provider": "hybrid"
}
```

### 2. 翻译功能测试

```javascript
api.translate('你好世界', 'en')
  .then(res => console.log('翻译结果:', res))
```

**预期输出**：
```json
{
  "original": "你好世界",
  "translated": "Hello World",
  "sourceLang": "zh",
  "targetLang": "en"
}
```

### 3. 历史记录测试

```javascript
// 添加记录
api.addHistory({
  type: 'translate',
  original: 'Hello',
  result: '你好',
}).then(console.log)

// 获取记录
api.getHistory(10, 0).then(console.log)
```

### 4. OCR 功能测试

```javascript
// 需要提供图片临时路径
// 在页面中选择图片后调用：
// wx.chooseImage({
//   success: (res) => {
//     api.extractTextFromImage(res.tempFilePaths[0])
//       .then(ocrRes => console.log('OCR结果:', ocrRes))
//   }
// })
```

---

## 🔧 常见问题排查

### Q1: 云函数调用报错 "cloud function not found"

**原因**：云函数未上传成功

**解决**：
1. 右键云函数文件夹 → 上传并部署
2. 确认控制台显示"上传成功"
3. 刷新开发者工具后重试

### Q2: 数据库操作失败 "permission denied"

**原因**：数据库权限设置不正确

**解决**：
1. 打开云开发控制台 → 数据库
2. 点击 `history` 集合 → 权限设置
3. 改为 **「所有用户可读写」**（开发阶段）或保持默认 **「仅创建者可读写」**

### Q3: OCR 功能报错 "Tesseract initialization failed"

**原因**：Tesseract.js 在云函数环境中需要特殊处理

**解决方案A**（推荐）：使用微信官方的 OCR 插件
- 微信提供了 `ocr-navigator` 插件，更稳定

**解决方案B**：简化 OCR 实现
- 如果不需要复杂 OCR，可以考虑使用第三方 OCR API

### Q4: 免费额度用完了怎么办？

**当前免费政策**：
- ✅ **开发阶段**：永久免费（只要不上线发布）
- ⚠️ **上线发布后**：开始计费（但基础版很便宜）

**基础版价格参考**（2025年）：
| 资源 | 免费额度 | 超出价格 |
|------|---------|---------|
| 数据库读 | 5万次/天 | ¥0.03/万次 |
| 数据库写 | 3万次/天 | ¥0.075/万次 |
| 云存储 | 5GB 免费 | ¥0.12/GB/月 |
| 云函数 | 20GB内存*秒/天 | ¥0.00011/Gb秒 |

> 对于个人学习项目来说，**免费额度完全够用**！

---

## 📊 架构说明

```
┌─────────────────────────────────────────────┐
│           微信小程序客户端                    │
│         (miniprogram/)                       │
│                                              │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐   │
│  │ 语法检查页 │  │  翻译页  │  │ OCR 页面 │   │
│  └────┬─────┘  └────┬─────┘  └────┬─────┘   │
│       │              │             │          │
│       └──────────────┼─────────────┘          │
│                      ▼                        │
│              utils/api.js                     │
│         （云函数调用封装）                      │
└────────────────────┬────────────────────────┘
                     │ wx.cloud.callFunction()
                     ▼
┌─────────────────────────────────────────────┐
│           ☁️ 微信云开发平台                   │
│                                              │
│  ┌──────────┐  ┌──────────┐                 │
│  │ grammar  │  │ translate│  ← 云函数        │
│  │ history  │  │   ocr    │     (Serverless) │
│  └────┬─────┘  └────┬─────┘                 │
│       │              │                        │
│       ▼              ▼                        │
│  ┌────────┐  ┌──────────────┐                │
│  │ 云数据库 │  │   云存储     │                │
│  │history │  │  OCR图片缓存 │                │
│  └────────┘  └──────────────┘                │
│                                              │
│  💰 完全免费（开发阶段）                       │
└─────────────────────────────────────────────┘
```

---

## 🔒 安全性说明

### 云开发自动提供的保护

✅ **用户身份识别**：无需手动管理 session/token，`OPENID` 自动获取  
✅ **防伪造请求**：只有你的小程序能调用这些云函数  
✅ **数据隔离**：每个用户只能看到自己的历史记录  
✅ **HTTPS 加密**：所有通信自动加密  

### 不需要再做的事情

❌ ~~配置 CORS~~  
❌ ~~管理用户 Token~~  
❌ ~~搭建 HTTPS~~  
❌ ~~购买 SSL 证书~~  
❌ ~~担心服务器被攻击~~  

---

## 🔄 从旧版本回滚（如果需要）

如果你想恢复到原来的 Express.js 版本：

1. 使用 Git 回退代码：
```bash
git checkout HEAD~1 -- miniprogram/app.js miniprogram/utils/api.js
git checkout HEAD~1 -- miniprogram/project.config.json
```

2. 确保 Express 服务器正在运行

---

## 📞 技术支持

如果遇到问题，可以查看：

- [微信云开发官方文档](https://developers.weixin.qq.com/miniprogram/dev/wxcloud/basis/getting-started.html)
- [云函数调试指南](https://developers.weixin.qq.com/miniprogram/dev/wxcloud/guide/functions/debug.html)
- [云数据库使用指南](https://developers.weixin.qq.com/miniprogram/dev/wxcloud/guide/database.html)

---

## ✨ 下一步建议

现在你已经成功迁移到云开发了！可以考虑：

1. **添加用户系统** - 利用 OPENID 自动识别用户
2. **数据统计分析** - 在云开发控制台查看数据报表
3. **定时任务** - 清理过期数据
4. **内容安全检测** - 使用云开发的内容安全 API 过滤敏感词
5. **多端同步** - 同一账号在不同设备上共享数据

---

**🎊 恭喜！你现在拥有了一个完全免费的、无需服务器的、由腾讯托管的云端应用！**
