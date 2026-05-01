# GrammarFloat 微信小程序部署说明

## 项目结构

```
miniprogram/          ← 微信小程序前端（原生开发）
server/               ← Express.js 后端（部署到微信云托管）
client/               ← Expo App（iOS/Android/Web，独立维护）
```

## 部署步骤

### 1. 微信小程序配置

1. 打开微信开发者工具，导入 `miniprogram/` 目录
2. 修改 `project.config.json` 中的 `appid` 为你的微信小程序 AppID
3. 修改 `app.js` 中的 `apiBaseUrl` 为实际的云托管域名

### 2. 部署后端到微信云托管

1. 进入 [微信云托管控制台](https://console.cloud.tencent.com/tcb/env/index)
2. 创建一个新环境
3. 创建服务，上传 `server/` 目录中的 Dockerfile
4. 配置环境变量（参考 `.env` 文件）
5. 获取云托管分配的域名，填入 `miniprogram/app.js` 中

### 3. 微信公众平台配置

1. 登录 [微信公众平台](https://mp.weixin.qq.com/)
2. 进入「开发 → 开发设置 → 服务器域名」
3. 添加云托管的域名到 request 合法域名
4. 如果需要上传图片（OCR功能），还需添加 uploadFile 合法域名

### 4. 本地开发

```bash
# 启动后端（必须先启动）
cd server && pnpm dev

# 在微信开发者工具中打开 miniprogram/ 目录
# 勾选「不校验合法域名」，可访问 localhost:9091
```

## API 接口列表

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | /api/v1/grammar/check | 语法检查 |
| POST | /api/v1/grammar/verify | 答案验证 |
| POST | /api/v1/translate | 翻译 |
| POST | /api/v1/translate/detect | 语言检测 |
| POST | /api/v1/history/add | 添加历史记录 |
| GET | /api/v1/history/:userId | 获取历史记录 |
| DELETE | /api/v1/history/:userId/:recordId | 删除单条记录 |
| DELETE | /api/v1/history/:userId | 清空历史记录 |
| POST | /api/v1/ocr/extract | OCR文字识别 |
| GET | /api/v1/ocr/supported-languages | 获取OCR支持语言 |
| GET | /api/v1/health | 健康检查 |

## 微信小程序审核注意事项

1. **必须配置隐私政策** - 已在 `pages/privacy-policy/` 中提供
2. **必须配置用户协议** - 已在 `pages/user-agreement/` 中提供
3. **服务类目** - 建议选择「教育 > 教育信息服务」
4. **内容安全** - 已通过 Zod Schema 做输入验证和 XSS 防护
5. **最少权限原则** - 未申请任何不必要的权限
6. **HTTPS** - 微信云托管自动提供 HTTPS
