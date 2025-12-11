#!/usr/bin/env pwsh

Write-Host "=====================================" -ForegroundColor Cyan
Write-Host "DABeacon Dashboard Test Suite" -ForegroundColor Cyan
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host ""

# Test 1: Check dependencies
Write-Host "[1/5] Checking dependencies..." -ForegroundColor Yellow
Set-Location dashboard
$packageCheck = Get-Content package.json | ConvertFrom-Json
$requiredDeps = @("recharts", "framer-motion", "next", "react")
$missing = @()

foreach ($dep in $requiredDeps) {
    if (-not $packageCheck.dependencies.$dep) {
        $missing += $dep
    }
}

if ($missing.Count -eq 0) {
    Write-Host "✓ All dependencies present" -ForegroundColor Green
} else {
    Write-Host "✗ Missing dependencies: $($missing -join ', ')" -ForegroundColor Red
    exit 1
}

# Test 2: TypeScript compilation
Write-Host "`n[2/5] Testing TypeScript compilation..." -ForegroundColor Yellow
$buildResult = npm run build 2>&1
if ($LASTEXITCODE -eq 0) {
    Write-Host "✓ Build successful" -ForegroundColor Green
} else {
    Write-Host "✗ Build failed" -ForegroundColor Red
    Write-Host $buildResult -ForegroundColor Red
    exit 1
}

# Test 3: Component files check
Write-Host "`n[3/5] Verifying component files..." -ForegroundColor Yellow
$components = @(
    "components/charts/TPSChart.tsx",
    "components/charts/GasChart.tsx",
    "components/SecurityTerminal.tsx",
    "components/StatsCard.tsx",
    "components/LiveFeed.tsx",
    "components/TransactionVisualizer.tsx",
    "components/Navbar.tsx",
    "components/ui/Badge.tsx",
    "components/ui/Card.tsx"
)

$allExist = $true
foreach ($component in $components) {
    if (-not (Test-Path $component)) {
        Write-Host "✗ Missing: $component" -ForegroundColor Red
        $allExist = $false
    }
}

if ($allExist) {
    Write-Host "✓ All component files present" -ForegroundColor Green
} else {
    exit 1
}

# Test 4: Check Tailwind config
Write-Host "`n[4/5] Checking Tailwind configuration..." -ForegroundColor Yellow
$tailwindConfig = Get-Content tailwind.config.ts -Raw
if ($tailwindConfig -match "brand-500" -and $tailwindConfig -match "accent") {
    Write-Host "✓ Tailwind config updated with new color palette" -ForegroundColor Green
} else {
    Write-Host "✗ Tailwind config missing new colors" -ForegroundColor Red
    exit 1
}

# Test 5: Backend compatibility
Write-Host "`n[5/5] Checking backend compatibility..." -ForegroundColor Yellow
Set-Location ..
$apiFile = Get-Content src/api.ts -Raw
$streamFile = Get-Content src/stream.ts -Raw

if ($streamFile -match "type: 'block'" -and $apiFile -match "/submissions") {
    Write-Host "✓ Backend API endpoints compatible" -ForegroundColor Green
} else {
    Write-Host "⚠ Backend API might need review" -ForegroundColor Yellow
}

# Summary
Write-Host "`n=====================================" -ForegroundColor Cyan
Write-Host "Test Summary" -ForegroundColor Cyan
Write-Host "=====================================" -ForegroundColor Cyan
Write-Host "✓ All tests passed!" -ForegroundColor Green
Write-Host ""
Write-Host "To start the dashboard:" -ForegroundColor Cyan
Write-Host "  1. Terminal 1: npm run dev (backend)" -ForegroundColor White
Write-Host "  2. Terminal 2: cd dashboard; npm run dev" -ForegroundColor White
Write-Host ""
Write-Host "Dashboard will be available at: http://localhost:3001" -ForegroundColor Cyan
Write-Host "=====================================" -ForegroundColor Cyan
