# GrammarFloat - 英文语法检查助手

GrammarFloat 是一款基于 React Native 和 Express.js 的浮窗式英文语法检查小程序,支持语法检查、翻译、图片识别和学习模式等功能。

## 功能特性

- ✅ **浮窗设计** - 可拖拽的浮窗按钮,随时快速访问
- ✅ **语法检查** - 支持拼写检查、语法修正、冠词错误检测等
- ✅ **智能翻译** - 中英文互译,支持多种翻译引擎
- ✅ **图片识别 (OCR)** - 从图片中提取文字,支持中英日韩多语言
- ✅ **学习模式** - 交互式语法练习,帮助你学习语法知识
- ✅ **历史记录** - 自动保存检查和翻译记录,方便回顾
- ✅ **离线缓存** - 支持离线使用缓存结果,减少网络请求
- ✅ **跨平台** - 支持 iOS、Android 和 Web 平台

## 快速开始

### 1. 安装依赖

```bash
# 安装根目录依赖
pnpm install

# 安装客户端依赖
cd client && pnpm install

# 安装服务端依赖
cd ../server && pnpm install
```

### 2. 配置环境变量

**服务端配置** (`server/.env`):

```env
PORT=9091
DB_TYPE=sqlite
NODE_ENV=development
```

**客户端配置** (`client/.env`):

```env
EXPO_PUBLIC_BACKEND_BASE_URL=http://localhost:9091
```

### 3. 启动开发服务器

```bash
# 从根目录启动
pnpm dev
```

这将同时启动:
- 前端开发服务器 (Expo): http://localhost:8081
- 后端 API 服务: http://localhost:9091

## 项目结构

```
grammar-float/
├── client/                    # React Native 前端代码
│   ├── app/                  # Expo Router 路由目录
│   ├── screens/              # 页面实现
│   ├── components/           # 可复用组件
│   ├── contexts/             # React Context
│   ├── hooks/                # 自定义 Hooks
│   ├── utils/                # 工具函数
│   └── package.json
│
├── server/                   # Express.js 后端代码
│   ├── src/
│   │   ├── index.ts         # 服务端入口
│   │   ├── routes/          # API 路由
│   │   ├── middleware/      # 中间件
│   │   ├── validation/      # 数据验证
│   │   └── db/              # 数据库配置
│   └── package.json
│
├── package.json             # 工作区根配置
└── pnpm-workspace.yaml      # pnpm workspace 配置
```

## 核心功能使用

### 语法检查

1. 点击浮窗打开快速面板
2. 选择"语法检查"功能
3. 输入或粘贴英文文本
4. 点击"检查语法"按钮
5. 查看修正结果和学习详情

### 翻译功能

1. 打开快速面板
2. 选择"翻译"功能
3. 输入中英文本
4. 选择翻译方向(中→英 或 英→中)
5. 获取翻译结果

### 图片识别 (OCR)

1. 打开快速面板
2. 选择"图片识别"功能
3. 从相册选择图片或拍摄照片
4. 选择识别语言
5. 点击"识别文字"获取结果

### 学习模式

1. 在语法检查结果页面
2. 点击"进入学习"按钮
3. 选择学习模式(原位修改/句子练习)
4. 完成语法练习

## API 文档

### 健康检查

```
GET /api/v1/health
```

### 语法检查

```
POST /api/v1/grammar/check
Content-Type: application/json

{
  "text": "Your text to check"
}
```

### 翻译

```
POST /api/v1/translate
Content-Type: application/json

{
  "text": "Text to translate",
  "targetLang": "zh",
  "sourceLang": "en"
}
```

### 历史记录

```
GET /api/v1/history/:userId?limit=20&offset=0
POST /api/v1/history/add
DELETE /api/v1/history/:userId/:recordId
```

### OCR 识别

```
POST /api/v1/ocr/extract
Content-Type: multipart/form-data

image: [file]
lang: eng+chi_sim
```

## 技术栈

- **前端**: React Native (Expo), TypeScript, TailwindCSS
- **后端**: Express.js, TypeScript, Node.js
- **数据库**: SQLite (开发), PostgreSQL (生产)
- **API**: LanguageTool, Google Translate, LibreTranslate
- **包管理**: pnpm workspaces

## 性能优化

项目已实现多项性能优化:

- ✅ 本地拼写检查器 (nspell) - 无需网络请求
- ✅ 智能缓存 - 减少重复 API 调用
- ✅ 请求去重 - 防止并发相同请求
- ✅ 响应压缩 - 减少网络传输量
- ✅ API 超时控制 - 快速降级处理

## 环境要求

- Node.js >= 18.0.0
- pnpm >= 8.0.0
- iOS 13+ / Android 8+ / 现代浏览器

## 常见问题

### Q: 浮窗在某些 Android 设备上无法显示?

A: Android 需要 `SYSTEM_ALERT_WINDOW` 权限。请在设置中授予该权限。

### Q: 翻译 API 调用失败?

A: 检查网络连接,或配置 DeepSeek API Key 以使用付费翻译服务。

### Q: OCR 识别准确率低?

A: 确保图片清晰,文字尽量水平,选择正确的识别语言。

## 开发指南

### 代码规范

```bash
# 静态校验
pnpm -w lint:all

# 只检查前端
pnpm -w lint:client

# 只检查后端
pnpm -w lint:server
```

### 构建生产版本

**iOS**:
```bash
cd client
eas build --platform ios
```

**Android**:
```bash
cd client
eas build --platform android
```

**Web**:
```bash
cd client
npx expo export --platform web
```

## 贡献指南

欢迎提交 Issue 和 Pull Request!

## 许可证

MIT License

## 联系方式

- 邮箱: support@grammarfloat.com
- GitHub: https://github.com/grammarfloat/grammarfloat

---

**GrammarFloat - 让语法学习变得简单有趣** 🚀
