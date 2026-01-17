# Docker System Verification Guide

This document verifies that all components of the Intellident system are properly connected via Docker.

## System Architecture

```
┌─────────────────┐
│   Frontend      │  (React/Vite - runs locally)
│   localhost:5173 │
└────────┬────────┘
         │ HTTP requests
         │ to localhost:5001
         ▼
┌─────────────────┐
│   Backend       │  (Flask - Docker container)
│   Port: 5001    │
│   Container:    │
│   intellident_  │
│   backend       │
└────────┬────────┘
         │ MySQL connection
         │ to 'db' hostname
         ▼
┌─────────────────┐
│   Database      │  (MySQL 8.0 - Docker container)
│   Port: 3307    │
│   Container:    │
│   intellident_db│
└─────────────────┘
```

## Verification Checklist

### 1. Docker Containers Status

Run the following command to check container status:

```powershell
docker ps -a
```

**Expected Output:**
- `intellident_db` - Status: Up (healthy)
- `intellident_backend` - Status: Up

### 2. Environment Variables

The backend container should have these environment variables set:

```powershell
docker exec intellident_backend env | Select-String -Pattern "DB_|SECRET"
```

**Expected Variables:**
- `DB_HOST=db` (uses Docker service name, not localhost)
- `DB_NAME=intellident_db`
- `DB_USER=intellident_user`
- `DB_PASSWORD=intellident_pass`
- `DB_PORT=3306` (internal Docker port)
- `SECRET_KEY=intellident-secret-key-change-in-production`

### 3. Database Connection Test

Test database connection from backend container:

```powershell
docker exec intellident_backend python -c "from app import get_db_connection; conn = get_db_connection(); print('Connection successful!' if conn else 'Connection failed!'); conn.close() if conn else None"
```

**Expected Output:** `Connection successful!`

### 4. Database Tables Verification

Check if all required tables exist:

```powershell
docker exec intellident_db mysql -u intellident_user -pintellident_pass intellident_db -e "SHOW TABLES;"
```

**Expected Tables:**
- users
- appointments
- patients
- medical_records
- invoices

### 5. Backend API Health Check

Test if the backend API is responding:

```powershell
# Test with PowerShell
Invoke-WebRequest -Uri "http://localhost:5001/api/auth/login" -Method POST -ContentType "application/json" -Body '{"email":"test","password":"test"}' | Select-Object StatusCode
```

**Expected:** Status code 400 or 401 (not 500 or connection error)

### 6. Docker Network Verification

Verify containers are on the same network:

```powershell
docker network inspect intellident-main_default
```

**Expected:** Both `intellident_db` and `intellident_backend` should be listed in the containers section.

### 7. Port Mapping Verification

Verify ports are correctly mapped:

```powershell
docker ps --format "table {{.Names}}\t{{.Ports}}"
```

**Expected:**
- `intellident_backend`: `0.0.0.0:5001->5000/tcp`
- `intellident_db`: `0.0.0.0:3307->3306/tcp`

## Frontend Configuration

The frontend (React/Vite) runs locally and connects to the backend at:

- **Backend URL:** `http://localhost:5001`

All API calls in the frontend use `http://localhost:5001/api/*` endpoints.

## Common Issues and Solutions

### Issue 1: Backend can't connect to database

**Symptoms:** Backend logs show "Error connecting to MySQL"

**Solution:**
1. Verify `DB_HOST=db` (not `localhost`) in backend container
2. Check that both containers are on the same Docker network
3. Ensure database container is healthy: `docker ps` should show "(healthy)"

### Issue 2: Frontend can't connect to backend

**Symptoms:** "Unable to connect to server" errors in browser

**Solution:**
1. Verify backend container is running: `docker ps`
2. Check backend logs: `docker logs intellident_backend`
3. Verify port mapping: Backend should be accessible at `http://localhost:5001`
4. Check if port 5001 is already in use: `netstat -ano | findstr :5001`

### Issue 3: Database connection timeout

**Symptoms:** Backend starts but can't query database

**Solution:**
1. Wait for database to be fully initialized (check health status)
2. Verify database credentials match in both `docker-compose.yml` and backend environment
3. Check database logs: `docker logs intellident_db`

### Issue 4: Environment variables not set

**Symptoms:** Backend uses default values (localhost, root user, etc.)

**Solution:**
1. Restart containers: `docker-compose down && docker-compose up -d`
2. Verify environment variables: `docker exec intellident_backend env | Select-String "DB_"`

## Quick Health Check Script

Run this PowerShell script to verify everything:

```powershell
Write-Host "=== Docker System Health Check ===" -ForegroundColor Cyan

# Check containers
Write-Host "`n1. Checking containers..." -ForegroundColor Yellow
docker ps --filter "name=intellident" --format "table {{.Names}}\t{{.Status}}"

# Check environment variables
Write-Host "`n2. Checking backend environment..." -ForegroundColor Yellow
docker exec intellident_backend env | Select-String -Pattern "DB_|SECRET"

# Test database connection
Write-Host "`n3. Testing database connection..." -ForegroundColor Yellow
docker exec intellident_backend python -c "from app import get_db_connection; conn = get_db_connection(); print('✓ Connection successful!' if conn else '✗ Connection failed!'); conn.close() if conn else None"

# Check database tables
Write-Host "`n4. Checking database tables..." -ForegroundColor Yellow
docker exec intellident_db mysql -u intellident_user -pintellident_pass intellident_db -e "SHOW TABLES;" 2>$null

Write-Host "`n=== Health Check Complete ===" -ForegroundColor Cyan
```

## Starting the System

1. **Start Docker containers:**
   ```powershell
   docker-compose up -d
   ```

2. **Start frontend (in a separate terminal):**
   ```powershell
   npm install
   npm run dev
   ```

3. **Access the application:**
   - Frontend: `http://localhost:5173` (or the port shown by Vite)
   - Backend API: `http://localhost:5001`
   - Database: `localhost:3307` (for external tools like MySQL Workbench)

## Stopping the System

```powershell
# Stop containers (keeps data)
docker-compose stop

# Stop and remove containers (keeps volumes/data)
docker-compose down

# Stop and remove everything including data
docker-compose down -v
```

## Notes

- The database uses port **3307** externally to avoid conflicts with XAMPP MySQL on port 3306
- The backend uses port **5001** externally to avoid conflicts with other services on port 5000
- Inside Docker, containers communicate using service names (`db`, `backend`) on their default ports
- The frontend runs locally (not in Docker) for development convenience
- Database data persists in Docker volume `mysql_data` even if containers are removed
