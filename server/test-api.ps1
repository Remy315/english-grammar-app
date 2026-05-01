<#
.SYNOPSIS
  API 快速测试脚本 (PowerShell)
.DESCRIPTION
  测试后端 API 的语法检查和翻译功能
.NOTES
  确保后端服务器正在运行（端口 5000）
#>

$BaseUrl = "http://localhost:5000/api/v1"

Write-Host "`n🚀 开始 API 快速测试" -ForegroundColor Green
Write-Host "=" * 50 -ForegroundColor Gray

# 检查服务器是否运行
Write-Host "`n📡 检查服务器状态..." -ForegroundColor Yellow
try {
    $healthCheck = Invoke-WebRequest -Uri "http://localhost:5000" -TimeoutSec 3 -ErrorAction Stop
    Write-Host "✅ 服务器正在运行" -ForegroundColor Green
} catch {
    Write-Host "❌ 服务器未运行，请先启动服务器：" -ForegroundColor Red
    Write-Host "   cd d:\桌面\projects\server" -ForegroundColor Yellow
    Write-Host "   pnpm dev" -ForegroundColor Yellow
    exit 1
}

# 测试语法检查
Write-Host "`n📝 测试语法检查 API" -ForegroundColor Cyan
Write-Host "=" * 50 -ForegroundColor Gray

$grammarTests = @(
    @{ Name = "主谓一致错误"; Text = "He have a book. She are happy." },
    @{ Name = "冠词错误"; Text = "I have a apple and an cat." },
    @{ Name = "拼写错误"; Text = "I recieve your letter." }
)

foreach ($test in $grammarTests) {
    Write-Host "`n🧪 测试: $($test.Name)" -ForegroundColor Yellow
    Write-Host "   输入: `"$($test.Text)`"" -ForegroundColor Gray

    $body = @{ text = $test.Text } | ConvertTo-Json
    try {
        $response = Invoke-RestMethod -Uri "$BaseUrl/grammar/check" `
            -Method Post `
            -Body $body `
            -ContentType "application/json" `
            -ErrorAction Stop

        Write-Host "   发现错误: $($response.matchCount) 个" -ForegroundColor Cyan
        Write-Host "   纠正后: `"$($response.corrected)`"" -ForegroundColor Green
        Write-Host "   ✅ 测试通过" -ForegroundColor Green
    } catch {
        Write-Host "   ❌ 测试失败: $_" -ForegroundColor Red
    }
}

# 测试翻译
Write-Host "`n🌐 测试翻译 API" -ForegroundColor Cyan
Write-Host "=" * 50 -ForegroundColor Gray

$translateTests = @(
    @{ Name = "英译中"; Text = "Hello, how are you?"; Target = "zh" },
    @{ Name = "简单短语"; Text = "Thank you"; Target = "zh" }
)

foreach ($test in $translateTests) {
    Write-Host "`n🧪 测试: $($test.Name)" -ForegroundColor Yellow
    Write-Host "   输入: `"$($test.Text)`"" -ForegroundColor Gray
    Write-Host "   目标语言: $($test.Target)" -ForegroundColor Gray

    $body = @{ 
        text = $test.Text
        targetLang = $test.Target 
    } | ConvertTo-Json

    try {
        $response = Invoke-RestMethod -Uri "$BaseUrl/translate" `
            -Method Post `
            -Body $body `
            -ContentType "application/json" `
            -ErrorAction Stop

        Write-Host "   翻译结果: `"$($response.translated)`"" -ForegroundColor Green
        Write-Host "   使用提供商: $($response.provider)" -ForegroundColor Cyan
        Write-Host "   ✅ 测试通过" -ForegroundColor Green
    } catch {
        Write-Host "   ❌ 测试失败: $_" -ForegroundColor Red
    }
}

Write-Host "`n" + "=" * 50 -ForegroundColor Gray
Write-Host "✅ 测试完成！" -ForegroundColor Green
Write-Host "`n提示：" -ForegroundColor Yellow
Write-Host "  - 如果看到 '使用 API: true'，说明成功接入了 AI API" -ForegroundColor Gray
Write-Host "  - 如果看到 '使用 API: false'，说明使用了后备方案" -ForegroundColor Gray
Write-Host "  - 详细日志请查看服务器控制台`n" -ForegroundColor Gray
