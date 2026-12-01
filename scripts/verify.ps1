param(
    [string]$BackendService = ""
)

$ErrorActionPreference = "Stop"
$root = Split-Path $PSScriptRoot -Parent
Push-Location $root

try {
    Write-Host "=== 1. Validate Harness ===" -ForegroundColor Cyan
    node .agents/skills/harness-creator/scripts/validate-harness.mjs --target .
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

    Write-Host "`n=== 2. Frontend Lint ===" -ForegroundColor Cyan
    npm --prefix frontend run lint
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

    Write-Host "`n=== 3. Frontend Test ===" -ForegroundColor Cyan
    npm --prefix frontend test
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

    Write-Host "`n=== 4. Frontend Build ===" -ForegroundColor Cyan
    npm --prefix frontend run build
    if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

    if ($BackendService -ne "") {
        Write-Host "`n=== 5. Backend Service Test: $BackendService ===" -ForegroundColor Cyan
        $svcDir = Join-Path $root "backend\services\$BackendService"
        $nestedDir = Join-Path $svcDir $BackendService
        if (Test-Path (Join-Path $svcDir "mvnw.cmd")) {
            Push-Location $svcDir
            try { .\mvnw.cmd test; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE } } finally { Pop-Location }
        } elseif (Test-Path (Join-Path $nestedDir "mvnw.cmd")) {
            Push-Location $nestedDir
            try { .\mvnw.cmd test; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE } } finally { Pop-Location }
        } elseif (Test-Path (Join-Path $svcDir "pom.xml")) {
            mvn -f (Join-Path $svcDir "pom.xml") test
            if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
        } else {
            throw "Service not found or missing pom.xml: $BackendService"
        }
    }

    Write-Host "`n=== Verification Complete ===" -ForegroundColor Green
} finally {
    Pop-Location
}
