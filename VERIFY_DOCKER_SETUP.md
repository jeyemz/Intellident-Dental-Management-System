# How to Verify Docker Setup is Working

## Quick Verification Steps

### 1. Check Container Status

```powershell
docker-compose ps
```

**Expected Output:**
- `intellident_db` - Status: `Up` and `(healthy)`
- `intellident_backend` - Status: `Up`

### 2. Check Backend API

```powershell
Invoke-WebRequest -Uri "http://localhost:5001/api/health" -UseBasicParsing
```

**Expected:** Status code `200` with message `{"status": "healthy", "message": "API is running"}`

Or test in browser: http://localhost:5001/api/health

### 3. Check Backend Logs

```powershell
docker logs intellident_backend --tail 20
```

**Look for:**
- ✅ "Database initialized successfully!"
- ✅ "Default admin user created: admin@intellident.com / admin123"
- ✅ "Starting Flask server on http://localhost:5000"
- ✅ No error messages

### 4. Check Database Logs

```powershell
docker logs intellident_db --tail 10
```

**Look for:**
- ✅ "ready for connections"
- ✅ No critical errors

### 5. Test Database Connection (Optional)

Connect with MySQL Workbench:
- Host: `localhost`
- Port: `3307`
- Username: `intellident_user`
- Password: `intellident_pass`

## Automated Check Script

Run the PowerShell script:

```powershell
.\check_docker_setup.ps1
```

This will check all components automatically.

## Common Issues & Solutions

### Issue: Containers not running

**Solution:**
```powershell
docker-compose up -d
```

### Issue: Backend can't connect to database

**Check:**
1. Is database container healthy? `docker-compose ps`
2. Wait 30-60 seconds after starting for database to initialize
3. Check backend logs: `docker logs intellident_backend`

### Issue: Port already in use

**Check what's using the port:**
```powershell
netstat -ano | findstr :5001
netstat -ano | findstr :3307
```

**Solution:** Stop the conflicting service or change ports in `docker-compose.yml`

### Issue: API returns 500 error

**Check logs:**
```powershell
docker logs intellident_backend
```

Common causes:
- Database not ready yet (wait a bit)
- Database connection credentials wrong
- Database not initialized

## Success Indicators

✅ **Everything is working if:**
1. Both containers show `Up` status
2. Database shows `(healthy)` status
3. API health endpoint returns 200
4. Backend logs show "Database initialized successfully!"
5. You can connect to database with MySQL Workbench

## Next Steps

Once verified:
1. Start frontend: `npm run dev`
2. Open browser: http://localhost:5173 (or your Vite port)
3. Login with: `admin@intellident.com` / `admin123`
