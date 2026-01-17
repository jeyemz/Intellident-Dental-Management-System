# Docker System Health Check Script for Intellident
# Run this script to verify all Docker components are properly connected

Write-Host "=== Intellident Docker System Health Check ===" -ForegroundColor Cyan
Write-Host ""

# 1. Check Docker containers status
Write-Host "1. Checking Docker containers..." -ForegroundColor Yellow
$containers = docker ps --filter "name=intellident" --format "{{.Names}}|{{.Status}}"
if ($containers) {
    Write-Host "   Container Status:" -ForegroundColor Green
    $containers | ForEach-Object {
        $parts = $_ -split '\|'
        Write-Host "   - $($parts[0]): $($parts[1])" -ForegroundColor White
    }
} else {
    Write-Host "   ✗ No Intellident containers found!" -ForegroundColor Red
    Write-Host "   Run: docker-compose up -d" -ForegroundColor Yellow
    exit 1
}

# 2. Check backend environment variables
Write-Host "`n2. Checking backend environment variables..." -ForegroundColor Yellow
$envVars = docker exec intellident_backend env 2>$null | Select-String -Pattern "DB_|SECRET"
if ($envVars) {
    Write-Host "   Environment variables:" -ForegroundColor Green
    $envVars | ForEach-Object {
        Write-Host "   - $_" -ForegroundColor White
    }
} else {
    Write-Host "   ✗ Could not read environment variables" -ForegroundColor Red
    Write-Host "   Backend container may not be running" -ForegroundColor Yellow
}

# 3. Test database connection from backend
Write-Host "`n3. Testing database connection from backend..." -ForegroundColor Yellow
$dbTest = docker exec intellident_backend python -c "from app import get_db_connection; conn = get_db_connection(); print('SUCCESS' if conn else 'FAILED'); conn.close() if conn else None" 2>&1
if ($dbTest -match "SUCCESS") {
    Write-Host "   ✓ Database connection successful!" -ForegroundColor Green
} else {
    Write-Host "   ✗ Database connection failed!" -ForegroundColor Red
    Write-Host "   Error: $dbTest" -ForegroundColor Red
}

# 4. Check database tables
Write-Host "`n4. Checking database tables..." -ForegroundColor Yellow
$tablesOutput = docker exec intellident_db mysql -u intellident_user -pintellident_pass intellident_db -e "SHOW TABLES;" 2>$null
$tablePattern = 'appointments|users|patients|medical_records|invoices'
$tables = $tablesOutput | Select-String -Pattern $tablePattern
if ($tables) {
    Write-Host "   Database tables found:" -ForegroundColor Green
    $tables | ForEach-Object {
        Write-Host "   - $_" -ForegroundColor White
    }
} else {
    Write-Host "   ✗ Could not retrieve database tables" -ForegroundColor Red
}

# 5. Check port mappings
Write-Host "`n5. Checking port mappings..." -ForegroundColor Yellow
$portsOutput = docker ps --filter "name=intellident" --format '{{.Names}}|{{.Ports}}'
$portsOutput | ForEach-Object {
    $parts = $_ -split '\|'
    if ($parts[0] -eq "intellident_backend") {
        if ($parts[1] -match "5001") {
            Write-Host "   ✓ Backend: Port 5001 -> 5000 (container)" -ForegroundColor Green
        } else {
            Write-Host "   ✗ Backend port mapping issue" -ForegroundColor Red
        }
    }
    if ($parts[0] -eq "intellident_db") {
        if ($parts[1] -match "3307") {
            Write-Host "   ✓ Database: Port 3307 -> 3306 (container)" -ForegroundColor Green
        } else {
            Write-Host "   ✗ Database port mapping issue" -ForegroundColor Red
        }
    }
}

# 6. Test backend API endpoint
Write-Host "`n6. Testing backend API endpoint..." -ForegroundColor Yellow
try {
    $response = Invoke-WebRequest -Uri "http://localhost:5001/api/auth/login" -Method POST -ContentType "application/json" -Body '{"email":"test","password":"test"}' -TimeoutSec 5 -ErrorAction SilentlyContinue
    if ($response.StatusCode -in @(400, 401)) {
        Write-Host "   ✓ Backend API is responding (Status: $($response.StatusCode))" -ForegroundColor Green
    } else {
        Write-Host "   ⚠ Backend API responded with unexpected status: $($response.StatusCode)" -ForegroundColor Yellow
    }
} catch {
    try {
        $statusCode = $_.Exception.Response.StatusCode.value__
        if ($statusCode -in @(400, 401)) {
            Write-Host "   ✓ Backend API is responding (Status: $statusCode)" -ForegroundColor Green
        } else {
            Write-Host "   ✗ Backend API is not responding" -ForegroundColor Red
            Write-Host "   Error: $($_.Exception.Message)" -ForegroundColor Red
        }
    } catch {
        Write-Host "   ✗ Backend API is not responding" -ForegroundColor Red
        Write-Host "   Error: $($_.Exception.Message)" -ForegroundColor Red
    }
}

# 7. Check Docker network
Write-Host "`n7. Checking Docker network..." -ForegroundColor Yellow
$networkJson = docker network inspect intellident-main_default 2>$null
if ($networkJson) {
    $network = $networkJson | ConvertFrom-Json
    $containers = $network.Containers | Get-Member -MemberType NoteProperty | Select-Object -ExpandProperty Name
    Write-Host "   Network: intellident-main_default" -ForegroundColor Green
    Write-Host "   Connected containers:" -ForegroundColor Green
    $containers | ForEach-Object {
        Write-Host "   - $_" -ForegroundColor White
    }
} else {
    Write-Host "   ✗ Could not inspect Docker network" -ForegroundColor Red
}

Write-Host "`n=== Health Check Complete ===" -ForegroundColor Cyan
Write-Host ""
Write-Host "If all checks passed, your system is properly connected!" -ForegroundColor Green
Write-Host ""
Write-Host "Access points:" -ForegroundColor Cyan
Write-Host "  - Frontend: http://localhost:5173 (run 'npm run dev' in project root)" -ForegroundColor White
Write-Host "  - Backend API: http://localhost:5001" -ForegroundColor White
Write-Host "  - Database: localhost:3307 (for external tools)" -ForegroundColor White
Write-Host ""
