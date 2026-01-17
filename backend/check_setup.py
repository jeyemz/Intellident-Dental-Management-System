#!/usr/bin/env python3
"""
Quick setup checker for the Intellident backend.
This script verifies that all dependencies and database connections are working.
"""

import sys
import os

def check_python_version():
    """Check if Python version is 3.8+"""
    if sys.version_info < (3, 8):
        print("❌ Python 3.8 or higher is required")
        print(f"   Current version: {sys.version}")
        return False
    print(f"✅ Python version: {sys.version.split()[0]}")
    return True

def check_dependencies():
    """Check if required packages are installed"""
    required_packages = [
        'flask',
        'flask_cors',
        'mysql.connector',
        'jwt',
        'werkzeug'
    ]
    
    missing = []
    for package in required_packages:
        try:
            if package == 'jwt':
                __import__('jwt')
            elif package == 'mysql.connector':
                __import__('mysql.connector')
            elif package == 'flask_cors':
                __import__('flask_cors')
            else:
                __import__(package)
            print(f"✅ {package} is installed")
        except ImportError:
            print(f"❌ {package} is NOT installed")
            missing.append(package)
    
    if missing:
        print(f"\n⚠️  Missing packages: {', '.join(missing)}")
        print("   Run: pip install -r requirements.txt")
        return False
    return True

def check_database():
    """Check database connection"""
    try:
        import mysql.connector
        from mysql.connector import Error
        
        # Try to read .env file if it exists
        db_config = {
            'host': os.environ.get('DB_HOST', 'localhost'),
            'database': os.environ.get('DB_NAME', 'intellident_db'),
            'user': os.environ.get('DB_USER', 'root'),
            'password': os.environ.get('DB_PASSWORD', ''),
            'port': int(os.environ.get('DB_PORT', 3306))
        }
        
        print(f"\n🔍 Attempting to connect to database...")
        print(f"   Host: {db_config['host']}")
        print(f"   Database: {db_config['database']}")
        print(f"   User: {db_config['user']}")
        
        connection = mysql.connector.connect(**db_config)
        if connection.is_connected():
            print("✅ Database connection successful!")
            cursor = connection.cursor()
            cursor.execute("SELECT COUNT(*) FROM users")
            user_count = cursor.fetchone()[0]
            print(f"✅ Users table exists with {user_count} user(s)")
            cursor.close()
            connection.close()
            return True
    except Error as e:
        print(f"❌ Database connection failed: {e}")
        print("\n💡 Troubleshooting:")
        print("   1. Make sure MySQL is running")
        print("   2. Create the database using: database/schema.sql")
        print("   3. Check your .env file configuration")
        return False
    except Exception as e:
        print(f"❌ Error: {e}")
        return False

def main():
    print("=" * 50)
    print("Intellident Backend Setup Checker")
    print("=" * 50)
    print()
    
    all_ok = True
    
    # Check Python version
    if not check_python_version():
        all_ok = False
    
    print()
    
    # Check dependencies
    if not check_dependencies():
        all_ok = False
    
    print()
    
    # Check database
    if not check_database():
        all_ok = False
    
    print()
    print("=" * 50)
    if all_ok:
        print("✅ All checks passed! You're ready to run the backend.")
        print("   Start the server with: python app.py")
    else:
        print("❌ Some checks failed. Please fix the issues above.")
    print("=" * 50)

if __name__ == '__main__':
    main()
