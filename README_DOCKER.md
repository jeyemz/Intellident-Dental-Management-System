# Quick Start with Docker

## Prerequisites
- Docker Desktop installed and running
- Docker Compose (included with Docker Desktop)

## Start Everything

```bash
docker-compose up -d
```

This will:
- ✅ Start MySQL database
- ✅ Start Flask backend API
- ✅ Create database and tables automatically
- ✅ Create default admin user

## Access the Application

- **Backend API:** http://localhost:5000
- **Frontend:** Run `npm run dev` (still runs locally)
- **Database:** localhost:3306

## Default Login

- **Email:** `admin@intellident.com`
- **Password:** `admin123`

## Useful Commands

```bash
# View logs
docker-compose logs -f

# Stop services
docker-compose down

# Stop and remove data
docker-compose down -v

# Rebuild after code changes
docker-compose up -d --build backend
```

For detailed documentation, see [DOCKER_SETUP.md](./DOCKER_SETUP.md)
