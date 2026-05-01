@echo off
setlocal enabledelayedexpansion

chcp 65001 >nul 2>&1
if errorlevel 1 (
    echo 警告: 无法设置UTF-8代码页，可能导致中文显示异常
)

echo ================================
echo SQLite 数据库安装脚本
echo ================================
echo.

:: 检查必要工具
where pnpm >nul 2>&1
if errorlevel 1 (
    echo 错误: 未找到 pnpm，请先安装 pnpm
    echo 安装命令: npm install -g pnpm
    pause
    exit /b 1
)

where node >nul 2>&1
if errorlevel 1 (
    echo 错误: 未找到 node，请先安装 Node.js
    pause
    exit /b 1
)

cd /d "%~dp0"
echo 当前目录: %CD%
echo.

set INSTALL_SUCCESS=0

echo 正在重新安装 better-sqlite3...
call pnpm add better-sqlite3

if errorlevel 1 (
    echo.
    echo 自动安装失败，尝试清理后重新安装...
    echo.
    
    if exist node_modules\better-sqlite3 (
        rmdir /s /q node_modules\better-sqlite3
    )
    
    call pnpm add better-sqlite3
    
    if errorlevel 1 (
        echo.
        echo 错误: 安装失败，请检查网络连接或手动安装
        echo 手动安装命令: pnpm add better-sqlite3
        pause
        exit /b 1
    ) else (
        set INSTALL_SUCCESS=1
    )
) else (
    set INSTALL_SUCCESS=1
)

echo.

if !INSTALL_SUCCESS! EQU 1 (
    echo 安装完成！
    echo.
    echo 验证安装...
    
    node -e "try { const db = require('better-sqlite3'); console.log('better-sqlite3 加载成功'); process.exit(0); } catch(e) { console.log('加载失败:', e.message); process.exit(1); }"
    
    if errorlevel 1 (
        echo.
        echo 错误: 验证失败，better-sqlite3 未正确安装
        pause
        exit /b 1
    )
    
    echo.
    echo 所有步骤完成！
) else (
    echo.
    echo 错误: 安装未成功完成
    pause
    exit /b 1
)

pause
exit /b 0
