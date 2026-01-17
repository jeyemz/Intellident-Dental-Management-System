# Connecting MySQL Workbench to Docker MySQL

## Docker MySQL Connection Details

Since Docker MySQL is running on a different port to avoid conflicts:

- **Host:** `localhost` or `127.0.0.1`
- **Port:** `3307` (not 3306)
- **Username:** `intellident_user`
- **Password:** `intellident_pass`
- **Default Schema:** `intellident_db`

## Steps to Connect

1. Open MySQL Workbench
2. Click the "+" icon to create a new connection
3. Enter the connection details:
   - **Connection Name:** `Intellident Docker`
   - **Hostname:** `localhost`
   - **Port:** `3307`
   - **Username:** `intellident_user`
   - **Password:** `intellident_pass` (click "Store in Keychain" if you want)
4. Click "Test Connection" to verify
5. Click "OK" to save

## Alternative: Connect as Root

If you need root access:

- **Username:** `root`
- **Password:** `rootpassword`
- **Port:** `3307`

## When to Close XAMPP

✅ **Close XAMPP MySQL if:**
- You're only using Docker for this project
- You want to free up system resources
- You don't have other projects using XAMPP MySQL

❌ **Keep XAMPP MySQL running if:**
- You have other projects using it
- You prefer to keep it as a backup
- You're not sure yet

## Both Can Run Simultaneously

Since Docker uses port 3307 and XAMPP uses 3306, both can run at the same time without conflicts!
