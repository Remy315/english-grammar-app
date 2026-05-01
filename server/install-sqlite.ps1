# SQLite 数据库安装脚本
# 在 PowerShell 中执行: .\install-sqlite.ps1

Write-Host "🚀 开始安装 SQLite 依赖..." -ForegroundColor Green

# 切换到 server 目录
Set-Location -Path $PSScriptRoot

# 删除现有的 better-sqlite3
Write-Host "📦 删除现有的 better-sqlite3..." -ForegroundColor Yellow
Remove-Item -Path "node_modules\better-sqlite3" -Recurse -Force -ErrorAction SilentlyContinue
pnpm remove better-sqlite3

# 清理 pnpm 缓存
Write-Host "🧹 清理 pnpm 缓存..." -ForegroundColor Yellow
pnpm store prune

# 重新安装 better-sqlite3
Write-Host "📥 重新安装 better-sqlite3..." -ForegroundColor Yellow
pnpm add better-sqlite3

# 检查安装结果
if (Test-Path "node_modules\better-sqlite3") {
    Write-Host "✅ better-sqlite3 安装成功！" -ForegroundColor Green
    
    # 尝试执行初始化脚本
    Write-Host "🔧 初始化数据库..." -ForegroundColor Yellow
    npx tsx src/db/init.ts
    
    Write-Host "🎉 安装完成！" -ForegroundColor Green
} else {
    Write-Host "❌ better-sqlite3 安装失败，请检查网络连接和构建工具" -ForegroundColor Red
    Write-Host "💡 提示: 可能需要安装 Visual Studio Build Tools" -ForegroundColor Yellow
}
