@echo off
setlocal enabledelayedexpansion

chcp 65001 >nul 2>&1

echo ================================
echo GrammarFloat 后端服务启动工具
echo ================================

cd /d "%~dp0"
echo 当前目录: %CD%

echo.
echo [1/2] 检查 node_modules...
if not exist "node_modules" (
    echo 正在安装依赖...
    call pnpm install
    if errorlevel 1 (
        echo 依赖安装失败，请手动运行: pnpm install
        pause
        exit /b 1
    )
)

echo.
echo [2/2] 启动后端服务 (端口 9091)...
echo 使用 npx tsx 直接运行，无需 bash
echo.

set PORT=9091
npx tsx watch ./src/index.ts

if errorlevel 1 (
    echo.
    echo 服务启动失败！
    echo 请确保已安装依赖: pnpm install
    echo 也可手动运行: npx tsx watch ./src/index.ts
    pause
    exit /b 1
)

pause
exit /b 0
