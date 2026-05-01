<#
.SYNOPSIS
  API Quick Test Script (PowerShell - English Version)
.DESCRIPTION
  Test backend API grammar check and translation functionality
.NOTES
  Make sure backend server is running (port 5000)
#>

$BaseUrl = "http://localhost:5000/api/v1"

Write-Host "`n🚀 Starting API Quick Test" -ForegroundColor Green
Write-Host "=" * 50 -ForegroundColor Gray

# Check if server is running
Write-Host "`n📡 Checking server status..." -ForegroundColor Yellow
try {
    $healthCheck = Invoke-WebRequest -Uri "http://localhost:5000" -TimeoutSec 3 -ErrorAction Stop
    Write-Host "✅ Server is running" -ForegroundColor Green
} catch {
    Write-Host "❌ Server is not running. Please start server first:" -ForegroundColor Red
    Write-Host "   cd d:\桌面\projects\server" -ForegroundColor Yellow
    Write-Host "   pnpm dev" -ForegroundColor Yellow
    exit 1
}

# Test grammar check
Write-Host "`n📝 Testing Grammar Check API" -ForegroundColor Cyan
Write-Host "=" * 50 -ForegroundColor Gray

$grammarTests = @(
    @{ Name = "Subject-verb agreement"; Text = "He have a book. She are happy." },
    @{ Name = "Article error"; Text = "I have a apple and an cat." },
    @{ Name = "Spelling error"; Text = "I recieve your letter." }
)

foreach ($test in $grammarTests) {
    Write-Host "`n🧪 Test: $($test.Name)" -ForegroundColor Yellow
    Write-Host "   Input: `"$($test.Text)`"" -ForegroundColor Gray

    $body = @{ text = $test.Text } | ConvertTo-Json
    try {
        $response = Invoke-RestMethod -Uri "$BaseUrl/grammar/check" `
            -Method Post `
            -Body $body `
            -ContentType "application/json" `
            -ErrorAction Stop

        Write-Host "   Errors found: $($response.matchCount)" -ForegroundColor Cyan
        Write-Host "   Corrected: `"$($response.corrected)`"" -ForegroundColor Green
        Write-Host "   Used API: $($response.usedAPI)" -ForegroundColor Cyan
        Write-Host "   ✅ Test passed" -ForegroundColor Green
    } catch {
        Write-Host "   ❌ Test failed: $_" -ForegroundColor Red
    }
}

# Test translation
Write-Host "`n🌐 Testing Translation API" -ForegroundColor Cyan
Write-Host "=" * 50 -ForegroundColor Gray

$translateTests = @(
    @{ Name = "English to Chinese"; Text = "Hello, how are you?"; Target = "zh" },
    @{ Name = "Simple phrase"; Text = "Thank you"; Target = "zh" }
)

foreach ($test in $translateTests) {
    Write-Host "`n🧪 Test: $($test.Name)" -ForegroundColor Yellow
    Write-Host "   Input: `"$($test.Text)`"" -ForegroundColor Gray
    Write-Host "   Target: $($test.Target)" -ForegroundColor Gray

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

        Write-Host "   Translation: `"$($response.translated)`"" -ForegroundColor Green
        Write-Host "   Provider: $($response.provider)" -ForegroundColor Cyan
        Write-Host "   Used API: $($response.usedAPI)" -ForegroundColor Cyan
        Write-Host "   ✅ Test passed" -ForegroundColor Green
    } catch {
        Write-Host "   ❌ Test failed: $_" -ForegroundColor Red
    }
}

Write-Host "`n" + "=" * 50 -ForegroundColor Gray
Write-Host "✅ Test completed!" -ForegroundColor Green
Write-Host "`nTips:" -ForegroundColor Yellow
Write-Host "  - If you see 'usedAPI: true', API integration is successful" -ForegroundColor Gray
Write-Host "  - If you see 'usedAPI: false', fallback method is used" -ForegroundColor Gray
Write-Host "  - Check server console for detailed logs`n" -ForegroundColor Gray
