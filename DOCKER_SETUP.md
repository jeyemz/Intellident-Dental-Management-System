# Docker Setup Guide for Intellident

This guide will help you run the entire Intellident system using Docker and Docker Compose.

## Prerequisites

- Docker Desktop installed and running
- Docker Compose (usually included with Docker Desktop)

## Quick Start

### 1. Start All Services

From the project root directory, run:

```bash
docker-compose up -d
```

This will:
- Start MySQL database container
- Start Flask backend container
- Create the database and tables automatically
- Set up the default admin user

### 2. Check Service Status

```bash
docker-compose ps
```

### 3. View Logs

View all logs:
```bash
docker-compose logs -f
```

View backend logs only:
```bash
docker-compose logs -f backend
```

View database logs only:
```bash
docker-compose logs -f db
```

### 4. Stop Services

```bash
docker-compose down
```

To also remove volumes (this will delete the database):
```bash
docker-compose down -v
```

## Services

### Database (MySQL)
- **Container:** `intellident_db`
- **Port:** `3307` (mapped to host, to avoid conflict with XAMPP on 3306)
- **Database:** `intellident_db`
- **Root Password:** `rootpassword`
- **User:** `intellident_user`
- **Password:** `intellident_pass`

### Backend (Flask API)
- **Container:** `intellident_backend`
- **Port:** `5001` (mapped to host, to avoid conflict if Flask is running on 5000)
- **URL:** `http://localhost:5001`
- **Auto-connects to database container**

**Note:** If ports 3306 and 5000 are free, you can change these in `docker-compose.yml` back to `3306:3306` and `5000:5000`.

## Default Admin Credentials

After the first startup:
- **Email:** `admin@intellident.com`
- **Password:** `admin123`

## Environment Variables

The Docker Compose file sets these environment variables automatically:

**Database:**
- `DB_HOST=db` (service name in Docker network)
- `DB_NAME=intellident_db`
- `DB_USER=intellident_user`
- `DB_PASSWORD=intellident_pass`
- `DB_PORT=3306`

**Backend:**
- `SECRET_KEY` (override with `SECRET_KEY` in a root `.env` file)
- `SMTP_*` and `FRONTEND_URL` — set in a **`.env` file in the project root** (copy from `.env.example`). Docker Compose reads this file for variable substitution. Use a Gmail **app password** (not your normal login) for `SMTP_PASSWORD`.

To customize database container passwords or other defaults, edit `docker-compose.yml`.

## Development Workflow

### Rebuild After Code Changes

If you modify Python code, rebuild the backend:

```bash
docker-compose up -d --build backend
```

### Access Database Directly

Connect to MySQL from your host machine:
```bash
mysql -h localhost -P 3306 -u intellident_user -pintellident_pass intellident_db
```

Or use MySQL Workbench:
- Host: `localhost`
- Port: `3306`
- Username: `intellident_user`
- Password: `intellident_pass`
- Database: `intellident_db`

### Execute Commands in Containers

Backend container:
```bash
docker-compose exec backend bash
```

Database container:
```bash
docker-compose exec db bash
```

## Troubleshooting

### Port Already in Use

If port 3306 or 5000 is already in use:

1. Stop the conflicting service, or
2. Edit `docker-compose.yml` and change the port mappings:
   ```yaml
   ports:
     - "3307:3306"  # Change host port
   ```

### Database Connection Issues

1. Check if database is healthy:
   ```bash
   docker-compose ps
   ```

2. Check database logs:
   ```bash
   docker-compose logs db
   ```

3. Wait for database to be ready (healthcheck may take 30-60 seconds)

### Backend Can't Connect to Database

1. Ensure backend depends on database:
   ```bash
   docker-compose up -d db
   # Wait a few seconds
   docker-compose up -d backend
   ```

2. Check backend logs:
   ```bash
   docker-compose logs backend
   ```

### Reset Everything

To start fresh (WARNING: deletes all data):
```bash
docker-compose down -v
docker-compose up -d
```

## Production Considerations

For production deployment:

1. **Change default passwords** in `docker-compose.yml`
2. **Use environment files** instead of hardcoded values
3. **Set a strong SECRET_KEY**
4. **Use Docker secrets** for sensitive data
5. **Configure proper networking** and firewall rules
6. **Set up SSL/TLS** for the API
7. **Use a production WSGI server** (e.g., Gunicorn) instead of Flask's development server

## Frontend Development

The frontend (React/Vite) should still be run locally for development:

```bash
npm install
npm run dev
```

The frontend calls the API at `http://localhost:5001` (host port mapped from the backend container).

For production, you can also containerize the frontend - let me know if you need that setup!
