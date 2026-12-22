param(
    [switch]$Docker,
    [switch]$Build,
    [switch]$SkipInfra,
    [switch]$SkipFrontend,
    [int]$TimeoutSeconds = 120
)

$ErrorActionPreference = 'Stop'
$projectRoot = Split-Path $PSScriptRoot -Parent

$gatewayProps = Join-Path $projectRoot 'backend\services\api-gateway\src\main\resources\application.properties'
$gatewayPropsExample = Join-Path $projectRoot 'backend\services\api-gateway\src\main\resources\application-example.properties'
if (-not (Test-Path $gatewayProps) -and (Test-Path $gatewayPropsExample)) {
    Copy-Item $gatewayPropsExample $gatewayProps
}

function Wait-HttpOk {
    param(
        [string]$Name,
        [string]$Url,
        [int]$TimeoutSec
    )

    Write-Host "Waiting for $Name at $Url ..." -ForegroundColor Cyan
    $deadline = (Get-Date).AddSeconds($TimeoutSec)
    while ((Get-Date) -lt $deadline) {
        try {
            $resp = Invoke-WebRequest -Uri $Url -UseBasicParsing -TimeoutSec 3
            if ($resp.StatusCode -ge 200 -and $resp.StatusCode -lt 300) {
                Write-Host "$Name is UP ($($resp.StatusCode))." -ForegroundColor Green
                return
            }
        } catch {
            Start-Sleep -Seconds 1
        }
    }
    Write-Warning "$Name did not respond with 2xx within $TimeoutSec seconds. Check its terminal window."
}

function Start-ServiceWindow {
    param(
        [string]$Title,
        [string]$WorkingDir,
        [string]$Command
    )

    $fullCmd = "`$Host.UI.RawUI.WindowTitle = '$Title'; Set-Location '$WorkingDir'; $Command"
    Start-Process powershell.exe -ArgumentList @('-NoExit', '-Command', $fullCmd) | Out-Null
}

if ($Docker) {
    $composeFile = Join-Path $projectRoot 'backend\services\docker\exam-dev.yml'
    $envExample = Join-Path $projectRoot 'backend\services\docker\exam.env.example'
    $envFile = Join-Path $projectRoot 'backend\services\docker\exam.env'
    if (-not (Test-Path $envFile)) {
        Copy-Item $envExample $envFile
    }
    $composeArgs = @('compose', '--env-file', $envFile, '-f', $composeFile, '--profile', 'phase3', 'up', '-d')
    if ($Build) {
        $composeArgs += '--build'
    }
    Write-Host 'Starting Phase 1-3 infra + backend services via Docker Compose...' -ForegroundColor Yellow
    & docker @composeArgs
    if ($Build) {
        Write-Host 'Cleaning dangling Docker images and old build cache...' -ForegroundColor DarkCyan
        docker image prune -f | Out-Null
        docker builder prune -f --keep-storage 2GB | Out-Null
    }
    if (-not $SkipFrontend) {
        Write-Host 'Starting frontend (:5173)...' -ForegroundColor Yellow
        Start-ServiceWindow `
            -Title 'frontend (:5173)' `
            -WorkingDir (Join-Path $projectRoot 'frontend') `
            -Command 'npm run dev'
    }
    Write-Host ''
    Write-Host 'Phase 1-3 Docker stack started. Run: docker compose --env-file backend\services\docker\exam.env -f backend\services\docker\exam-dev.yml --profile phase3 ps' -ForegroundColor Green
    exit 0
}

if (-not $SkipInfra) {
    Write-Host 'Step 1/6: Starting Docker infrastructure (Postgres, Redis, RabbitMQ)...' -ForegroundColor Yellow
    & (Join-Path $PSScriptRoot 'start-infra.ps1')
}

Write-Host 'Step 2/6: Starting discovery-server (:8761)...' -ForegroundColor Yellow
Start-ServiceWindow `
    -Title 'discovery-server (:8761)' `
    -WorkingDir (Join-Path $projectRoot 'backend\services\discovery-server') `
    -Command '.\mvnw.cmd spring-boot:run'
Wait-HttpOk -Name 'discovery-server' -Url 'http://localhost:8761/actuator/health' -TimeoutSec $TimeoutSeconds

Write-Host 'Step 3/6: Starting user-service (:5020)...' -ForegroundColor Yellow
Start-ServiceWindow `
    -Title 'user-service (:5020)' `
    -WorkingDir (Join-Path $projectRoot 'backend\services\user-service') `
    -Command '.\mvnw.cmd spring-boot:run'
Wait-HttpOk -Name 'user-service' -Url 'http://localhost:5020/api/auth/jwks' -TimeoutSec $TimeoutSeconds

Write-Host 'Step 4/6: Starting course-service (:5010)...' -ForegroundColor Yellow
Start-ServiceWindow `
    -Title 'course-service (:5010)' `
    -WorkingDir (Join-Path $projectRoot 'backend\services\course-service') `
    -Command '.\mvnw.cmd spring-boot:run'
Wait-HttpOk -Name 'course-service' -Url 'http://localhost:5010/actuator/health' -TimeoutSec $TimeoutSeconds

Write-Host 'Step 5/6: Starting api-gateway (:8090)...' -ForegroundColor Yellow
Start-ServiceWindow `
    -Title 'api-gateway (:8090)' `
    -WorkingDir (Join-Path $projectRoot 'backend\services\api-gateway') `
    -Command '.\mvnw.cmd spring-boot:run'
Wait-HttpOk -Name 'api-gateway' -Url 'http://localhost:8090/v3/api-docs' -TimeoutSec $TimeoutSeconds

if (-not $SkipFrontend) {
    Write-Host 'Step 6/6: Starting frontend (:5173)...' -ForegroundColor Yellow
    Start-ServiceWindow `
        -Title 'frontend (:5173)' `
        -WorkingDir (Join-Path $projectRoot 'frontend') `
        -Command 'npm run dev'
}

Write-Host ''
Write-Host 'Phase 1-3 stack started:' -ForegroundColor Green
Write-Host '  - Eureka:         http://localhost:8761'
Write-Host '  - API Gateway:    http://localhost:8090/v3/api-docs'
Write-Host '  - Swagger UI:     http://localhost:8090/swagger-ui.html'
Write-Host '  - User Service:   http://localhost:5020/api/auth/jwks'
Write-Host '  - Course Service: http://localhost:5010/actuator/health'
if (-not $SkipFrontend) {
    Write-Host '  - Frontend:       http://localhost:5173'
}
