# Start DABeacon Backend - Real L1 Data Only
Write-Host "🚀 Starting DABeacon Backend (Real Ethereum L1 Monitoring)" -ForegroundColor Cyan
Write-Host ""

# Check if TypeScript is compiled
if (-not (Test-Path "dist/src/index.js")) {
    Write-Host "📦 Building TypeScript code..." -ForegroundColor Yellow
    npm run build
    if ($LASTEXITCODE -ne 0) {
        Write-Host "❌ Build failed!" -ForegroundColor Red
        exit 1
    }
    Write-Host "✅ Build complete" -ForegroundColor Green
    Write-Host ""
}

Write-Host "✅ Starting Real-Time L1 Monitor..." -ForegroundColor Green
Write-Host ""
Write-Host "This backend will:" -ForegroundColor White
Write-Host "  • Scan Ethereum L1 for batch submissions from all 12 L2 networks" -ForegroundColor Gray
Write-Host "  • Monitor last 1000 L1 blocks (~3-4 hours of recent data)" -ForegroundColor Gray
Write-Host "  • Verify data availability for each submission" -ForegroundColor Gray
Write-Host "  • Store real data in PostgreSQL database" -ForegroundColor Gray
Write-Host "  • Serve API on http://localhost:3000" -ForegroundColor Gray
Write-Host "  • Broadcast live updates via WebSocket" -ForegroundColor Gray
Write-Host ""
Write-Host "📊 L2 Networks Being Monitored:" -ForegroundColor Cyan
Write-Host "  Optimism, Arbitrum, Base, zkSync Era, Polygon zkEVM," -ForegroundColor Gray
Write-Host "  Linea, Scroll, Starknet, Blast, Mode, Zora, Mantle" -ForegroundColor Gray
Write-Host ""
Write-Host "⏱️  Initial scan takes 2-5 minutes" -ForegroundColor Yellow
Write-Host "🔄 Then updates every 30 seconds with new L1 blocks" -ForegroundColor Yellow
Write-Host ""
Write-Host "Press Ctrl+C to stop" -ForegroundColor Red
Write-Host ""
Write-Host "─────────────────────────────────────────────────────" -ForegroundColor DarkGray
Write-Host ""

npm start
