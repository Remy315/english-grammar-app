@echo off
chcp 65001 >nul
echo ========================================
echo   Grammar 云函数部署脚本
echo ========================================
echo.

cd /d "%~dp0"

echo [1/4] 检查 @cloudbase/cli ...
where tcb >nul 2>&1
if %errorlevel% neq 0 (
    echo    正在安装 @cloudbase/cli...
    npm install -g @cloudbase/cli
    if %errorlevel% neq 0 (
        echo    [错误] 安装失败，请检查网络或手动运行: npm install -g @cloudbase/cli
        pause
        exit /b 1
    )
)
echo    ✓ CLI 已就绪
echo.

echo [2/4] 检查登录状态...
tcb auth list >nul 2>&1
if %errorlevel% neq 0 (
    echo    需要先登录，正在打开浏览器...
    tcb login
    if %errorlevel% neq 0 (
        echo    [错误] 登录失败
        pause
        exit /b 1
    )
)
echo    ✓ 已登录
echo.

echo [3/4] 部署 grammar 云函数...
echo    目标环境: cloudbase-d2giy0q5u9bc19cc0
echo    上传目录: cloudfunctions/grammar/
echo.
tcb fn deploy grammar -e cloudbase-d2giy0q5u9bc19cc0
if %errorlevel% equ 0 (
    echo.
    echo ========================================
    echo   ✅ 部署成功！
    echo ========================================
    echo    现在可以去微信开发者工具测试了
) else (
    echo.
    echo ========================================
    echo   ❌ 部署失败
    echo ========================================
    echo    请检查上面的错误信息
)

echo.
pause
