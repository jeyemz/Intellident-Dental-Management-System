# Intellident Backend API

Python Flask backend for the Intellident dental practice management system.

## Setup Instructions

### 1. Install Python Dependencies

```bash
cd backend
python -m pip install -r requirements.txt
# Or if pip is in your PATH: pip install -r requirements.txt
```

### 2. Database Setup

1. Open MySQL Workbench
2. Create a new database connection if needed
3. Run the SQL script from `../database/schema.sql` to create the database and tables
4. Alternatively, the Flask app will automatically create tables on first run

### 3. Configure Environment Variables

Create a `.env` file in the `backend` directory (copy from `.env.example`):

```env
DB_HOST=localhost
DB_NAME=intellident_db
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_PORT=3306
SECRET_KEY=your-secret-key-change-in-production
```

### 4. Run the Server

```bash
python app.py
```

The server will start on `http://localhost:5000`

## API Endpoints

### Authentication

- `POST /api/auth/login` - User login
  - Body: `{ "email": "user@example.com", "password": "password" }`
  - Returns: `{ "token": "...", "user": {...} }`

- `POST /api/auth/register` - User registration
  - Body: `{ "email": "...", "password": "...", "first_name": "...", "last_name": "..." }`

- `GET /api/auth/verify` - Verify JWT token (requires Authorization header)
  - Header: `Authorization: Bearer <token>`

### Health Check

- `GET /api/health` - Check API status

## Default Admin Credentials

After running the database schema or starting the app for the first time:
- Email: `admin@intellident.com`
- Password: `admin123`

**Important:** Change the default password in production!
