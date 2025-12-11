# Apply New Features Migration
Write-Host "🚀 Applying DABeacon Premium Features Migration" -ForegroundColor Cyan
Write-Host ""

$envFile = ".env"
if (-not (Test-Path $envFile)) {
    Write-Host "❌ .env file not found!" -ForegroundColor Red
    exit 1
}

# Load DATABASE_URL from .env
Get-Content $envFile | ForEach-Object {
    if ($_ -match '^DATABASE_URL=(.+)$') {
        $env:DATABASE_URL = $matches[1]
    }
}

if (-not $env:DATABASE_URL) {
    Write-Host "❌ DATABASE_URL not found in .env!" -ForegroundColor Red
    exit 1
}

Write-Host "📊 Applying migration 004_economic_and_features.sql..." -ForegroundColor Yellow
Write-Host ""

# Check if psql is available
$psqlPath = Get-Command psql -ErrorAction SilentlyContinue

if (-not $psqlPath) {
    Write-Host "❌ PostgreSQL client (psql) not found!" -ForegroundColor Red
    Write-Host "Please install PostgreSQL or use another method to run the migration." -ForegroundColor Yellow
    Write-Host ""
    Write-Host "Migration file location: migrations/004_economic_and_features.sql" -ForegroundColor Gray
    exit 1
}

# Run migration
psql $env:DATABASE_URL -f migrations/004_economic_and_features.sql

if ($LASTEXITCODE -eq 0) {
    Write-Host ""
    Write-Host "✅ Migration applied successfully!" -ForegroundColor Green
    Write-Host ""
    Write-Host "New features available:" -ForegroundColor Cyan
    Write-Host "  • Economic Analytics - Cost tracking & efficiency metrics" -ForegroundColor Gray
    Write-Host "  • Leaderboard System - L2 performance rankings" -ForegroundColor Gray
    Write-Host "  • Incident Detection - Automated DA failure monitoring" -ForegroundColor Gray
    Write-Host "  • Predictive Analytics - Batch time & cost forecasting" -ForegroundColor Gray
    Write-Host "  • Developer APIs - RESTful endpoints for all features" -ForegroundColor Gray
    Write-Host ""
    Write-Host "📖 See PREMIUM_FEATURES.md for usage details" -ForegroundColor Yellow
    Write-Host "📖 See API_DOCS.md for API reference" -ForegroundColor Yellow
    Write-Host ""
    Write-Host "Next: npm run build && npm start" -ForegroundColor Green
} else {
    Write-Host ""
    Write-Host "❌ Migration failed!" -ForegroundColor Red
    Write-Host "Check error messages above." -ForegroundColor Yellow
    exit 1
}
