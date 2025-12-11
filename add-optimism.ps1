# Add Optimism to DABeacon
$body = @{
    id                  = "optimism-mainnet"
    name                = "Optimism Mainnet"
    type                = "optimistic"
    da_type             = "L1Log"
    l1_contract_address = "0xFF00000000000000000000000000000000000010"
} | ConvertTo-Json

$headers = @{
    "Content-Type" = "application/json"
    "x-api-key"    = "Chvn@2003"
}

try {
    $response = Invoke-RestMethod -Uri "http://localhost:3000/l2s" -Method POST -Headers $headers -Body $body
    Write-Host "✅ Added Optimism!" -ForegroundColor Green
    Write-Host $response | ConvertTo-Json
}
catch {
    Write-Host "❌ Error: $_" -ForegroundColor Red
    Write-Host $_.Exception.Response.StatusCode
}

# Check L2s
Write-Host "`nCurrent L2s:"
Invoke-RestMethod -Uri "http://localhost:3000/l2s" | ConvertTo-Json -Depth 3
