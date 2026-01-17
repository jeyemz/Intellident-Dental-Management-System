# Docker Setup Verification Script
# Run this script to check if your Docker setup is working correctly

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Intellident Docker Setup Checker" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Check 1: Docker is running
Write-Host "[1/6] Checking if Docker is running..." -ForegroundColor Yellow
try {
    $dockerVersion = docker --version
    Write-Host "  ✓ Docker is installed: $dockerVersion" -ForegroundColor Green
} catch {
    Write-Host "  ✗ Docker is not installed or not in PATH" -ForegroundColor Red
    exit 1
}

# Check 2: Docker Compose is available
Write-Host "[2/6] Checking Docker Compose..." -ForegroundColor Yellow
try {
    $composeVersion = docker-compose --version
    Write-Host "  ✓ Docker Compose is available: $composeVersion" -ForegroundColor Green
} catch {
    Write-Host "  ✗ Docker Compose is not available" -ForegroundColor Red
    exit 1
}

# Check 3: Containers are running
Write-Host "[3/6] Checking if containers are running..." -ForegroundColor Yellow
$containers = docker-compose ps --format json 2>$null | ConvertFrom-Json
if ($containers) {
    foreach ($container in $containers) {
        $status = $container.State
        $name = $container.Name
        if ($status -eq "running") {
            Write-Host "  ✓ $name is running" -ForegroundColor Green
        } else {
            Write-Host "  ✗ $name is $status" -ForegroundColor Red
        }
    }
} else {
    Write-Host "  ⚠ No containers found. Run: docker-compose up -d" -ForegroundColor Yellow
}

# Check 4: Database container health
Write-Host "[4/6] Checking database container health..." -ForegroundColor Yellow
$dbHealth = docker inspect intellident_db --format='{{.State.Health.Status}}' 2>$null
if ($dbHealth -eq "healthy") {
    Write-Host "  ✓ Database is healthy" -ForegroundColor Green
} elseif ($dbHealth -eq "starting") {
    Write-Host "  ⚠ Database is still starting (this is normal on first run)" -ForegroundColor Yellow
} elseif ($dbHealth) {
    Write-Host "  ✗ Database health status: $dbHealth" -ForegroundColor Red
} else {
    Write-Host "  ⚠ Database container not found" -ForegroundColor Yellow
}

# Check 5: Backend API is responding
Write-Host "[5/6] Checking backend API..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "http://localhost:5001/api/health" -Method GET -TimeoutSec 5 -UseBasicParsing
    if ($response.StatusCode -eq 200) {
        Write-Host "  ✓ Backend API is responding on port 5001" -ForegroundColor Green
        $response.Content | ConvertFrom-Json | Format-List
    }
} catch {
    Write-Host "  ✗ Backend API is not responding: $_" -ForegroundColor Red
    Write-Host "    Make sure containers are running: docker-compose up -d" -ForegroundColor Yellow
}

# Check 6: Database connection
Write-Host "[6/6] Checking database connection..." -ForegroundColor Yellow
try {
    $dbLogs = docker logs intellident_db --tail 20 2>&1
    if ($dbLogs -match "ready for connections") {
        Write-Host "  ✓ Database is ready for connections" -ForegroundColor Green
    } else {
        Write-Host "  ⚠ Checking database logs..." -ForegroundColor Yellow
    }
} catch {
    Write-Host "  ⚠ Could not check database logs" -ForegroundColor Yellow
}

Write-Host ""
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Summary" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""
Write-Host "To start containers:" -ForegroundColor Yellow
Write-Host "  docker-compose up -d" -ForegroundColor White
Write-Host ""
Write-Host "To view logs:" -ForegroundColor Yellow
Write-Host "  docker-compose logs -f" -ForegroundColor White
Write-Host ""
Write-Host "To check container status:" -ForegroundColor Yellow
Write-Host "  docker-compose ps" -ForegroundColor White
Write-Host ""
