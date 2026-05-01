@echo off
echo ================================
echo GrammarFloat 本地开发启动工具
echo ================================

echo [1/2] 启动后端服务 (端口 9091)...
start "GrammarFloat Server" cmd /c "cd /d %~dp0server && npx tsx watch ./src/index.ts"

echo [2/2] 等待后端启动...
timeout /t 3 /nobreak > nul

echo.
echo ================================
echo 后端服务已启动！
echo.
echo 请打开微信开发者工具，导入目录：
echo   %~dp0miniprogram
echo.
echo 微信开发者工具中请勾选：
echo   「不校验合法域名、web-view（业务域名）、
echo     TLS 版本以及 HTTPS 证书」
echo.
echo 地址栏输入 http://localhost:9091/api/v1/health 可测试后端API
echo ================================
pause
