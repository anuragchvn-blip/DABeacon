# PowerShell script to add .js extensions to all relative imports in TypeScript files
$files = Get-ChildItem -Path "src" -Filter "*.ts" -Recurse

foreach ($file in $files) {
    $content = Get-Content $file.FullName -Raw
    
    # Replace imports like './module' with './module.js'
    # Matches: from './something' or from "./something"
    $content = $content -replace "from '(\./[^']+)'", "from '`$1.js'"
    $content = $content -replace 'from "(\./[^"]+)"', 'from "`$1.js"'
    
    # Replace imports like '../module' with '../module.js'
    $content = $content -replace "from '(\.\./[^']+)'", "from '`$1.js'"
    $content = $content -replace 'from "(\.\./[^"]+)"', 'from "`$1.js"'
    
    # Remove double .js.js if it was already there
    $content = $content -replace '\.js\.js', '.js'
    
    Set-Content $file.FullName $content -NoNewline
}

Write-Host "✅ Added .js extensions to all imports in src/"
