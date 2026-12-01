$projectRoot = Split-Path $PSScriptRoot -Parent
$composeFile = Join-Path $projectRoot 'backend\services\docker\exam-dev.yml'
$envExample = Join-Path $projectRoot 'backend\services\docker\exam.env.example'
$envFile = Join-Path $projectRoot 'backend\services\docker\exam.env'

if (-not (Test-Path $envFile)) {
    Copy-Item $envExample $envFile
    Write-Host "Created $envFile"
}

docker compose --env-file $envFile -f $composeFile up -d
