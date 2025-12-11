$ErrorActionPreference = "Stop"

# Load environment variables from .env
Get-Content .env | ForEach-Object {
    if ($_ -match '^\s*([^#][^=]+?)\s*=\s*(.+?)\s*$') {
        $name = $matches[1]
        $value = $matches[2]
        [Environment]::SetEnvironmentVariable($name, $value, "Process")
    }
}

Write-Host "Running migration 003_l1_block_tracking.sql..."

# Run migration using PowerShell and psql (if available) or pg library
npm run build

# Start server
Write-Host "`n✅ Build complete! Starting server...`n"
npm start
