# Intellident Login System Setup Guide

This guide will help you set up the login system with Python backend and MySQL database.

## Prerequisites

- Node.js and npm installed
- Python 3.8+ installed
- MySQL Server installed (XAMPP includes MySQL)
- MySQL Workbench installed

## Step 1: Frontend Setup

The frontend is already configured. Install dependencies if needed:

```bash
npm install
```

## Step 2: Database Setup

### Option A: Using MySQL Workbench (Recommended)

1. Open MySQL Workbench
2. Connect to your MySQL server (usually `localhost:3306`)
3. Open the SQL script: `database/schema.sql`
4. Execute the script to create the database and tables
5. The script will create:
   - Database: `intellident_db`
   - Table: `users`
   - Default admin user: `admin@intellident.com` / `admin123`

### Option B: Automatic Setup

The Flask backend will automatically create tables on first run if the database exists.

## Step 3: Backend Setup

1. Navigate to the backend directory:
```bash
cd backend
```

2. Install Python dependencies:
```bash
# On Windows PowerShell, use:
python -m pip install -r requirements.txt

# Or if pip is in your PATH:
pip install -r requirements.txt
```

3. Create a `.env` file in the `backend` directory:
```env
DB_HOST=localhost
DB_NAME=intellident_db
DB_USER=root
DB_PASSWORD=
DB_PORT=3306
SECRET_KEY=your-secret-key-change-in-production
```

**Note:** If you're using XAMPP, the default MySQL password is usually empty. Adjust `DB_PASSWORD` if you've set a password.

4. Start the Flask backend server:
```bash
# Make sure you're in the backend directory
python app.py

# Or use:
python -m flask run
```

The server will start on `http://localhost:5000`

## Step 4: Start Frontend

In a new terminal, from the project root:

```bash
npm run dev
```

The frontend will start on `http://localhost:5173` (or another port if 5173 is busy)

## Step 5: Login

1. Open your browser and navigate to `http://localhost:5173`
2. You'll be redirected to the login page
3. Use the default credentials:
   - **Email:** `admin@intellident.com`
   - **Password:** `admin123`

## Default Admin Account

After the database is set up, you can log in with:
- Email: `admin@intellident.com`
- Password: `admin123`

**Important:** Change this password in production!

## Troubleshooting

### Database Connection Issues

- Ensure MySQL is running (check XAMPP Control Panel)
- Verify database credentials in `backend/.env`
- Check that the database `intellident_db` exists

### Backend Not Starting

- Check if port 5000 is available
- Verify all Python dependencies are installed
- Check the console for error messages

### Frontend Can't Connect to Backend

- Ensure the backend is running on `http://localhost:5000`
- Check CORS settings in `backend/app.py`
- Verify the API URL in `src/pages/Login.jsx`

## API Endpoints

- `POST /api/auth/login` - User login
- `POST /api/auth/register` - User registration
- `GET /api/auth/verify` - Verify JWT token
- `GET /api/health` - Health check

## Project Structure

```
intellident-main/
├── backend/
│   ├── app.py              # Flask application
│   ├── requirements.txt    # Python dependencies
│   └── .env               # Environment variables (create this)
├── database/
│   └── schema.sql         # Database schema
└── src/
    ├── pages/
    │   └── Login.jsx      # Login page component
    ├── context/
    │   └── AuthContext.jsx # Authentication context
    └── components/
        └── ProtectedRoute.jsx # Route protection
```
