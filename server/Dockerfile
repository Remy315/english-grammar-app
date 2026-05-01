# ==============================
# GrammarFloat Server Dockerfile
# 用于部署到微信云托管 (CloudBase Run)
# ==============================

# ---- Build Stage ----
FROM node:20-alpine AS builder

WORKDIR /app

# 复制 package.json
COPY package.json ./

# 安装 pnpm
RUN npm install -g pnpm

# 安装所有依赖（包括 devDependencies）
RUN pnpm install

# 复制源代码
COPY . .

# 构建 TypeScript 代码
RUN node build.js

# ---- Run Stage ----
FROM node:20-alpine

WORKDIR /app

# tesseract.js v5+ 使用 WASM，无需系统 Tesseract OCR
# 仅安装必需的运行时依赖
RUN apk add --no-cache ca-certificates curl

# 复制构建产物和依赖
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/package.json ./
COPY --from=builder /app/node_modules ./node_modules

# 微信云托管端口（默认 8080）
ENV PORT=8080
# 生产环境
ENV NODE_ENV=production

EXPOSE 8080

# ⚠️ 环境变量通过微信云托管控制台设置
# 不要在镜像中硬编码 API Key

# 启动服务
CMD ["node", "dist/index.js"]
