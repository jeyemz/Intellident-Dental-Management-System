from flask import Flask, request, jsonify
from flask_cors import CORS
from werkzeug.security import check_password_hash, generate_password_hash
import mysql.connector
from mysql.connector import Error
import jwt
import datetime
import os
from functools import wraps
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
import secrets
import hashlib
import threading
import time

app = Flask(__name__)
CORS(app)

# Configuration
app.config['SECRET_KEY'] = os.environ.get('SECRET_KEY', 'your-secret-key-change-in-production')
app.config['JWT_EXPIRATION_DELTA'] = datetime.timedelta(hours=24)

# Email configuration
SMTP_HOST = os.environ.get('SMTP_HOST', 'smtp.gmail.com')
SMTP_PORT = int(os.environ.get('SMTP_PORT', 587))
SMTP_USER = os.environ.get('SMTP_USER', '')
SMTP_PASSWORD = os.environ.get('SMTP_PASSWORD', '')
SMTP_FROM_EMAIL = os.environ.get('SMTP_FROM_EMAIL', SMTP_USER)
FRONTEND_URL = os.environ.get('FRONTEND_URL', 'http://localhost:5173')

# Database configuration
DB_CONFIG = {
    'host': os.environ.get('DB_HOST', 'localhost'),
    'database': os.environ.get('DB_NAME', 'intellident_db'),
    'user': os.environ.get('DB_USER', 'root'),
    'password': os.environ.get('DB_PASSWORD', ''),
    'port': int(os.environ.get('DB_PORT', 3306))
}


def get_db_connection():
    """Create and return a database connection"""
    try:
        connection = mysql.connector.connect(**DB_CONFIG)
        return connection
    except Error as e:
        print(f"Error connecting to MySQL: {e}")
        return None


def init_db():
    """Initialize database tables if they don't exist"""
    connection = get_db_connection()
    if not connection:
        return False
    
    try:
        cursor = connection.cursor()
        
        # Create users table
        create_users_table = """
        CREATE TABLE IF NOT EXISTS users (
            id INT AUTO_INCREMENT PRIMARY KEY,
            email VARCHAR(255) UNIQUE NOT NULL,
            password_hash VARCHAR(255) NOT NULL,
            first_name VARCHAR(100) NOT NULL,
            last_name VARCHAR(100) NOT NULL,
            role VARCHAR(50) DEFAULT 'patient',
            approval_status VARCHAR(50) DEFAULT 'pending',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            INDEX idx_email (email),
            INDEX idx_role (role),
            INDEX idx_approval_status (approval_status)
        )
        """
        cursor.execute(create_users_table)
        
        # Add approval_status column if it doesn't exist (for existing databases)
        try:
            cursor.execute("ALTER TABLE users ADD COLUMN approval_status VARCHAR(50) DEFAULT 'pending'")
        except:
            pass  # Column already exists
        
        # Add email verification columns if they don't exist
        try:
            cursor.execute("ALTER TABLE users ADD COLUMN email_verified BOOLEAN DEFAULT FALSE")
        except:
            pass  # Column already exists
        
        try:
            cursor.execute("ALTER TABLE users ADD COLUMN verification_token VARCHAR(255)")
        except:
            pass  # Column already exists
        
        try:
            cursor.execute("ALTER TABLE users ADD COLUMN verification_token_expires DATETIME")
        except:
            pass  # Column already exists
        
        # Create appointments table
        create_appointments_table = """
        CREATE TABLE IF NOT EXISTS appointments (
            id INT AUTO_INCREMENT PRIMARY KEY,
            patient_name VARCHAR(255) NOT NULL,
            patient_email VARCHAR(255) NOT NULL,
            patient_phone VARCHAR(50),
            patient_id VARCHAR(50),
            appointment_date DATE NOT NULL,
            appointment_time TIME NOT NULL,
            appointment_type VARCHAR(100) NOT NULL,
            duration INT DEFAULT 30,
            status VARCHAR(50) DEFAULT 'pending',
            is_online BOOLEAN DEFAULT FALSE,
            notes TEXT,
            dentist_id INT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            INDEX idx_date (appointment_date),
            INDEX idx_status (status),
            INDEX idx_patient_email (patient_email),
            INDEX idx_dentist_id (dentist_id)
        )
        """
        cursor.execute(create_appointments_table)
        
        # Add reminder_sent column if it doesn't exist (for existing databases)
        try:
            cursor.execute("ALTER TABLE appointments ADD COLUMN reminder_sent BOOLEAN DEFAULT FALSE")
        except:
            pass  # Column already exists
        
        # Add dentist_id column if it doesn't exist (for existing databases)
        try:
            cursor.execute("SHOW COLUMNS FROM appointments LIKE 'dentist_id'")
            if not cursor.fetchone():
                cursor.execute("ALTER TABLE appointments ADD COLUMN dentist_id INT")
                cursor.execute("ALTER TABLE appointments ADD INDEX idx_dentist_id (dentist_id)")
                connection.commit()
                print("Added dentist_id column to appointments table")
        except Exception as e:
            print(f"Error adding dentist_id to appointments: {e}")
            pass  # Column already exists
        
        # Create patients table
        create_patients_table = """
        CREATE TABLE IF NOT EXISTS patients (
            id INT AUTO_INCREMENT PRIMARY KEY,
            patient_id VARCHAR(50) UNIQUE NOT NULL,
            first_name VARCHAR(100) NOT NULL,
            last_name VARCHAR(100) NOT NULL,
            email VARCHAR(255),
            phone VARCHAR(50),
            date_of_birth DATE,
            gender VARCHAR(20),
            address TEXT,
            emergency_contact_name VARCHAR(255),
            emergency_contact_phone VARCHAR(50),
            insurance_provider VARCHAR(255),
            insurance_number VARCHAR(100),
            medical_history TEXT,
            allergies TEXT,
            notes TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            INDEX idx_patient_id (patient_id),
            INDEX idx_email (email),
            INDEX idx_name (last_name, first_name)
        )
        """
        cursor.execute(create_patients_table)
        
        # Add dentist_id column if it doesn't exist (for existing databases)
        try:
            cursor.execute("SHOW COLUMNS FROM patients LIKE 'dentist_id'")
            if not cursor.fetchone():
                cursor.execute("ALTER TABLE patients ADD COLUMN dentist_id INT")
                cursor.execute("ALTER TABLE patients ADD INDEX idx_dentist_id (dentist_id)")
                connection.commit()
                print("Added dentist_id column to patients table")
        except Exception as e:
            print(f"Error adding dentist_id to patients: {e}")
            pass  # Column already exists or error occurred
        
        # Create medical records table
        create_medical_records_table = """
        CREATE TABLE IF NOT EXISTS medical_records (
            id INT AUTO_INCREMENT PRIMARY KEY,
            patient_id VARCHAR(50) NOT NULL,
            record_date DATE NOT NULL,
            treatment_type VARCHAR(100) NOT NULL,
            diagnosis TEXT,
            treatment_details TEXT,
            prescriptions TEXT,
            procedures TEXT,
            notes TEXT,
            doctor_name VARCHAR(255),
            created_by INT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            INDEX idx_patient_id (patient_id),
            INDEX idx_record_date (record_date),
            INDEX idx_treatment_type (treatment_type)
        )
        """
        cursor.execute(create_medical_records_table)
        
        # Create invoices table
        create_invoices_table = """
        CREATE TABLE IF NOT EXISTS invoices (
            id INT AUTO_INCREMENT PRIMARY KEY,
            invoice_number VARCHAR(50) UNIQUE NOT NULL,
            patient_id VARCHAR(50) NOT NULL,
            appointment_id INT,
            invoice_date DATE NOT NULL,
            due_date DATE NOT NULL,
            status VARCHAR(50) DEFAULT 'pending',
            subtotal DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
            tax_rate DECIMAL(5, 2) DEFAULT 0.00,
            tax_amount DECIMAL(10, 2) DEFAULT 0.00,
            discount DECIMAL(10, 2) DEFAULT 0.00,
            total_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
            amount_paid DECIMAL(10, 2) DEFAULT 0.00,
            balance_due DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
            payment_method VARCHAR(50),
            payment_date DATE,
            payment_notes TEXT,
            description TEXT,
            items JSON,
            created_by INT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            INDEX idx_invoice_number (invoice_number),
            INDEX idx_patient_id (patient_id),
            INDEX idx_appointment_id (appointment_id),
            INDEX idx_status (status),
            INDEX idx_invoice_date (invoice_date),
            INDEX idx_due_date (due_date)
        )
        """
        cursor.execute(create_invoices_table)
        
        # Create default admin user if no users exist
        cursor.execute("SELECT COUNT(*) FROM users")
        if cursor.fetchone()[0] == 0:
            default_password = generate_password_hash('admin123')
            insert_admin = """
            INSERT INTO users (email, password_hash, first_name, last_name, role, approval_status, email_verified)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            """
            cursor.execute(insert_admin, ('suariojohnrodmhar52@gmail.com', default_password, 'John', 'Suario', 'admin', 'approved', False))
            print("Default admin user created: suariojohnrodmhar52@gmail.com / admin123")
        
        connection.commit()
        cursor.close()
        connection.close()
        return True
    except Error as e:
        print(f"Error initializing database: {e}")
        connection.rollback()
        cursor.close()
        connection.close()
        return False


def generate_token(user_id, email):
    """Generate JWT token"""
    payload = {
        'user_id': user_id,
        'email': email,
        'exp': datetime.datetime.utcnow() + app.config['JWT_EXPIRATION_DELTA']
    }
    return jwt.encode(payload, app.config['SECRET_KEY'], algorithm='HS256')


def generate_verification_token():
    """Generate a secure verification token"""
    return secrets.token_urlsafe(32)


def send_verification_email(email, verification_token, first_name='User'):
    """Send verification email to user"""
    if not SMTP_USER or not SMTP_PASSWORD:
        print("SMTP credentials not configured. Skipping email send.")
        print(f"Verification token for {email}: {verification_token}")
        return False
    
    try:
        verification_url = f"{FRONTEND_URL}/verify-email?token={verification_token}"
        
        # Create message
        msg = MIMEMultipart('alternative')
        msg['Subject'] = 'Verify Your Email - Intellident'
        msg['From'] = SMTP_FROM_EMAIL
        msg['To'] = email
        
        # Email body
        html_body = f"""
        <html>
          <body>
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
              <h2 style="color: #0047ff;">Email Verification Required</h2>
              <p>Hello {first_name},</p>
              <p>Thank you for registering with Intellident. Please verify your email address by clicking the button below:</p>
              <div style="text-align: center; margin: 30px 0;">
                <a href="{verification_url}" 
                   style="background-color: #0047ff; color: white; padding: 12px 30px; 
                          text-decoration: none; border-radius: 5px; display: inline-block;">
                  Verify Email Address
                </a>
              </div>
              <p>Or copy and paste this link into your browser:</p>
              <p style="word-break: break-all; color: #666;">{verification_url}</p>
              <p>This verification link will expire in 24 hours.</p>
              <p>If you didn't create an account, please ignore this email.</p>
              <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
              <p style="color: #999; font-size: 12px;">Intellident Dental Management System</p>
            </div>
          </body>
        </html>
        """
        
        text_body = f"""
        Email Verification Required
        
        Hello {first_name},
        
        Thank you for registering with Intellident. Please verify your email address by visiting:
        {verification_url}
        
        This verification link will expire in 24 hours.
        
        If you didn't create an account, please ignore this email.
        
        Intellident Dental Management System
        """
        
        # Attach parts
        part1 = MIMEText(text_body, 'plain')
        part2 = MIMEText(html_body, 'html')
        
        msg.attach(part1)
        msg.attach(part2)
        
        # Send email
        with smtplib.SMTP(SMTP_HOST, SMTP_PORT) as server:
            server.starttls()
            server.login(SMTP_USER, SMTP_PASSWORD)
            server.send_message(msg)
        
        print(f"Verification email sent to {email}")
        return True
    except Exception as e:
        print(f"Error sending verification email: {e}")
        # Don't fail user creation if email fails - just log it
        print(f"Verification token for {email}: {verification_token}")
        return False


def send_appointment_reminder_email(email, patient_name, appointment_date, appointment_time, appointment_type):
    """Send appointment reminder email to patient
    Returns: (success: bool, error_message: str or None)
    """
    if not SMTP_USER or not SMTP_PASSWORD:
        error_msg = "SMTP credentials not configured"
        print(f"SMTP credentials not configured. Skipping appointment reminder email.")
        print(f"Reminder for {email}: Appointment on {appointment_date} at {appointment_time}")
        return False, error_msg
    
    try:
        # Format date and time
        date_obj = appointment_date
        if isinstance(date_obj, str):
            date_obj = datetime.datetime.strptime(date_obj, '%Y-%m-%d').date()
        
        formatted_date = date_obj.strftime('%B %d, %Y')  # e.g., "January 20, 2026"
        
        # Format time
        time_obj = appointment_time
        
        # Handle different time formats from database
        if isinstance(time_obj, datetime.timedelta):
            # MySQL TIME type can return as timedelta
            total_seconds = int(time_obj.total_seconds())
            hours = total_seconds // 3600
            minutes = (total_seconds % 3600) // 60
            time_obj = datetime.time(hours % 24, minutes)
        elif isinstance(time_obj, str):
            # Handle string format "HH:MM:SS" or "HH:MM"
            if len(time_obj) == 5:  # HH:MM
                time_obj = datetime.datetime.strptime(time_obj, '%H:%M').time()
            else:  # HH:MM:SS
                time_obj = datetime.datetime.strptime(time_obj, '%H:%M:%S').time()
        elif isinstance(time_obj, datetime.time):
            # Already a time object, use as is
            pass
        else:
            # Try to convert to string first, then parse
            time_str = str(time_obj)
            if len(time_str) == 5:  # HH:MM
                time_obj = datetime.datetime.strptime(time_str, '%H:%M').time()
            else:  # HH:MM:SS (take first 8 chars)
                time_obj = datetime.datetime.strptime(time_str[:8], '%H:%M:%S').time()
        
        formatted_time = time_obj.strftime('%I:%M %p')  # e.g., "02:30 PM"
        
        # Create message
        msg = MIMEMultipart('alternative')
        msg['Subject'] = f'Appointment Reminder - {appointment_type} on {formatted_date}'
        msg['From'] = SMTP_FROM_EMAIL
        msg['To'] = email
        
        # Email body
        html_body = f"""
        <html>
          <body>
            <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
              <h2 style="color: #0047ff;">Appointment Reminder</h2>
              <p>Hello {patient_name},</p>
              <p>This is a friendly reminder about your upcoming appointment with Intellident Dental Clinic.</p>
              
              <div style="background-color: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0;">
                <h3 style="color: #333; margin-top: 0;">Appointment Details</h3>
                <p style="margin: 10px 0;"><strong>Type:</strong> {appointment_type}</p>
                <p style="margin: 10px 0;"><strong>Date:</strong> {formatted_date}</p>
                <p style="margin: 10px 0;"><strong>Time:</strong> {formatted_time}</p>
              </div>
              
              <p>Please arrive 10 minutes before your scheduled appointment time.</p>
              <p>If you need to reschedule or cancel, please contact us at your earliest convenience.</p>
              
              <p>We look forward to seeing you!</p>
              
              <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;">
              <p style="color: #999; font-size: 12px;">Intellident Dental Management System</p>
              <p style="color: #999; font-size: 12px;">This is an automated reminder. Please do not reply to this email.</p>
            </div>
          </body>
        </html>
        """
        
        text_body = f"""
        Appointment Reminder
        
        Hello {patient_name},
        
        This is a friendly reminder about your upcoming appointment with Intellident Dental Clinic.
        
        Appointment Details:
        Type: {appointment_type}
        Date: {formatted_date}
        Time: {formatted_time}
        
        Please arrive 10 minutes before your scheduled appointment time.
        If you need to reschedule or cancel, please contact us at your earliest convenience.
        
        We look forward to seeing you!
        
        Intellident Dental Management System
        This is an automated reminder. Please do not reply to this email.
        """
        
        # Attach parts
        part1 = MIMEText(text_body, 'plain')
        part2 = MIMEText(html_body, 'html')
        
        msg.attach(part1)
        msg.attach(part2)
        
        # Send email
        with smtplib.SMTP(SMTP_HOST, SMTP_PORT) as server:
            server.starttls()
            server.login(SMTP_USER, SMTP_PASSWORD)
            server.send_message(msg)
        
        print(f"Appointment reminder email sent to {email} for appointment on {formatted_date}")
        return True, None
    except smtplib.SMTPAuthenticationError as e:
        error_msg = f"SMTP authentication failed: {str(e)}"
        print(f"Error sending appointment reminder email to {email}: {error_msg}")
        return False, error_msg
    except smtplib.SMTPRecipientsRefused as e:
        error_msg = f"Recipient email address refused: {str(e)}"
        print(f"Error sending appointment reminder email to {email}: {error_msg}")
        return False, error_msg
    except smtplib.SMTPServerDisconnected as e:
        error_msg = f"SMTP server disconnected: {str(e)}"
        print(f"Error sending appointment reminder email to {email}: {error_msg}")
        return False, error_msg
    except Exception as e:
        error_msg = f"Failed to send email: {str(e)}"
        print(f"Error sending appointment reminder email to {email}: {error_msg}")
        import traceback
        traceback.print_exc()
        return False, error_msg


def token_required(f):
    """Decorator to protect routes that require authentication"""
    @wraps(f)
    def decorated(*args, **kwargs):
        token = None
        
        if 'Authorization' in request.headers:
            auth_header = request.headers['Authorization']
            try:
                token = auth_header.split(' ')[1]  # Bearer <token>
            except IndexError:
                return jsonify({'message': 'Invalid token format'}), 401
        
        if not token:
            return jsonify({'message': 'Token is missing'}), 401
        
        try:
            data = jwt.decode(token, app.config['SECRET_KEY'], algorithms=['HS256'])
            current_user_id = data['user_id']
        except jwt.ExpiredSignatureError:
            return jsonify({'message': 'Token has expired'}), 401
        except jwt.InvalidTokenError:
            return jsonify({'message': 'Token is invalid'}), 401
        
        return f(current_user_id, *args, **kwargs)
    
    return decorated


def admin_required(f):
    """Decorator to protect routes that require admin role"""
    @wraps(f)
    def decorated(current_user_id, *args, **kwargs):
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor(dictionary=True)
        cursor.execute("SELECT role FROM users WHERE id = %s", (current_user_id,))
        user = cursor.fetchone()
        
        cursor.close()
        connection.close()
        
        if not user or user['role'] != 'admin':
            return jsonify({'message': 'Admin access required'}), 403
        
        return f(current_user_id, *args, **kwargs)
    
    return decorated


@app.route('/api/auth/login', methods=['POST'])
def login():
    """User login endpoint"""
    try:
        data = request.get_json()
        email = data.get('email')
        password = data.get('password')
        
        if not email or not password:
            return jsonify({'message': 'Email and password are required'}), 400
        
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor(dictionary=True)
        cursor.execute("SELECT * FROM users WHERE email = %s", (email,))
        user = cursor.fetchone()
        
        if not user:
            cursor.close()
            connection.close()
            return jsonify({'message': 'Invalid email or password'}), 401
        
        if not check_password_hash(user['password_hash'], password):
            cursor.close()
            connection.close()
            return jsonify({'message': 'Invalid email or password'}), 401
        
        # Check email verification
        # Handle MySQL boolean values (0/1 or True/False)
        email_verified = user.get('email_verified', False)
        if email_verified is None:
            email_verified = False
        elif isinstance(email_verified, int):
            email_verified = bool(email_verified)
        elif isinstance(email_verified, str):
            email_verified = email_verified.lower() in ('true', '1', 'yes')
        
        # Allow login even if email is not verified, but mark it for frontend to handle
        # Check approval status for non-admin users
        approval_status = user.get('approval_status', 'approved')
        if user['role'] != 'admin' and approval_status != 'approved':
            cursor.close()
            connection.close()
            return jsonify({
                'message': f'Account is {approval_status}. Please wait for admin approval.',
                'approval_status': approval_status
            }), 403
        
        token = generate_token(user['id'], user['email'])
        
        user_data = {
            'id': user['id'],
            'email': user['email'],
            'first_name': user['first_name'],
            'last_name': user['last_name'],
            'role': user['role'],
            'approval_status': approval_status,
            'email_verified': email_verified
        }
        
        cursor.close()
        connection.close()
        
        return jsonify({
            'message': 'Login successful',
            'token': token,
            'user': user_data
        }), 200
        
    except Exception as e:
        print(f"Login error: {e}")
        return jsonify({'message': 'An error occurred during login'}), 500


@app.route('/api/auth/register', methods=['POST'])
def register():
    """User registration endpoint"""
    try:
        data = request.get_json()
        email = data.get('email')
        password = data.get('password')
        first_name = data.get('first_name')
        last_name = data.get('last_name')
        
        if not all([email, password, first_name, last_name]):
            return jsonify({'message': 'All fields are required'}), 400
        
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor()
        
        # Check if user already exists
        cursor.execute("SELECT id FROM users WHERE email = %s", (email,))
        if cursor.fetchone():
            cursor.close()
            connection.close()
            return jsonify({'message': 'User with this email already exists'}), 400
        
        # Create new user
        password_hash = generate_password_hash(password)
        verification_token = generate_verification_token()
        token_expires = datetime.datetime.utcnow() + datetime.timedelta(hours=24)
        
        # New registrations default to 'patient' role with 'pending' approval
        insert_query = """
        INSERT INTO users (email, password_hash, first_name, last_name, role, approval_status, 
                          email_verified, verification_token, verification_token_expires)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
        """
        cursor.execute(insert_query, (email, password_hash, first_name, last_name, 'patient', 'pending', 
                                     False, verification_token, token_expires))
        user_id = cursor.lastrowid
        
        # Send verification email
        send_verification_email(email, verification_token, first_name)
        
        connection.commit()
        cursor.close()
        connection.close()
        
        return jsonify({
            'message': 'User registered successfully. Please check your email to verify your account.',
            'user_id': user_id,
            'email_verification_required': True
        }), 201
        
    except Exception as e:
        print(f"Registration error: {e}")
        return jsonify({'message': 'An error occurred during registration'}), 500


@app.route('/api/auth/verify', methods=['GET'])
@token_required
def verify_token(current_user_id):
    """Verify JWT token and return user data"""
    try:
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor(dictionary=True)
        cursor.execute("SELECT id, email, first_name, last_name, role, email_verified FROM users WHERE id = %s", (current_user_id,))
        user = cursor.fetchone()
        
        cursor.close()
        connection.close()
        
        if not user:
            return jsonify({'message': 'User not found'}), 404
        
        return jsonify({'user': user}), 200
        
    except Exception as e:
        print(f"Token verification error: {e}")
        return jsonify({'message': 'An error occurred during token verification'}), 500


@app.route('/api/auth/verify-email', methods=['POST'])
def verify_email():
    """Verify email address using verification token"""
    try:
        data = request.get_json()
        token = data.get('token')
        
        if not token:
            return jsonify({'message': 'Verification token is required'}), 400
        
        # Strip whitespace from token
        token = token.strip()
        
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor(dictionary=True)
        cursor.execute("""
            SELECT id, email, first_name, verification_token_expires, email_verified
            FROM users 
            WHERE verification_token = %s
        """, (token,))
        user = cursor.fetchone()
        
        if not user:
            cursor.close()
            connection.close()
            return jsonify({'message': 'Invalid or expired verification token'}), 400
        
        # Check if already verified
        email_verified = user.get('email_verified', False)
        if email_verified or (isinstance(email_verified, int) and email_verified == 1):
            cursor.close()
            connection.close()
            return jsonify({'message': 'Email is already verified'}), 400
        
        # Check if token has expired
        if user['verification_token_expires']:
            expires = user['verification_token_expires']
            if isinstance(expires, str):
                expires = datetime.datetime.fromisoformat(expires.replace('Z', '+00:00'))
            if datetime.datetime.utcnow() > expires:
                cursor.close()
                connection.close()
                return jsonify({'message': 'Verification token has expired. Please request a new one.'}), 400
        
        # Update user to verified
        cursor.execute("""
            UPDATE users 
            SET email_verified = TRUE, 
                verification_token = NULL, 
                verification_token_expires = NULL 
            WHERE id = %s
        """, (user['id'],))
        
        connection.commit()
        cursor.close()
        connection.close()
        
        return jsonify({
            'message': 'Email verified successfully. You can now log in.',
            'email_verified': True
        }), 200
        
    except Exception as e:
        print(f"Email verification error: {e}")
        return jsonify({'message': 'An error occurred during email verification'}), 500


@app.route('/api/auth/resend-verification', methods=['POST'])
def resend_verification_email():
    """Resend verification email"""
    try:
        data = request.get_json()
        email = data.get('email')
        
        if not email:
            return jsonify({'message': 'Email is required'}), 400
        
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor(dictionary=True)
        cursor.execute("SELECT id, email, first_name, email_verified FROM users WHERE email = %s", (email,))
        user = cursor.fetchone()
        
        if not user:
            cursor.close()
            connection.close()
            # Don't reveal if email exists for security
            return jsonify({'message': 'If an account exists with this email, a verification link has been sent.'}), 200
        
        # If already verified, don't send again
        if user.get('email_verified'):
            cursor.close()
            connection.close()
            return jsonify({'message': 'Email is already verified'}), 400
        
        # Generate new verification token
        verification_token = generate_verification_token()
        token_expires = datetime.datetime.utcnow() + datetime.timedelta(hours=24)
        
        cursor.execute("""
            UPDATE users 
            SET verification_token = %s, verification_token_expires = %s 
            WHERE id = %s
        """, (verification_token, token_expires, user['id']))
        
        # Send verification email
        send_verification_email(user['email'], verification_token, user['first_name'])
        
        connection.commit()
        cursor.close()
        connection.close()
        
        return jsonify({
            'message': 'Verification email has been sent. Please check your inbox.'
        }), 200
        
    except Exception as e:
        print(f"Resend verification error: {e}")
        return jsonify({'message': 'An error occurred while sending verification email'}), 500


@app.route('/api/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({'status': 'healthy', 'message': 'API is running'}), 200


# ==================== APPOINTMENTS ENDPOINTS ====================

@app.route('/api/appointments', methods=['POST'])
def create_appointment():
    """Create a new appointment (public endpoint for patients)"""
    try:
        data = request.get_json()
        
        # Validate required fields
        required_fields = ['patient_name', 'patient_email', 'appointment_date', 'appointment_time', 'appointment_type']
        for field in required_fields:
            if not data.get(field):
                return jsonify({'message': f'{field} is required'}), 400
        
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor()
        
        # Insert appointment
        insert_query = """
        INSERT INTO appointments (
            patient_name, patient_email, patient_phone, patient_id,
            appointment_date, appointment_time, appointment_type,
            duration, status, is_online, notes
        ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        """
        
        cursor.execute(insert_query, (
            data.get('patient_name'),
            data.get('patient_email'),
            data.get('patient_phone', ''),
            data.get('patient_id', ''),
            data.get('appointment_date'),
            data.get('appointment_time'),
            data.get('appointment_type'),
            int(data.get('duration', 30)),  # Default to 30 minutes if not provided
            data.get('status', 'pending'),
            data.get('is_online', False),
            data.get('notes', '')
        ))
        
        appointment_id = cursor.lastrowid
        connection.commit()
        cursor.close()
        connection.close()
        
        return jsonify({
            'message': 'Appointment created successfully',
            'appointment_id': appointment_id
        }), 201
        
    except Exception as e:
        print(f"Create appointment error: {e}")
        return jsonify({'message': 'An error occurred while creating appointment'}), 500


@app.route('/api/appointments', methods=['GET'])
@token_required
def get_appointments(current_user_id):
    """Get all appointments (requires authentication)"""
    try:
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor(dictionary=True)
        
        # Get user role to filter by dentist_id if dentist
        cursor.execute("SELECT role FROM users WHERE id = %s", (current_user_id,))
        user = cursor.fetchone()
        user_role = user['role'] if user else None
        
        # Get query parameters
        status_filter = request.args.get('status', 'all')
        search = request.args.get('search', '')
        
        # Build query
        query = "SELECT * FROM appointments WHERE 1=1"
        params = []
        
        # Filter by dentist_id if user is a dentist
        # Dentists can see appointments assigned to them OR unassigned appointments (dentist_id IS NULL)
        if user_role == 'dentist':
            query += " AND (dentist_id = %s OR dentist_id IS NULL)"
            params.append(current_user_id)
        
        if status_filter != 'all':
            query += " AND status = %s"
            params.append(status_filter)
        
        if search:
            query += " AND (patient_name LIKE %s OR patient_email LIKE %s OR appointment_type LIKE %s OR patient_id LIKE %s)"
            search_pattern = f"%{search}%"
            params.extend([search_pattern, search_pattern, search_pattern, search_pattern])
        
        query += " ORDER BY appointment_date DESC, appointment_time DESC"
        
        cursor.execute(query, params)
        appointments = cursor.fetchall()
        
        # Format appointments
        formatted_appointments = []
        for apt in appointments:
            # Format time
            time_str = str(apt['appointment_time'])
            if len(time_str) == 8:  # HH:MM:SS format
                hour, minute = time_str.split(':')[:2]
                hour_int = int(hour)
                period = 'AM' if hour_int < 12 else 'PM'
                if hour_int == 0:
                    hour_int = 12
                elif hour_int > 12:
                    hour_int -= 12
                formatted_time = f"{hour_int}:{minute} {period}"
            else:
                formatted_time = time_str
            
            formatted_appointments.append({
                'id': apt['id'],
                'date': str(apt['appointment_date']),
                'time': formatted_time,
                'patient': apt['patient_name'],
                'patientId': apt['patient_id'] or '',
                'type': apt['appointment_type'],
                'duration': f"{apt['duration']} min",  # Still stored but not displayed in UI
                'status': apt['status'],
                'isOnline': bool(apt['is_online']),
                'notes': apt['notes'] or '',
                'patient_email': apt['patient_email'],
                'patient_phone': apt['patient_phone'] or ''
            })
        
        cursor.close()
        connection.close()
        
        return jsonify({
            'appointments': formatted_appointments,
            'count': len(formatted_appointments)
        }), 200
        
    except Exception as e:
        print(f"Get appointments error: {e}")
        return jsonify({'message': 'An error occurred while fetching appointments'}), 500


@app.route('/api/appointments/<int:appointment_id>', methods=['PUT'])
@token_required
def update_appointment(current_user_id, appointment_id):
    """Update an appointment (requires authentication)"""
    try:
        data = request.get_json()
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor(dictionary=True)
        
        # Get user role to filter by dentist_id if dentist
        cursor.execute("SELECT role FROM users WHERE id = %s", (current_user_id,))
        user = cursor.fetchone()
        user_role = user['role'] if user else None
        
        # Check if appointment exists and belongs to dentist if dentist
        # Dentists can see appointments assigned to them OR unassigned appointments (dentist_id IS NULL)
        if user_role == 'dentist':
            cursor.execute("SELECT * FROM appointments WHERE id = %s AND (dentist_id = %s OR dentist_id IS NULL)", (appointment_id, current_user_id))
        else:
            cursor.execute("SELECT * FROM appointments WHERE id = %s", (appointment_id,))
        appointment = cursor.fetchone()
        
        if not appointment:
            cursor.close()
            connection.close()
            return jsonify({'message': 'Appointment not found'}), 404
        
        # Build update query dynamically based on provided fields
        update_fields = []
        update_values = []
        
        # Get user role to filter by dentist_id if dentist
        cursor.execute("SELECT role FROM users WHERE id = %s", (current_user_id,))
        user = cursor.fetchone()
        user_role = user['role'] if user else None
        
        allowed_fields = ['patient_name', 'patient_email', 'patient_phone', 'patient_id',
                         'appointment_date', 'appointment_time', 'appointment_type',
                         'duration', 'status', 'is_online', 'notes']
        
        for field in allowed_fields:
            if field in data:
                if field == 'duration':
                    update_fields.append(f"{field} = %s")
                    update_values.append(int(data[field]))
                elif field == 'is_online':
                    update_fields.append(f"{field} = %s")
                    update_values.append(bool(data[field]))
                else:
                    update_fields.append(f"{field} = %s")
                    update_values.append(data[field])
        
        # If dentist is updating and appointment doesn't have dentist_id, assign it
        if user_role == 'dentist' and not appointment.get('dentist_id'):
            update_fields.append("dentist_id = %s")
            update_values.append(current_user_id)
        
        if not update_fields:
            cursor.close()
            connection.close()
            return jsonify({'message': 'No valid fields to update'}), 400
        
        # Build WHERE clause - for dentists, allow updating appointments assigned to them OR unassigned
        update_query = f"UPDATE appointments SET {', '.join(update_fields)} WHERE id = %s"
        all_params = update_values + [appointment_id]
        
        if user_role == 'dentist':
            # Allow updating if dentist_id matches OR if it's NULL (unassigned)
            # Note: This checks the OLD value before the update
            update_query += " AND (dentist_id = %s OR dentist_id IS NULL)"
            all_params.append(current_user_id)
        
        cursor.execute(update_query, all_params)
        rows_affected = cursor.rowcount
        
        if rows_affected == 0:
            cursor.close()
            connection.close()
            return jsonify({'message': 'Appointment not found or cannot be updated'}), 404
        
        # If status is being changed to 'completed', create/update patient and medical record
        if 'status' in data and data['status'] == 'completed':
            try:
                # Get appointment details after update
                cursor.execute("SELECT * FROM appointments WHERE id = %s", (appointment_id,))
                updated_appointment = cursor.fetchone()
                
                if updated_appointment:
                    # Get dentist name for the record
                    cursor.execute("SELECT first_name, last_name FROM users WHERE id = %s", (current_user_id,))
                    dentist_user = cursor.fetchone()
                    dentist_name = f"{dentist_user['first_name']} {dentist_user['last_name']}" if dentist_user else "Unknown"
                    
                    # Check if patient exists by email or patient_id
                    patient_email = updated_appointment.get('patient_email', '')
                    patient_id_from_appt = updated_appointment.get('patient_id', '')
                    
                    patient_db_id = None
                    if patient_email:
                        cursor.execute("SELECT id FROM patients WHERE email = %s", (patient_email,))
                        patient_result = cursor.fetchone()
                        if patient_result:
                            # Handle both dictionary and tuple results
                            patient_db_id = patient_result['id'] if isinstance(patient_result, dict) else patient_result[0]
                    
                    # If patient doesn't exist, create it
                    if not patient_db_id:
                        # Generate patient_id if not provided
                        if not patient_id_from_appt:
                            import random
                            patient_id_from_appt = f"PAT{random.randint(10000, 99999)}"
                            # Ensure uniqueness
                            cursor.execute("SELECT patient_id FROM patients WHERE patient_id = %s", (patient_id_from_appt,))
                            while cursor.fetchone():
                                patient_id_from_appt = f"PAT{random.randint(10000, 99999)}"
                                cursor.execute("SELECT patient_id FROM patients WHERE patient_id = %s", (patient_id_from_appt,))
                        
                        # Parse patient name
                        patient_name_parts = updated_appointment.get('patient_name', '').split(' ', 1)
                        first_name = patient_name_parts[0] if patient_name_parts else ''
                        last_name = patient_name_parts[1] if len(patient_name_parts) > 1 else ''
                        
                        # Insert patient
                        insert_patient_query = """
                        INSERT INTO patients (
                            patient_id, first_name, last_name, email, phone, dentist_id
                        ) VALUES (%s, %s, %s, %s, %s, %s)
                        """
                        cursor.execute(insert_patient_query, (
                            patient_id_from_appt,
                            first_name,
                            last_name,
                            patient_email,
                            updated_appointment.get('patient_phone', ''),
                            current_user_id if user_role == 'dentist' else None
                        ))
                        patient_db_id = cursor.lastrowid
                    else:
                        # Update dentist_id if patient exists and dentist is updating
                        if user_role == 'dentist':
                            cursor.execute("UPDATE patients SET dentist_id = %s WHERE id = %s", (current_user_id, patient_db_id))
                    
                    # Create medical record
                    from datetime import date
                    record_date = date.today()
                    
                    insert_record_query = """
                    INSERT INTO medical_records (
                        patient_id, record_date, treatment_type, diagnosis,
                        treatment_details, notes, doctor_name, created_by
                    ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
                    """
                    cursor.execute(insert_record_query, (
                        patient_db_id,
                        record_date,
                        updated_appointment.get('appointment_type', ''),
                        f"Completed appointment: {updated_appointment.get('appointment_type', '')}",
                        f"Appointment completed on {updated_appointment.get('appointment_date')} at {updated_appointment.get('appointment_time')}",
                        updated_appointment.get('notes', '') or f"Appointment completed successfully.",
                        dentist_name,
                        current_user_id
                    ))
                    
            except Exception as e:
                print(f"Error creating patient/record for completed appointment: {e}")
                import traceback
                traceback.print_exc()
                # Don't fail the appointment update if patient/record creation fails
                pass
        
        connection.commit()
        cursor.close()
        connection.close()
        
        return jsonify({'message': 'Appointment updated successfully'}), 200
        
    except Exception as e:
        print(f"Update appointment error: {e}")
        return jsonify({'message': 'An error occurred while updating appointment'}), 500


@app.route('/api/appointments/<int:appointment_id>', methods=['DELETE'])
@token_required
def delete_appointment(current_user_id, appointment_id):
    """Delete an appointment (requires authentication)"""
    try:
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor()
        
        # Get user role to filter by dentist_id if dentist
        cursor.execute("SELECT role FROM users WHERE id = %s", (current_user_id,))
        user = cursor.fetchone()
        user_role = user[0] if user else None
        
        # Check if appointment exists and belongs to dentist if dentist
        if user_role == 'dentist':
            cursor.execute("SELECT id FROM appointments WHERE id = %s AND dentist_id = %s", (appointment_id, current_user_id))
        else:
            cursor.execute("SELECT id FROM appointments WHERE id = %s", (appointment_id,))
        if not cursor.fetchone():
            cursor.close()
            connection.close()
            return jsonify({'message': 'Appointment not found'}), 404
        
        # Delete appointment
        if user_role == 'dentist':
            cursor.execute("DELETE FROM appointments WHERE id = %s AND dentist_id = %s", (appointment_id, current_user_id))
        else:
            cursor.execute("DELETE FROM appointments WHERE id = %s", (appointment_id,))
        connection.commit()
        cursor.close()
        connection.close()
        
        return jsonify({'message': 'Appointment deleted successfully'}), 200
        
    except Exception as e:
        print(f"Delete appointment error: {e}")
        return jsonify({'message': 'An error occurred while deleting appointment'}), 500


@app.route('/api/appointments/send-reminders', methods=['POST'])
@token_required
@admin_required
def send_appointment_reminders(current_user_id):
    """Send reminder emails for appointments scheduled for tomorrow (admin only)"""
    try:
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor(dictionary=True)
        
        # Get tomorrow's date
        tomorrow = datetime.date.today() + datetime.timedelta(days=1)
        
        # Find appointments for tomorrow that haven't had reminders sent
        # Include appointments with status 'scheduled', 'pending', or 'confirmed'
        query = """
            SELECT id, patient_name, patient_email, appointment_date, appointment_time, appointment_type
            FROM appointments
            WHERE appointment_date = %s
            AND reminder_sent = FALSE
            AND status IN ('scheduled', 'pending', 'confirmed', 'Scheduled', 'Pending', 'Confirmed')
            AND patient_email IS NOT NULL
            AND patient_email != ''
        """
        cursor.execute(query, (tomorrow,))
        appointments = cursor.fetchall()
        
        sent_count = 0
        failed_count = 0
        skipped_count = 0
        error_details = []
        
        # Check SMTP configuration first
        if not SMTP_USER or not SMTP_PASSWORD:
            cursor.close()
            connection.close()
            return jsonify({
                'message': 'SMTP credentials are not configured. Please configure SMTP_USER and SMTP_PASSWORD in environment variables.',
                'sent': 0,
                'failed': 0,
                'total_found': len(appointments)
            }), 400
        
        for appointment in appointments:
            try:
                # Send reminder email
                success, error_msg = send_appointment_reminder_email(
                    email=appointment['patient_email'],
                    patient_name=appointment['patient_name'],
                    appointment_date=appointment['appointment_date'],
                    appointment_time=appointment['appointment_time'],
                    appointment_type=appointment['appointment_type']
                )
                
                if success:
                    # Mark reminder as sent
                    cursor.execute(
                        "UPDATE appointments SET reminder_sent = TRUE WHERE id = %s",
                        (appointment['id'],)
                    )
                    sent_count += 1
                else:
                    failed_count += 1
                    if error_msg:
                        error_details.append(f"Failed to send to {appointment['patient_email']}: {error_msg}")
                    else:
                        error_details.append(f"Failed to send to {appointment['patient_email']}")
            except Exception as e:
                error_msg = str(e)
                print(f"Error sending reminder for appointment {appointment['id']}: {error_msg}")
                failed_count += 1
                error_details.append(f"Error for {appointment['patient_email']}: {error_msg}")
        
        connection.commit()
        cursor.close()
        connection.close()
        
        response_data = {
            'message': f'Reminder emails processed: {sent_count} sent, {failed_count} failed',
            'sent': sent_count,
            'failed': failed_count,
            'total_found': len(appointments)
        }
        
        # Include error details if there were failures
        if error_details:
            response_data['error_details'] = error_details[:5]  # Limit to first 5 errors
        
        return jsonify(response_data), 200
        
    except Exception as e:
        print(f"Send reminders error: {e}")
        import traceback
        traceback.print_exc()
        error_message = f'An error occurred while sending reminder emails: {str(e)}'
        return jsonify({'message': error_message}), 500


def check_and_send_appointment_reminders():
    """Background function to check and send appointment reminders for tomorrow"""
    try:
        connection = get_db_connection()
        if not connection:
            print("Database connection failed. Cannot send appointment reminders.")
            return
        
        cursor = connection.cursor(dictionary=True)
        
        # Get tomorrow's date
        tomorrow = datetime.date.today() + datetime.timedelta(days=1)
        
        # Find appointments for tomorrow that haven't had reminders sent
        # Include appointments with status 'scheduled', 'pending', or 'confirmed'
        query = """
            SELECT id, patient_name, patient_email, appointment_date, appointment_time, appointment_type
            FROM appointments
            WHERE appointment_date = %s
            AND reminder_sent = FALSE
            AND status IN ('scheduled', 'pending', 'confirmed', 'Scheduled', 'Pending', 'Confirmed')
            AND patient_email IS NOT NULL
            AND patient_email != ''
        """
        cursor.execute(query, (tomorrow,))
        appointments = cursor.fetchall()
        
        sent_count = 0
        
        for appointment in appointments:
            try:
                # Send reminder email
                success, error_msg = send_appointment_reminder_email(
                    email=appointment['patient_email'],
                    patient_name=appointment['patient_name'],
                    appointment_date=appointment['appointment_date'],
                    appointment_time=appointment['appointment_time'],
                    appointment_type=appointment['appointment_type']
                )
                
                if success:
                    # Mark reminder as sent
                    cursor.execute(
                        "UPDATE appointments SET reminder_sent = TRUE WHERE id = %s",
                        (appointment['id'],)
                    )
                    sent_count += 1
            except Exception as e:
                print(f"Error sending reminder for appointment {appointment['id']}: {e}")
        
        if sent_count > 0:
            connection.commit()
            print(f"Sent {sent_count} appointment reminder email(s) for {tomorrow}")
        
        cursor.close()
        connection.close()
        
    except Exception as e:
        print(f"Error in check_and_send_appointment_reminders: {e}")
        import traceback
        traceback.print_exc()


# ==================== PATIENTS ENDPOINTS ====================

@app.route('/api/patients', methods=['POST'])
@token_required
def create_patient(current_user_id):
    """Create a new patient (requires authentication)"""
    try:
        data = request.get_json()
        
        # Validate required fields
        required_fields = ['patient_id', 'first_name', 'last_name']
        for field in required_fields:
            if not data.get(field):
                return jsonify({'message': f'{field} is required'}), 400
        
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor(dictionary=True)
        
        # Check if patient_id already exists
        cursor.execute("SELECT id FROM patients WHERE patient_id = %s", (data.get('patient_id'),))
        if cursor.fetchone():
            cursor.close()
            connection.close()
            return jsonify({'message': 'Patient ID already exists'}), 400
        
        # Get user role to set dentist_id if dentist
        cursor.execute("SELECT role FROM users WHERE id = %s", (current_user_id,))
        user = cursor.fetchone()
        dentist_id = current_user_id if user and user.get('role') == 'dentist' else None
        
        # Insert patient
        insert_query = """
        INSERT INTO patients (
            patient_id, first_name, last_name, email, phone,
            date_of_birth, gender, address, emergency_contact_name,
            emergency_contact_phone, insurance_provider, insurance_number,
            medical_history, allergies, notes, dentist_id
        ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        """
        
        cursor.execute(insert_query, (
            data.get('patient_id'),
            data.get('first_name'),
            data.get('last_name'),
            data.get('email', ''),
            data.get('phone', ''),
            data.get('date_of_birth') or None,
            data.get('gender', ''),
            data.get('address', ''),
            data.get('emergency_contact_name', ''),
            data.get('emergency_contact_phone', ''),
            data.get('insurance_provider', ''),
            data.get('insurance_number', ''),
            data.get('medical_history', ''),
            data.get('allergies', ''),
            data.get('notes', ''),
            dentist_id
        ))
        
        patient_id = cursor.lastrowid
        connection.commit()
        cursor.close()
        connection.close()
        
        return jsonify({
            'message': 'Patient created successfully',
            'patient_id': patient_id
        }), 201
        
    except Exception as e:
        print(f"Create patient error: {e}")
        return jsonify({'message': 'An error occurred while creating patient'}), 500


@app.route('/api/patients', methods=['GET'])
@token_required
def get_patients(current_user_id):
    """Get all patients (requires authentication)"""
    try:
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor(dictionary=True)
        
        # Get user role to filter by dentist_id if dentist
        cursor.execute("SELECT role FROM users WHERE id = %s", (current_user_id,))
        user = cursor.fetchone()
        user_role = user['role'] if user else None
        
        # Get query parameters
        search = request.args.get('search', '')
        
        # Check if dentist_id column exists
        try:
            cursor.execute("SHOW COLUMNS FROM patients LIKE 'dentist_id'")
            has_dentist_id = cursor.fetchone() is not None
        except:
            has_dentist_id = False
        
        # Build query with LEFT JOIN to get dentist information
        if has_dentist_id:
            query = """
                SELECT p.*, 
                       u.first_name as dentist_first_name, 
                       u.last_name as dentist_last_name,
                       u.email as dentist_email
                FROM patients p
                LEFT JOIN users u ON p.dentist_id = u.id
                WHERE 1=1
            """
        else:
            query = "SELECT * FROM patients WHERE 1=1"
        params = []
        
        # Filter by dentist_id if user is a dentist and column exists
        if user_role == 'dentist' and has_dentist_id:
            query += " AND p.dentist_id = %s"
            params.append(current_user_id)
        
        if search:
            if has_dentist_id:
                query += " AND (p.patient_id LIKE %s OR p.first_name LIKE %s OR p.last_name LIKE %s OR p.email LIKE %s OR p.phone LIKE %s)"
            else:
                query += " AND (patient_id LIKE %s OR first_name LIKE %s OR last_name LIKE %s OR email LIKE %s OR phone LIKE %s)"
            search_pattern = f"%{search}%"
            params.extend([search_pattern, search_pattern, search_pattern, search_pattern, search_pattern])
        
        if has_dentist_id:
            query += " ORDER BY p.last_name ASC, p.first_name ASC"
        else:
            query += " ORDER BY last_name ASC, first_name ASC"
        
        cursor.execute(query, params)
        patients = cursor.fetchall()
        
        # Format patients
        formatted_patients = []
        for patient in patients:
            dentist_name = None
            if has_dentist_id and patient.get('dentist_first_name') and patient.get('dentist_last_name'):
                dentist_name = f"Dr. {patient['dentist_first_name']} {patient['dentist_last_name']}"
            
            formatted_patients.append({
                'id': patient['id'],
                'patient_id': patient['patient_id'],
                'first_name': patient['first_name'],
                'middle_name': patient.get('middle_name') or '',
                'last_name': patient['last_name'],
                'full_name': f"{patient['first_name']} {patient.get('middle_name', '')} {patient['last_name']}".replace('  ', ' ').strip(),
                'email': patient['email'] or '',
                'phone': patient['phone'] or '',
                'date_of_birth': str(patient['date_of_birth']) if patient['date_of_birth'] else '',
                'gender': patient['gender'] or '',
                'dentist_id': patient.get('dentist_id'),
                'dentist_name': dentist_name,
                'address': patient['address'] or '',
                'emergency_contact_name': patient['emergency_contact_name'] or '',
                'emergency_contact_phone': patient['emergency_contact_phone'] or '',
                'insurance_provider': patient['insurance_provider'] or '',
                'insurance_number': patient['insurance_number'] or '',
                'medical_history': patient['medical_history'] or '',
                'allergies': patient['allergies'] or '',
                'notes': patient['notes'] or '',
                'created_at': str(patient['created_at'])
            })
        
        cursor.close()
        connection.close()
        
        return jsonify({
            'patients': formatted_patients,
            'count': len(formatted_patients)
        }), 200
        
    except Exception as e:
        print(f"Get patients error: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'message': f'An error occurred while fetching patients: {str(e)}'}), 500


@app.route('/api/patients/<int:patient_id>', methods=['GET'])
@token_required
def get_patient(current_user_id, patient_id):
    """Get a single patient by ID (requires authentication)"""
    try:
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor(dictionary=True)
        
        # Check if dentist_id column exists and join with users table
        try:
            cursor.execute("SHOW COLUMNS FROM patients LIKE 'dentist_id'")
            has_dentist_id = cursor.fetchone() is not None
        except:
            has_dentist_id = False
        
        if has_dentist_id:
            cursor.execute("""
                SELECT p.*, 
                       u.first_name as dentist_first_name, 
                       u.last_name as dentist_last_name
                FROM patients p
                LEFT JOIN users u ON p.dentist_id = u.id
                WHERE p.id = %s
            """, (patient_id,))
        else:
            cursor.execute("SELECT * FROM patients WHERE id = %s", (patient_id,))
        patient = cursor.fetchone()
        
        cursor.close()
        connection.close()
        
        if not patient:
            return jsonify({'message': 'Patient not found'}), 404
        
        # Get dentist name if available
        dentist_name = None
        if has_dentist_id and patient.get('dentist_first_name') and patient.get('dentist_last_name'):
            dentist_name = f"Dr. {patient['dentist_first_name']} {patient['dentist_last_name']}"
        
        formatted_patient = {
            'id': patient['id'],
            'patient_id': patient['patient_id'],
            'first_name': patient['first_name'],
            'last_name': patient['last_name'],
            'email': patient['email'] or '',
            'phone': patient['phone'] or '',
            'date_of_birth': str(patient['date_of_birth']) if patient['date_of_birth'] else '',
            'gender': patient['gender'] or '',
            'address': patient['address'] or '',
            'emergency_contact_name': patient['emergency_contact_name'] or '',
            'emergency_contact_phone': patient['emergency_contact_phone'] or '',
            'insurance_provider': patient['insurance_provider'] or '',
            'insurance_number': patient['insurance_number'] or '',
            'medical_history': patient['medical_history'] or '',
            'allergies': patient['allergies'] or '',
            'notes': patient['notes'] or '',
            'dentist_id': patient.get('dentist_id'),
            'dentist_name': dentist_name
        }
        
        return jsonify({'patient': formatted_patient}), 200
        
    except Exception as e:
        print(f"Get patient error: {e}")
        return jsonify({'message': 'An error occurred while fetching patient'}), 500


@app.route('/api/patients/<int:patient_id>', methods=['PUT'])
@token_required
def update_patient(current_user_id, patient_id):
    """Update a patient (requires authentication)"""
    try:
        data = request.get_json()
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor(dictionary=True)
        
        # Get user role to filter by dentist_id if dentist
        cursor.execute("SELECT role FROM users WHERE id = %s", (current_user_id,))
        user = cursor.fetchone()
        user_role = user['role'] if user else None
        
        # Check if patient exists and belongs to dentist if dentist
        if user_role == 'dentist':
            cursor.execute("SELECT * FROM patients WHERE id = %s AND dentist_id = %s", (patient_id, current_user_id))
        else:
            cursor.execute("SELECT * FROM patients WHERE id = %s", (patient_id,))
        patient = cursor.fetchone()
        
        if not patient:
            cursor.close()
            connection.close()
            return jsonify({'message': 'Patient not found'}), 404
        
        # Check if patient_id is being changed and if it conflicts
        if 'patient_id' in data and data['patient_id'] != patient['patient_id']:
            cursor.execute("SELECT id FROM patients WHERE patient_id = %s", (data['patient_id'],))
            if cursor.fetchone():
                cursor.close()
                connection.close()
                return jsonify({'message': 'Patient ID already exists'}), 400
        
        # Build update query dynamically
        update_fields = []
        update_values = []
        
        allowed_fields = ['patient_id', 'first_name', 'last_name', 'email', 'phone',
                         'date_of_birth', 'gender', 'address', 'emergency_contact_name',
                         'emergency_contact_phone', 'insurance_provider', 'insurance_number',
                         'medical_history', 'allergies', 'notes']
        
        for field in allowed_fields:
            if field in data:
                if field == 'date_of_birth' and not data[field]:
                    update_fields.append(f"{field} = %s")
                    update_values.append(None)
                else:
                    update_fields.append(f"{field} = %s")
                    update_values.append(data[field])
        
        if not update_fields:
            cursor.close()
            connection.close()
            return jsonify({'message': 'No valid fields to update'}), 400
        
        update_query = f"UPDATE patients SET {', '.join(update_fields)} WHERE id = %s"
        if user_role == 'dentist':
            update_query += " AND dentist_id = %s"
            update_values.append(current_user_id)
        update_values.append(patient_id)
        
        cursor.execute(update_query, update_values)
        connection.commit()
        cursor.close()
        connection.close()
        
        return jsonify({'message': 'Patient updated successfully'}), 200
        
    except Exception as e:
        print(f"Update patient error: {e}")
        return jsonify({'message': 'An error occurred while updating patient'}), 500


@app.route('/api/patients/<int:patient_id>', methods=['DELETE'])
@token_required
def delete_patient(current_user_id, patient_id):
    """Delete a patient (requires authentication)"""
    try:
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor()
        
        # Get user role to filter by dentist_id if dentist
        cursor.execute("SELECT role FROM users WHERE id = %s", (current_user_id,))
        user = cursor.fetchone()
        user_role = user[0] if user else None
        
        # Check if patient exists and belongs to dentist if dentist
        if user_role == 'dentist':
            cursor.execute("SELECT id FROM patients WHERE id = %s AND dentist_id = %s", (patient_id, current_user_id))
        else:
            cursor.execute("SELECT id FROM patients WHERE id = %s", (patient_id,))
        if not cursor.fetchone():
            cursor.close()
            connection.close()
            return jsonify({'message': 'Patient not found'}), 404
        
        # Delete patient
        if user_role == 'dentist':
            cursor.execute("DELETE FROM patients WHERE id = %s AND dentist_id = %s", (patient_id, current_user_id))
        else:
            cursor.execute("DELETE FROM patients WHERE id = %s", (patient_id,))
        connection.commit()
        cursor.close()
        connection.close()
        
        return jsonify({'message': 'Patient deleted successfully'}), 200
        
    except Exception as e:
        print(f"Delete patient error: {e}")
        return jsonify({'message': 'An error occurred while deleting patient'}), 500


# ==================== INVOICES ENDPOINTS ====================

def generate_invoice_number():
    """Generate a unique invoice number"""
    import datetime
    prefix = "INV"
    date_str = datetime.datetime.now().strftime("%Y%m%d")
    random_suffix = str(datetime.datetime.now().microsecond)[:4]
    return f"{prefix}-{date_str}-{random_suffix}"


@app.route('/api/invoices', methods=['POST'])
@token_required
def create_invoice(current_user_id):
    """Create a new invoice (requires authentication)"""
    try:
        data = request.get_json()
        
        # Validate required fields
        required_fields = ['patient_id', 'invoice_date', 'due_date', 'subtotal', 'total_amount']
        for field in required_fields:
            if field not in data:
                return jsonify({'message': f'{field} is required'}), 400
        
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor()
        
        # Generate invoice number
        invoice_number = data.get('invoice_number') or generate_invoice_number()
        
        # Check if invoice number already exists
        cursor.execute("SELECT id FROM invoices WHERE invoice_number = %s", (invoice_number,))
        if cursor.fetchone():
            invoice_number = generate_invoice_number()  # Regenerate if exists
        
        # Calculate balance due
        total_amount = float(data.get('total_amount', 0))
        amount_paid = float(data.get('amount_paid', 0))
        balance_due = total_amount - amount_paid
        
        # Determine status based on payment
        if balance_due <= 0:
            status = 'paid'
        elif data.get('status'):
            status = data.get('status')
        else:
            status = 'pending'
        
        # Insert invoice
        insert_query = """
        INSERT INTO invoices (
            invoice_number, patient_id, appointment_id, invoice_date, due_date,
            status, subtotal, tax_rate, tax_amount, discount, total_amount,
            amount_paid, balance_due, payment_method, payment_date, payment_notes,
            description, items, created_by
        ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        """
        
        import json
        items_json = json.dumps(data.get('items', [])) if data.get('items') else None
        
        cursor.execute(insert_query, (
            invoice_number,
            data.get('patient_id'),
            data.get('appointment_id'),
            data.get('invoice_date'),
            data.get('due_date'),
            status,
            float(data.get('subtotal', 0)),
            float(data.get('tax_rate', 0)),
            float(data.get('tax_amount', 0)),
            float(data.get('discount', 0)),
            total_amount,
            amount_paid,
            balance_due,
            data.get('payment_method'),
            data.get('payment_date'),
            data.get('payment_notes', ''),
            data.get('description', ''),
            items_json,
            current_user_id
        ))
        
        invoice_id = cursor.lastrowid
        connection.commit()
        cursor.close()
        connection.close()
        
        return jsonify({
            'message': 'Invoice created successfully',
            'invoice_id': invoice_id,
            'invoice_number': invoice_number
        }), 201
        
    except Exception as e:
        print(f"Create invoice error: {e}")
        return jsonify({'message': 'An error occurred while creating invoice'}), 500


@app.route('/api/invoices', methods=['GET'])
@token_required
def get_invoices(current_user_id):
    """Get all invoices (requires authentication)"""
    try:
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor(dictionary=True)
        
        # Get user role to filter by created_by if dentist
        cursor.execute("SELECT role FROM users WHERE id = %s", (current_user_id,))
        user = cursor.fetchone()
        user_role = user['role'] if user else None
        
        # Get query parameters
        patient_id = request.args.get('patient_id', '')
        status = request.args.get('status', '')
        
        # Build query
        query = "SELECT * FROM invoices WHERE 1=1"
        params = []
        
        # Filter by created_by if user is a dentist
        if user_role == 'dentist':
            query += " AND created_by = %s"
            params.append(current_user_id)
        
        if patient_id:
            query += " AND patient_id = %s"
            params.append(patient_id)
        
        if status:
            query += " AND status = %s"
            params.append(status)
        
        query += " ORDER BY invoice_date DESC, created_at DESC"
        
        cursor.execute(query, params)
        invoices = cursor.fetchall()
        
        # Format invoices
        formatted_invoices = []
        import json
        for invoice in invoices:
            items = []
            if invoice.get('items'):
                try:
                    items = json.loads(invoice['items']) if isinstance(invoice['items'], str) else invoice['items']
                except:
                    items = []
            
            formatted_invoices.append({
                'id': invoice['id'],
                'invoice_number': invoice['invoice_number'],
                'patient_id': invoice['patient_id'],
                'appointment_id': invoice['appointment_id'],
                'invoice_date': str(invoice['invoice_date']),
                'due_date': str(invoice['due_date']),
                'status': invoice['status'],
                'subtotal': float(invoice['subtotal']),
                'tax_rate': float(invoice['tax_rate']),
                'tax_amount': float(invoice['tax_amount']),
                'discount': float(invoice['discount']),
                'total_amount': float(invoice['total_amount']),
                'amount_paid': float(invoice['amount_paid']),
                'balance_due': float(invoice['balance_due']),
                'payment_method': invoice['payment_method'] or '',
                'payment_date': str(invoice['payment_date']) if invoice['payment_date'] else None,
                'payment_notes': invoice['payment_notes'] or '',
                'description': invoice['description'] or '',
                'items': items,
                'created_at': str(invoice['created_at'])
            })
        
        cursor.close()
        connection.close()
        
        return jsonify({
            'invoices': formatted_invoices,
            'count': len(formatted_invoices)
        }), 200
        
    except Exception as e:
        print(f"Get invoices error: {e}")
        return jsonify({'message': 'An error occurred while fetching invoices'}), 500


@app.route('/api/invoices/<int:invoice_id>', methods=['GET'])
@token_required
def get_invoice(current_user_id, invoice_id):
    """Get a single invoice by ID (requires authentication)"""
    try:
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor(dictionary=True)
        
        # Get user role to filter by created_by if dentist
        cursor.execute("SELECT role FROM users WHERE id = %s", (current_user_id,))
        user = cursor.fetchone()
        user_role = user['role'] if user else None
        
        # Check if invoice exists and belongs to dentist if dentist
        if user_role == 'dentist':
            cursor.execute("SELECT * FROM invoices WHERE id = %s AND created_by = %s", (invoice_id, current_user_id))
        else:
            cursor.execute("SELECT * FROM invoices WHERE id = %s", (invoice_id,))
        invoice = cursor.fetchone()
        
        cursor.close()
        connection.close()
        
        if not invoice:
            return jsonify({'message': 'Invoice not found'}), 404
        
        import json
        items = []
        if invoice.get('items'):
            try:
                items = json.loads(invoice['items']) if isinstance(invoice['items'], str) else invoice['items']
            except:
                items = []
        
        formatted_invoice = {
            'id': invoice['id'],
            'invoice_number': invoice['invoice_number'],
            'patient_id': invoice['patient_id'],
            'appointment_id': invoice['appointment_id'],
            'invoice_date': str(invoice['invoice_date']),
            'due_date': str(invoice['due_date']),
            'status': invoice['status'],
            'subtotal': float(invoice['subtotal']),
            'tax_rate': float(invoice['tax_rate']),
            'tax_amount': float(invoice['tax_amount']),
            'discount': float(invoice['discount']),
            'total_amount': float(invoice['total_amount']),
            'amount_paid': float(invoice['amount_paid']),
            'balance_due': float(invoice['balance_due']),
            'payment_method': invoice['payment_method'] or '',
            'payment_date': str(invoice['payment_date']) if invoice['payment_date'] else None,
            'payment_notes': invoice['payment_notes'] or '',
            'description': invoice['description'] or '',
            'items': items,
            'created_at': str(invoice['created_at'])
        }
        
        return jsonify({'invoice': formatted_invoice}), 200
        
    except Exception as e:
        print(f"Get invoice error: {e}")
        return jsonify({'message': 'An error occurred while fetching invoice'}), 500


@app.route('/api/invoices/<int:invoice_id>', methods=['PUT'])
@token_required
def update_invoice(current_user_id, invoice_id):
    """Update an invoice (requires authentication)"""
    try:
        data = request.get_json()
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor(dictionary=True)
        
        # Get user role to filter by created_by if dentist
        cursor.execute("SELECT role FROM users WHERE id = %s", (current_user_id,))
        user = cursor.fetchone()
        user_role = user['role'] if user else None
        
        # Check if invoice exists and belongs to dentist if dentist
        if user_role == 'dentist':
            cursor.execute("SELECT * FROM invoices WHERE id = %s AND created_by = %s", (invoice_id, current_user_id))
        else:
            cursor.execute("SELECT * FROM invoices WHERE id = %s", (invoice_id,))
        invoice = cursor.fetchone()
        
        if not invoice:
            cursor.close()
            connection.close()
            return jsonify({'message': 'Invoice not found'}), 404
        
        # Build update query dynamically
        update_fields = []
        update_values = []
        
        allowed_fields = ['patient_id', 'appointment_id', 'invoice_date', 'due_date', 'status',
                         'subtotal', 'tax_rate', 'tax_amount', 'discount', 'total_amount',
                         'amount_paid', 'payment_method', 'payment_date', 'payment_notes',
                         'description', 'items']
        
        for field in allowed_fields:
            if field in data:
                if field == 'items':
                    import json
                    update_fields.append(f"{field} = %s")
                    update_values.append(json.dumps(data[field]) if data[field] else None)
                else:
                    update_fields.append(f"{field} = %s")
                    update_values.append(data[field])
        
        # Recalculate balance_due if total_amount or amount_paid changed
        if 'total_amount' in data or 'amount_paid' in data:
            total_amount = float(data.get('total_amount', invoice['total_amount']))
            amount_paid = float(data.get('amount_paid', invoice['amount_paid']))
            balance_due = total_amount - amount_paid
            update_fields.append("balance_due = %s")
            update_values.append(balance_due)
            
            # Update status if fully paid
            if balance_due <= 0 and 'status' not in data:
                update_fields.append("status = %s")
                update_values.append('paid')
        
        if not update_fields:
            cursor.close()
            connection.close()
            return jsonify({'message': 'No valid fields to update'}), 400
        
        update_query = f"UPDATE invoices SET {', '.join(update_fields)} WHERE id = %s"
        if user_role == 'dentist':
            update_query += " AND created_by = %s"
            update_values.append(current_user_id)
        update_values.append(invoice_id)
        
        cursor.execute(update_query, update_values)
        connection.commit()
        cursor.close()
        connection.close()
        
        return jsonify({'message': 'Invoice updated successfully'}), 200
        
    except Exception as e:
        print(f"Update invoice error: {e}")
        return jsonify({'message': 'An error occurred while updating invoice'}), 500


@app.route('/api/invoices/<int:invoice_id>', methods=['DELETE'])
@token_required
def delete_invoice(current_user_id, invoice_id):
    """Delete an invoice (requires authentication)"""
    try:
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor()
        
        # Get user role to filter by created_by if dentist
        cursor.execute("SELECT role FROM users WHERE id = %s", (current_user_id,))
        user = cursor.fetchone()
        user_role = user[0] if user else None
        
        # Check if invoice exists and belongs to dentist if dentist
        if user_role == 'dentist':
            cursor.execute("SELECT id FROM invoices WHERE id = %s AND created_by = %s", (invoice_id, current_user_id))
        else:
            cursor.execute("SELECT id FROM invoices WHERE id = %s", (invoice_id,))
        if not cursor.fetchone():
            cursor.close()
            connection.close()
            return jsonify({'message': 'Invoice not found'}), 404
        
        # Delete invoice
        if user_role == 'dentist':
            cursor.execute("DELETE FROM invoices WHERE id = %s AND created_by = %s", (invoice_id, current_user_id))
        else:
            cursor.execute("DELETE FROM invoices WHERE id = %s", (invoice_id,))
        connection.commit()
        cursor.close()
        connection.close()
        
        return jsonify({'message': 'Invoice deleted successfully'}), 200
        
    except Exception as e:
        print(f"Delete invoice error: {e}")
        return jsonify({'message': 'An error occurred while deleting invoice'}), 500


@app.route('/api/invoices/<int:invoice_id>/payment', methods=['POST'])
@token_required
def record_payment(current_user_id, invoice_id):
    """Record a payment for an invoice (requires authentication)"""
    try:
        data = request.get_json()
        
        if 'amount_paid' not in data:
            return jsonify({'message': 'amount_paid is required'}), 400
        
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor(dictionary=True)
        
        # Get current invoice
        cursor.execute("SELECT * FROM invoices WHERE id = %s", (invoice_id,))
        invoice = cursor.fetchone()
        
        if not invoice:
            cursor.close()
            connection.close()
            return jsonify({'message': 'Invoice not found'}), 404
        
        # Calculate new amounts
        current_amount_paid = float(invoice['amount_paid'])
        new_payment = float(data['amount_paid'])
        total_amount_paid = current_amount_paid + new_payment
        total_amount = float(invoice['total_amount'])
        balance_due = total_amount - total_amount_paid
        
        # Update status
        if balance_due <= 0:
            status = 'paid'
        elif total_amount_paid > 0:
            status = 'partial'
        else:
            status = invoice['status']
        
        # Update invoice
        update_query = """
        UPDATE invoices SET
            amount_paid = %s,
            balance_due = %s,
            status = %s,
            payment_method = %s,
            payment_date = %s,
            payment_notes = %s
        WHERE id = %s
        """
        
        cursor.execute(update_query, (
            total_amount_paid,
            balance_due,
            status,
            data.get('payment_method', invoice['payment_method']),
            data.get('payment_date', invoice['payment_date']),
            data.get('payment_notes', invoice['payment_notes'] or ''),
            invoice_id
        ))
        
        connection.commit()
        cursor.close()
        connection.close()
        
        return jsonify({
            'message': 'Payment recorded successfully',
            'balance_due': balance_due,
            'status': status
        }), 200
        
    except Exception as e:
        print(f"Record payment error: {e}")
        return jsonify({'message': 'An error occurred while recording payment'}), 500


# ==================== DASHBOARD ENDPOINTS ====================

@app.route('/api/dashboard/stats', methods=['GET'])
@token_required
def get_dashboard_stats(current_user_id):
    """Get dashboard statistics (requires authentication)"""
    try:
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor(dictionary=True)
        from datetime import datetime, date
        
        today = date.today()
        today_str = today.strftime('%Y-%m-%d')
        
        # Get user role to filter by dentist_id if dentist
        cursor.execute("SELECT role FROM users WHERE id = %s", (current_user_id,))
        user = cursor.fetchone()
        user_role = user['role'] if user else None
        
        # Build base query filters for dentist
        # Dentists can see appointments assigned to them OR unassigned appointments (dentist_id IS NULL)
        dentist_filter = ""
        dentist_params = []
        if user_role == 'dentist':
            dentist_filter = " AND (dentist_id = %s OR dentist_id IS NULL)"
            dentist_params = [current_user_id]
        
        # Get today's appointments count (excluding completed appointments)
        cursor.execute(f"""
            SELECT COUNT(*) as count 
            FROM appointments 
            WHERE appointment_date = %s 
            AND status != 'completed'{dentist_filter}
        """, [today_str] + dentist_params)
        today_appointments_count = cursor.fetchone()['count']
        
        # Get total patients count
        if user_role == 'dentist':
            cursor.execute("SELECT COUNT(*) as count FROM patients WHERE dentist_id = %s", (current_user_id,))
        else:
            cursor.execute("SELECT COUNT(*) as count FROM patients")
        total_patients_count = cursor.fetchone()['count']
        
        # Get pending appointments count
        cursor.execute(f"""
            SELECT COUNT(*) as count 
            FROM appointments 
            WHERE status = 'pending'{dentist_filter}
        """, dentist_params if dentist_filter else [])
        pending_appointments_count = cursor.fetchone()['count']
        
        # Get revenue for current month (MTD - Month To Date)
        current_month_start = today.replace(day=1).strftime('%Y-%m-%d')
        if user_role == 'dentist':
            cursor.execute("""
                SELECT COALESCE(SUM(total_amount), 0) as revenue 
                FROM invoices 
                WHERE invoice_date >= %s AND created_by = %s
            """, (current_month_start, current_user_id))
        else:
            cursor.execute("""
                SELECT COALESCE(SUM(total_amount), 0) as revenue 
                FROM invoices 
                WHERE invoice_date >= %s
            """, (current_month_start,))
        revenue_result = cursor.fetchone()
        revenue_mtd = float(revenue_result['revenue']) if revenue_result['revenue'] else 0.0
        
        # Get previous month revenue for comparison
        try:
            from dateutil.relativedelta import relativedelta
            prev_month_start = (today.replace(day=1) - relativedelta(months=1)).strftime('%Y-%m-%d')
            prev_month_end = (today.replace(day=1) - relativedelta(days=1)).strftime('%Y-%m-%d')
        except ImportError:
            # Fallback if dateutil is not available
            from datetime import timedelta
            prev_month_start = (today.replace(day=1) - timedelta(days=32)).replace(day=1).strftime('%Y-%m-%d')
            prev_month_end = (today.replace(day=1) - timedelta(days=1)).strftime('%Y-%m-%d')
        cursor.execute("""
            SELECT COALESCE(SUM(total_amount), 0) as revenue 
            FROM invoices 
            WHERE invoice_date >= %s AND invoice_date <= %s
        """, (prev_month_start, prev_month_end))
        prev_revenue_result = cursor.fetchone()
        prev_revenue = float(prev_revenue_result['revenue']) if prev_revenue_result['revenue'] else 0.0
        
        # Calculate revenue change percentage
        revenue_change = 0
        if prev_revenue > 0:
            revenue_change = ((revenue_mtd - prev_revenue) / prev_revenue) * 100
        
        # Get today's appointments yesterday count for comparison
        try:
            from dateutil.relativedelta import relativedelta
            yesterday = (datetime.now() - relativedelta(days=1)).date().strftime('%Y-%m-%d')
        except ImportError:
            from datetime import timedelta
            yesterday = (datetime.now() - timedelta(days=1)).date().strftime('%Y-%m-%d')
        cursor.execute("""
            SELECT COUNT(*) as count 
            FROM appointments 
            WHERE appointment_date = %s
        """, (yesterday,))
        yesterday_appointments_count = cursor.fetchone()['count']
        appointments_change = today_appointments_count - yesterday_appointments_count
        
        # Get patients added this week
        try:
            from dateutil.relativedelta import relativedelta
            week_ago = (datetime.now() - relativedelta(days=7)).date().strftime('%Y-%m-%d')
        except ImportError:
            from datetime import timedelta
            week_ago = (datetime.now() - timedelta(days=7)).date().strftime('%Y-%m-%d')
        cursor.execute("""
            SELECT COUNT(*) as count 
            FROM patients 
            WHERE created_at >= %s
        """, (week_ago,))
        patients_this_week = cursor.fetchone()['count']
        
        cursor.close()
        connection.close()
        
        return jsonify({
            'today_appointments': today_appointments_count,
            'total_patients': total_patients_count,
            'pending_appointments': pending_appointments_count,
            'revenue_mtd': revenue_mtd,
            'revenue_change': revenue_change,
            'appointments_change': appointments_change,
            'patients_this_week': patients_this_week
        }), 200
        
    except Exception as e:
        print(f"Get dashboard stats error: {e}")
        return jsonify({'message': 'An error occurred while fetching dashboard stats'}), 500


@app.route('/api/dashboard/today-appointments', methods=['GET'])
@token_required
def get_today_appointments(current_user_id):
    """Get today's appointments (requires authentication)"""
    try:
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor(dictionary=True)
        from datetime import date
        
        today = date.today().strftime('%Y-%m-%d')
        
        # Get user role to filter by dentist_id if dentist
        cursor.execute("SELECT role FROM users WHERE id = %s", (current_user_id,))
        user = cursor.fetchone()
        user_role = user['role'] if user else None
        
        # Build query - Dentists can see appointments assigned to them OR unassigned appointments
        # Exclude completed appointments since they're already done
        if user_role == 'dentist':
            cursor.execute("""
                SELECT * FROM appointments 
                WHERE appointment_date = %s 
                AND status != 'completed'
                AND (dentist_id = %s OR dentist_id IS NULL)
                ORDER BY appointment_time ASC
            """, (today, current_user_id))
        else:
            cursor.execute("""
                SELECT * FROM appointments 
                WHERE appointment_date = %s 
                AND status != 'completed'
                ORDER BY appointment_time ASC
            """, (today,))
        appointments = cursor.fetchall()
        
        # Format appointments
        formatted_appointments = []
        for apt in appointments:
            # Format time
            time_str = str(apt['appointment_time'])
            if len(time_str) == 8:  # HH:MM:SS format
                hour, minute = time_str.split(':')[:2]
                hour_int = int(hour)
                period = 'AM' if hour_int < 12 else 'PM'
                if hour_int == 0:
                    hour_int = 12
                elif hour_int > 12:
                    hour_int -= 12
                formatted_time = f"{hour_int}:{minute} {period}"
            else:
                formatted_time = time_str
            
            formatted_appointments.append({
                'id': apt['id'],
                'time': formatted_time,
                'patient': apt['patient_name'],
                'type': apt['appointment_type'],
                'duration': f"{apt['duration']} min",
                'status': apt['status'],
                'isOnline': bool(apt['is_online']),
                'patient_email': apt['patient_email'],
                'patient_phone': apt['patient_phone'] or '',
                'patient_id': apt['patient_id'] or ''
            })
        
        cursor.close()
        connection.close()
        
        return jsonify({
            'appointments': formatted_appointments,
            'count': len(formatted_appointments)
        }), 200
        
    except Exception as e:
        print(f"Get today appointments error: {e}")
        return jsonify({'message': 'An error occurred while fetching today appointments'}), 500


# ==================== MEDICAL RECORDS ENDPOINTS ====================

@app.route('/api/medical-records', methods=['POST'])
@token_required
def create_medical_record(current_user_id):
    """Create a new medical record (requires authentication)"""
    try:
        data = request.get_json()
        
        # Validate required fields
        required_fields = ['patient_id', 'record_date', 'treatment_type']
        for field in required_fields:
            if not data.get(field):
                return jsonify({'message': f'{field} is required'}), 400
        
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor()
        
        # Get user info for doctor_name
        cursor.execute("SELECT first_name, last_name, role FROM users WHERE id = %s", (current_user_id,))
        user = cursor.fetchone()
        doctor_name = f"{user[0]} {user[1]}" if user else "Unknown"
        
        # Insert medical record
        insert_query = """
        INSERT INTO medical_records (
            patient_id, record_date, treatment_type, diagnosis,
            treatment_details, prescriptions, procedures, notes,
            doctor_name, created_by
        ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        """
        
        cursor.execute(insert_query, (
            data.get('patient_id'),
            data.get('record_date'),
            data.get('treatment_type'),
            data.get('diagnosis', ''),
            data.get('treatment_details', ''),
            data.get('prescriptions', ''),
            data.get('procedures', ''),
            data.get('notes', ''),
            data.get('doctor_name', doctor_name),
            current_user_id
        ))
        
        record_id = cursor.lastrowid
        connection.commit()
        cursor.close()
        connection.close()
        
        return jsonify({
            'message': 'Medical record created successfully',
            'record_id': record_id
        }), 201
        
    except Exception as e:
        print(f"Create medical record error: {e}")
        return jsonify({'message': 'An error occurred while creating medical record'}), 500


@app.route('/api/medical-records', methods=['GET'])
@token_required
def get_medical_records(current_user_id):
    """Get all medical records (requires authentication)"""
    try:
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor(dictionary=True)
        
        # Get user role to filter by created_by if dentist
        cursor.execute("SELECT role FROM users WHERE id = %s", (current_user_id,))
        user = cursor.fetchone()
        user_role = user['role'] if user else None
        
        # Get query parameters
        patient_id = request.args.get('patient_id', '')
        
        # Build query
        query = "SELECT * FROM medical_records WHERE 1=1"
        params = []
        
        # Filter by created_by if user is a dentist
        if user_role == 'dentist':
            query += " AND created_by = %s"
            params.append(current_user_id)
        
        if patient_id:
            query += " AND patient_id = %s"
            params.append(patient_id)
        
        query += " ORDER BY record_date DESC, created_at DESC"
        
        cursor.execute(query, params)
        records = cursor.fetchall()
        
        # Format records
        formatted_records = []
        for record in records:
            formatted_records.append({
                'id': record['id'],
                'patient_id': record['patient_id'],
                'record_date': str(record['record_date']),
                'treatment_type': record['treatment_type'],
                'diagnosis': record['diagnosis'] or '',
                'treatment_details': record['treatment_details'] or '',
                'prescriptions': record['prescriptions'] or '',
                'procedures': record['procedures'] or '',
                'notes': record['notes'] or '',
                'doctor_name': record['doctor_name'] or '',
                'created_at': str(record['created_at'])
            })
        
        cursor.close()
        connection.close()
        
        return jsonify({
            'records': formatted_records,
            'count': len(formatted_records)
        }), 200
        
    except Exception as e:
        print(f"Get medical records error: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'message': f'An error occurred while fetching medical records: {str(e)}'}), 500


@app.route('/api/medical-records/<int:record_id>', methods=['GET'])
@token_required
def get_medical_record(current_user_id, record_id):
    """Get a single medical record by ID (requires authentication)"""
    try:
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor(dictionary=True)
        
        # Get user role to filter by created_by if dentist
        cursor.execute("SELECT role FROM users WHERE id = %s", (current_user_id,))
        user = cursor.fetchone()
        user_role = user['role'] if user else None
        
        # Build query with dentist filter
        if user_role == 'dentist':
            cursor.execute("SELECT * FROM medical_records WHERE id = %s AND created_by = %s", (record_id, current_user_id))
        else:
            cursor.execute("SELECT * FROM medical_records WHERE id = %s", (record_id,))
        record = cursor.fetchone()
        
        cursor.close()
        connection.close()
        
        if not record:
            return jsonify({'message': 'Medical record not found'}), 404
        
        formatted_record = {
            'id': record['id'],
            'patient_id': record['patient_id'],
            'record_date': str(record['record_date']),
            'treatment_type': record['treatment_type'],
            'diagnosis': record['diagnosis'] or '',
            'treatment_details': record['treatment_details'] or '',
            'prescriptions': record['prescriptions'] or '',
            'procedures': record['procedures'] or '',
            'notes': record['notes'] or '',
            'doctor_name': record['doctor_name'] or '',
            'created_at': str(record['created_at'])
        }
        
        return jsonify({'record': formatted_record}), 200
        
    except Exception as e:
        print(f"Get medical record error: {e}")
        return jsonify({'message': 'An error occurred while fetching medical record'}), 500


@app.route('/api/medical-records/<int:record_id>', methods=['PUT'])
@token_required
def update_medical_record(current_user_id, record_id):
    """Update a medical record (requires authentication)"""
    try:
        data = request.get_json()
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor(dictionary=True)
        
        # Get user role to filter by created_by if dentist
        cursor.execute("SELECT role FROM users WHERE id = %s", (current_user_id,))
        user = cursor.fetchone()
        user_role = user['role'] if user else None
        
        # Check if record exists and belongs to dentist if dentist
        if user_role == 'dentist':
            cursor.execute("SELECT * FROM medical_records WHERE id = %s AND created_by = %s", (record_id, current_user_id))
        else:
            cursor.execute("SELECT * FROM medical_records WHERE id = %s", (record_id,))
        record = cursor.fetchone()
        
        if not record:
            cursor.close()
            connection.close()
            return jsonify({'message': 'Medical record not found'}), 404
        
        # Build update query dynamically
        update_fields = []
        update_values = []
        
        allowed_fields = ['patient_id', 'record_date', 'treatment_type', 'diagnosis',
                         'treatment_details', 'prescriptions', 'procedures', 'notes', 'doctor_name']
        
        for field in allowed_fields:
            if field in data:
                update_fields.append(f"{field} = %s")
                update_values.append(data[field])
        
        if not update_fields:
            cursor.close()
            connection.close()
            return jsonify({'message': 'No valid fields to update'}), 400
        
        update_query = f"UPDATE medical_records SET {', '.join(update_fields)} WHERE id = %s"
        if user_role == 'dentist':
            update_query += " AND created_by = %s"
            update_values.append(current_user_id)
        update_values.append(record_id)
        
        cursor.execute(update_query, update_values)
        connection.commit()
        cursor.close()
        connection.close()
        
        return jsonify({'message': 'Medical record updated successfully'}), 200
        
    except Exception as e:
        print(f"Update medical record error: {e}")
        return jsonify({'message': 'An error occurred while updating medical record'}), 500


@app.route('/api/medical-records/<int:record_id>', methods=['DELETE'])
@token_required
def delete_medical_record(current_user_id, record_id):
    """Delete a medical record (requires authentication)"""
    try:
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor()
        
        # Get user role to filter by created_by if dentist
        cursor.execute("SELECT role FROM users WHERE id = %s", (current_user_id,))
        user = cursor.fetchone()
        user_role = user[0] if user else None
        
        # Check if record exists and belongs to dentist if dentist
        if user_role == 'dentist':
            cursor.execute("SELECT id FROM medical_records WHERE id = %s AND created_by = %s", (record_id, current_user_id))
        else:
            cursor.execute("SELECT id FROM medical_records WHERE id = %s", (record_id,))
        if not cursor.fetchone():
            cursor.close()
            connection.close()
            return jsonify({'message': 'Medical record not found'}), 404
        
        # Delete record
        if user_role == 'dentist':
            cursor.execute("DELETE FROM medical_records WHERE id = %s AND created_by = %s", (record_id, current_user_id))
        else:
            cursor.execute("DELETE FROM medical_records WHERE id = %s", (record_id,))
        connection.commit()
        cursor.close()
        connection.close()
        
        return jsonify({'message': 'Medical record deleted successfully'}), 200
        
    except Exception as e:
        print(f"Delete medical record error: {e}")
        return jsonify({'message': 'An error occurred while deleting medical record'}), 500


# ==================== USER MANAGEMENT ENDPOINTS ====================

@app.route('/api/users', methods=['GET'])
@token_required
@admin_required
def get_users(current_user_id):
    """Get all users (admin only)"""
    try:
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor(dictionary=True)
        
        # Get query parameters
        role_filter = request.args.get('role', '')
        approval_status_filter = request.args.get('approval_status', '')
        search = request.args.get('search', '')
        
        # Build query
        query = "SELECT id, email, first_name, last_name, role, approval_status, created_at, updated_at FROM users WHERE 1=1"
        params = []
        
        if role_filter:
            query += " AND role = %s"
            params.append(role_filter)
        
        if approval_status_filter:
            query += " AND approval_status = %s"
            params.append(approval_status_filter)
        
        if search:
            query += " AND (email LIKE %s OR first_name LIKE %s OR last_name LIKE %s)"
            search_pattern = f"%{search}%"
            params.extend([search_pattern, search_pattern, search_pattern])
        
        query += " ORDER BY created_at DESC"
        
        cursor.execute(query, params)
        users = cursor.fetchall()
        
        # Format users (exclude password_hash)
        formatted_users = []
        for user in users:
            formatted_users.append({
                'id': user['id'],
                'email': user['email'],
                'first_name': user['first_name'],
                'last_name': user['last_name'],
                'role': user['role'],
                'approval_status': user.get('approval_status', 'approved'),
                'created_at': str(user['created_at']),
                'updated_at': str(user['updated_at'])
            })
        
        cursor.close()
        connection.close()
        
        return jsonify({
            'users': formatted_users,
            'count': len(formatted_users)
        }), 200
        
    except Exception as e:
        print(f"Get users error: {e}")
        return jsonify({'message': 'An error occurred while fetching users'}), 500


@app.route('/api/users', methods=['POST'])
@token_required
@admin_required
def create_user(current_user_id):
    """Create a new user (admin only)"""
    try:
        data = request.get_json()
        
        # Validate required fields
        required_fields = ['email', 'password', 'first_name', 'last_name', 'role']
        for field in required_fields:
            if not data.get(field):
                return jsonify({'message': f'{field} is required'}), 400
        
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor()
        
        # Check if email already exists
        cursor.execute("SELECT id FROM users WHERE email = %s", (data.get('email'),))
        if cursor.fetchone():
            cursor.close()
            connection.close()
            return jsonify({'message': 'Email already exists'}), 400
        
        # Hash password
        password_hash = generate_password_hash(data.get('password'))
        
        # Set approval status
        role = data.get('role')
        approval_status = 'approved' if role in ['admin', 'dentist'] else data.get('approval_status', 'pending')
        
        # Generate verification token for new users
        verification_token = generate_verification_token()
        token_expires = datetime.datetime.utcnow() + datetime.timedelta(hours=24)
        
        # Insert user
        insert_query = """
        INSERT INTO users (email, password_hash, first_name, last_name, role, approval_status,
                          email_verified, verification_token, verification_token_expires)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
        """
        
        # All users (including admins) must verify their email before logging in
        email_verified_default = False
        
        cursor.execute(insert_query, (
            data.get('email'),
            password_hash,
            data.get('first_name'),
            data.get('last_name'),
            role,
            approval_status,
            email_verified_default,
            verification_token,
            token_expires
        ))
        
        user_id = cursor.lastrowid
        
        # Send verification email (even for admin users)
        send_verification_email(data.get('email'), verification_token, data.get('first_name'))
        
        connection.commit()
        cursor.close()
        connection.close()
        
        return jsonify({
            'message': 'User created successfully. Verification email has been sent.',
            'user_id': user_id
        }), 201
        
    except Exception as e:
        print(f"Create user error: {e}")
        return jsonify({'message': 'An error occurred while creating user'}), 500


@app.route('/api/users/<int:user_id>', methods=['GET'])
@token_required
@admin_required
def get_user(current_user_id, user_id):
    """Get a single user by ID (admin only)"""
    try:
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor(dictionary=True)
        cursor.execute("""
            SELECT id, email, first_name, last_name, role, approval_status, created_at, updated_at 
            FROM users WHERE id = %s
        """, (user_id,))
        user = cursor.fetchone()
        
        cursor.close()
        connection.close()
        
        if not user:
            return jsonify({'message': 'User not found'}), 404
        
        return jsonify({'user': user}), 200
        
    except Exception as e:
        print(f"Get user error: {e}")
        return jsonify({'message': 'An error occurred while fetching user'}), 500


@app.route('/api/users/<int:user_id>', methods=['PUT'])
@token_required
@admin_required
def update_user(current_user_id, user_id):
    """Update a user (admin only)"""
    try:
        data = request.get_json()
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor(dictionary=True)
        
        # Check if user exists
        cursor.execute("SELECT * FROM users WHERE id = %s", (user_id,))
        user = cursor.fetchone()
        
        if not user:
            cursor.close()
            connection.close()
            return jsonify({'message': 'User not found'}), 404
        
        # Build update query dynamically
        update_fields = []
        update_values = []
        
        allowed_fields = ['email', 'first_name', 'last_name', 'role', 'approval_status']
        
        for field in allowed_fields:
            if field in data:
                update_fields.append(f"{field} = %s")
                update_values.append(data[field])
        
        # Handle password update separately
        if 'password' in data and data['password']:
            password_hash = generate_password_hash(data['password'])
            update_fields.append("password_hash = %s")
            update_values.append(password_hash)
        
        if not update_fields:
            cursor.close()
            connection.close()
            return jsonify({'message': 'No valid fields to update'}), 400
        
        update_query = f"UPDATE users SET {', '.join(update_fields)} WHERE id = %s"
        update_values.append(user_id)
        
        cursor.execute(update_query, update_values)
        connection.commit()
        cursor.close()
        connection.close()
        
        return jsonify({'message': 'User updated successfully'}), 200
        
    except Exception as e:
        print(f"Update user error: {e}")
        return jsonify({'message': 'An error occurred while updating user'}), 500


@app.route('/api/users/<int:user_id>', methods=['DELETE'])
@token_required
@admin_required
def delete_user(current_user_id, user_id):
    """Delete a user (admin only)"""
    try:
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor()
        
        # Prevent deleting yourself
        if user_id == current_user_id:
            cursor.close()
            connection.close()
            return jsonify({'message': 'Cannot delete your own account'}), 400
        
        # Check if user exists
        cursor.execute("SELECT id, role FROM users WHERE id = %s", (user_id,))
        user = cursor.fetchone()
        
        if not user:
            cursor.close()
            connection.close()
            return jsonify({'message': 'User not found'}), 404
        
        # Prevent deleting the last admin
        if user[1] == 'admin':
            cursor.execute("SELECT COUNT(*) FROM users WHERE role = 'admin'")
            admin_count = cursor.fetchone()[0]
            if admin_count <= 1:
                cursor.close()
                connection.close()
                return jsonify({'message': 'Cannot delete the last admin user'}), 400
        
        # Delete user
        cursor.execute("DELETE FROM users WHERE id = %s", (user_id,))
        connection.commit()
        cursor.close()
        connection.close()
        
        return jsonify({'message': 'User deleted successfully'}), 200
        
    except Exception as e:
        print(f"Delete user error: {e}")
        return jsonify({'message': 'An error occurred while deleting user'}), 500


@app.route('/api/users/<int:user_id>/approve', methods=['POST'])
@token_required
@admin_required
def approve_user(current_user_id, user_id):
    """Approve a user account (admin only)"""
    try:
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor()
        
        # Check if user exists
        cursor.execute("SELECT id FROM users WHERE id = %s", (user_id,))
        if not cursor.fetchone():
            cursor.close()
            connection.close()
            return jsonify({'message': 'User not found'}), 404
        
        # Update approval status
        cursor.execute("UPDATE users SET approval_status = 'approved' WHERE id = %s", (user_id,))
        connection.commit()
        cursor.close()
        connection.close()
        
        return jsonify({'message': 'User approved successfully'}), 200
        
    except Exception as e:
        print(f"Approve user error: {e}")
        return jsonify({'message': 'An error occurred while approving user'}), 500


@app.route('/api/users/<int:user_id>/reject', methods=['POST'])
@token_required
@admin_required
def reject_user(current_user_id, user_id):
    """Reject a user account (admin only)"""
    try:
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor()
        
        # Check if user exists
        cursor.execute("SELECT id FROM users WHERE id = %s", (user_id,))
        if not cursor.fetchone():
            cursor.close()
            connection.close()
            return jsonify({'message': 'User not found'}), 404
        
        # Update approval status
        cursor.execute("UPDATE users SET approval_status = 'rejected' WHERE id = %s", (user_id,))
        connection.commit()
        cursor.close()
        connection.close()
        
        return jsonify({'message': 'User rejected successfully'}), 200
        
    except Exception as e:
        print(f"Reject user error: {e}")
        return jsonify({'message': 'An error occurred while rejecting user'}), 500


# ==================== PATIENT-SPECIFIC ENDPOINTS ====================

@app.route('/api/patient/profile', methods=['GET'])
@token_required
def get_patient_profile(current_user_id):
    """Get patient's own profile"""
    try:
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor(dictionary=True)
        
        # Get user info
        cursor.execute("SELECT id, email, first_name, last_name, role FROM users WHERE id = %s", (current_user_id,))
        user = cursor.fetchone()
        
        if not user:
            cursor.close()
            connection.close()
            return jsonify({'message': 'User not found'}), 404
        
        # Get patient record if exists
        cursor.execute("SELECT * FROM patients WHERE email = %s", (user['email'],))
        patient = cursor.fetchone()
        
        profile_data = {
            'id': user['id'],
            'email': user['email'],
            'first_name': user['first_name'],
            'last_name': user['last_name'],
            'role': user['role']
        }
        
        if patient:
            profile_data.update({
                'patient_id': patient['patient_id'],
                'phone': patient['phone'] or '',
                'date_of_birth': str(patient['date_of_birth']) if patient['date_of_birth'] else '',
                'gender': patient['gender'] or '',
                'address': patient['address'] or '',
                'emergency_contact_name': patient['emergency_contact_name'] or '',
                'emergency_contact_phone': patient['emergency_contact_phone'] or '',
                'insurance_provider': patient['insurance_provider'] or '',
                'insurance_number': patient['insurance_number'] or '',
                'medical_history': patient['medical_history'] or '',
                'allergies': patient['allergies'] or ''
            })
        
        cursor.close()
        connection.close()
        
        return jsonify({'profile': profile_data}), 200
        
    except Exception as e:
        print(f"Get patient profile error: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'message': 'An error occurred while fetching profile'}), 500


@app.route('/api/patient/profile', methods=['PUT'])
@token_required
def update_patient_profile(current_user_id):
    """Update patient's own profile"""
    try:
        data = request.get_json()
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor(dictionary=True)
        
        # Get user info
        cursor.execute("SELECT email, first_name, last_name FROM users WHERE id = %s", (current_user_id,))
        user = cursor.fetchone()
        
        if not user:
            cursor.close()
            connection.close()
            return jsonify({'message': 'User not found'}), 404
        
        # Update user table
        if 'first_name' in data or 'last_name' in data:
            update_fields = []
            update_values = []
            if 'first_name' in data:
                update_fields.append("first_name = %s")
                update_values.append(data['first_name'])
            if 'last_name' in data:
                update_fields.append("last_name = %s")
                update_values.append(data['last_name'])
            
            if update_fields:
                update_values.append(current_user_id)
                cursor.execute(f"UPDATE users SET {', '.join(update_fields)} WHERE id = %s", update_values)
        
        # Check if patient record exists
        cursor.execute("SELECT id FROM patients WHERE email = %s", (user['email'],))
        patient_exists = cursor.fetchone()
        
        if patient_exists:
            # Update existing patient record
            update_fields = []
            update_values = []
            allowed_fields = ['phone', 'date_of_birth', 'gender', 'address', 
                           'emergency_contact_name', 'emergency_contact_phone',
                           'insurance_provider', 'insurance_number', 'medical_history', 'allergies']
            
            for field in allowed_fields:
                if field in data:
                    update_fields.append(f"{field} = %s")
                    if field == 'date_of_birth' and not data[field]:
                        update_values.append(None)
                    else:
                        update_values.append(data[field])
            
            if update_fields:
                update_values.append(user['email'])
                cursor.execute(f"UPDATE patients SET {', '.join(update_fields)} WHERE email = %s", update_values)
        else:
            # Create patient record
            import random
            patient_id = f"PAT{random.randint(10000, 99999)}"
            cursor.execute("SELECT patient_id FROM patients WHERE patient_id = %s", (patient_id,))
            while cursor.fetchone():
                patient_id = f"PAT{random.randint(10000, 99999)}"
                cursor.execute("SELECT patient_id FROM patients WHERE patient_id = %s", (patient_id,))
            
            insert_query = """
            INSERT INTO patients (
                patient_id, first_name, last_name, email, phone,
                date_of_birth, gender, address, emergency_contact_name,
                emergency_contact_phone, insurance_provider, insurance_number,
                medical_history, allergies
            ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """
            cursor.execute(insert_query, (
                patient_id,
                data.get('first_name', user['first_name']),
                data.get('last_name', user['last_name']),
                user['email'],
                data.get('phone', ''),
                data.get('date_of_birth') or None,
                data.get('gender', ''),
                data.get('address', ''),
                data.get('emergency_contact_name', ''),
                data.get('emergency_contact_phone', ''),
                data.get('insurance_provider', ''),
                data.get('insurance_number', ''),
                data.get('medical_history', ''),
                data.get('allergies', '')
            ))
        
        connection.commit()
        cursor.close()
        connection.close()
        
        return jsonify({'message': 'Profile updated successfully'}), 200
        
    except Exception as e:
        print(f"Update patient profile error: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'message': 'An error occurred while updating profile'}), 500


@app.route('/api/patient/appointments', methods=['GET'])
@token_required
def get_patient_appointments(current_user_id):
    """Get patient's own appointments"""
    try:
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor(dictionary=True)
        
        # Get user email
        cursor.execute("SELECT email FROM users WHERE id = %s", (current_user_id,))
        user = cursor.fetchone()
        
        if not user:
            cursor.close()
            connection.close()
            return jsonify({'message': 'User not found'}), 404
        
        # Get appointments for this patient with dentist info
        query = """
        SELECT a.*, u.first_name as dentist_first_name, u.last_name as dentist_last_name, u.email as dentist_email
        FROM appointments a
        LEFT JOIN users u ON a.dentist_id = u.id
        WHERE a.patient_email = %s 
        ORDER BY a.appointment_date DESC, a.appointment_time DESC
        """
        cursor.execute(query, (user['email'],))
        appointments = cursor.fetchall()
        
        formatted_appointments = []
        for apt in appointments:
            dentist_name = None
            if apt.get('dentist_first_name') and apt.get('dentist_last_name'):
                dentist_name = f"{apt['dentist_first_name']} {apt['dentist_last_name']}"
            
            # Determine acceptance status
            acceptance_status = 'pending'
            if apt['status'] == 'confirmed':
                acceptance_status = 'accepted'
            elif apt['status'] == 'cancelled':
                acceptance_status = 'rejected'
            elif apt['dentist_id']:
                acceptance_status = 'assigned'  # Assigned to dentist but not yet confirmed
            
            formatted_appointments.append({
                'id': apt['id'],
                'patient_name': apt['patient_name'],
                'patient_email': apt['patient_email'],
                'patient_phone': apt['patient_phone'] or '',
                'patient_id': apt['patient_id'] or '',
                'appointment_date': str(apt['appointment_date']),
                'appointment_time': str(apt['appointment_time']),
                'appointment_type': apt['appointment_type'],
                'status': apt['status'],
                'acceptance_status': acceptance_status,
                'dentist_id': apt.get('dentist_id'),
                'dentist_name': dentist_name,
                'dentist_email': apt.get('dentist_email'),
                'is_online': bool(apt['is_online']),
                'notes': apt['notes'] or '',
                'created_at': str(apt['created_at'])
            })
        
        cursor.close()
        connection.close()
        
        return jsonify({
            'appointments': formatted_appointments,
            'count': len(formatted_appointments)
        }), 200
        
    except Exception as e:
        print(f"Get patient appointments error: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'message': 'An error occurred while fetching appointments'}), 500


@app.route('/api/patient/appointments', methods=['POST'])
@token_required
def create_patient_appointment(current_user_id):
    """Create appointment for logged-in patient"""
    try:
        data = request.get_json()
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor(dictionary=True)
        
        # Get user info
        cursor.execute("SELECT email, first_name, last_name FROM users WHERE id = %s", (current_user_id,))
        user = cursor.fetchone()
        
        if not user:
            cursor.close()
            connection.close()
            return jsonify({'message': 'User not found'}), 404
        
        # Validate required fields
        required_fields = ['appointment_date', 'appointment_time', 'appointment_type']
        for field in required_fields:
            if not data.get(field):
                cursor.close()
                connection.close()
                return jsonify({'message': f'{field} is required'}), 400
        
        # Validate dentist_id if provided
        dentist_id = data.get('dentist_id')
        if dentist_id:
            # Verify dentist exists and is approved
            cursor.execute("SELECT id, role, approval_status FROM users WHERE id = %s AND role = 'dentist' AND approval_status = 'approved'", (dentist_id,))
            dentist = cursor.fetchone()
            if not dentist:
                cursor.close()
                connection.close()
                return jsonify({'message': 'Invalid dentist selected'}), 400
        
        # Insert appointment
        insert_query = """
        INSERT INTO appointments (
            patient_name, patient_email, patient_phone, patient_id,
            appointment_date, appointment_time, appointment_type,
            duration, status, is_online, notes, dentist_id
        ) VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
        """
        
        patient_name = f"{user['first_name']} {user['last_name']}"
        
        cursor.execute(insert_query, (
            patient_name,
            user['email'],
            data.get('patient_phone', ''),
            data.get('patient_id', ''),
            data.get('appointment_date'),
            data.get('appointment_time'),
            data.get('appointment_type'),
            int(data.get('duration', 30)),
            'pending',
            data.get('is_online', False),
            data.get('notes', ''),
            dentist_id
        ))
        
        appointment_id = cursor.lastrowid
        connection.commit()
        cursor.close()
        connection.close()
        
        return jsonify({
            'message': 'Appointment created successfully',
            'appointment_id': appointment_id
        }), 201
        
    except Exception as e:
        print(f"Create patient appointment error: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'message': 'An error occurred while creating appointment'}), 500


@app.route('/api/patient/dentists', methods=['GET'])
@token_required
def get_available_dentists(current_user_id):
    """Get list of available dentists for patient to select"""
    try:
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor(dictionary=True)
        
        # Get all approved dentists
        query = """
        SELECT id, first_name, last_name, email 
        FROM users 
        WHERE role = 'dentist' AND approval_status = 'approved'
        ORDER BY first_name ASC, last_name ASC
        """
        cursor.execute(query)
        dentists = cursor.fetchall()
        
        formatted_dentists = []
        for dentist in dentists:
            formatted_dentists.append({
                'id': dentist['id'],
                'name': f"{dentist['first_name']} {dentist['last_name']}",
                'email': dentist['email']
            })
        
        cursor.close()
        connection.close()
        
        return jsonify({
            'dentists': formatted_dentists,
            'count': len(formatted_dentists)
        }), 200
        
    except Exception as e:
        print(f"Get available dentists error: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'message': 'An error occurred while fetching dentists'}), 500


@app.route('/api/patient/records', methods=['GET'])
@token_required
def get_patient_records(current_user_id):
    """Get patient's own medical records"""
    try:
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor(dictionary=True)
        
        # Get user email
        cursor.execute("SELECT email FROM users WHERE id = %s", (current_user_id,))
        user = cursor.fetchone()
        
        if not user:
            cursor.close()
            connection.close()
            return jsonify({'message': 'User not found'}), 404
        
        # Get patient_id from patients table
        cursor.execute("SELECT patient_id FROM patients WHERE email = %s", (user['email'],))
        patient = cursor.fetchone()
        
        if not patient:
            cursor.close()
            connection.close()
            return jsonify({'records': [], 'count': 0}), 200
        
        # Get medical records
        query = "SELECT * FROM medical_records WHERE patient_id = %s ORDER BY record_date DESC, created_at DESC"
        cursor.execute(query, (patient['patient_id'],))
        records = cursor.fetchall()
        
        formatted_records = []
        for record in records:
            formatted_records.append({
                'id': record['id'],
                'patient_id': record['patient_id'],
                'record_date': str(record['record_date']),
                'treatment_type': record['treatment_type'],
                'diagnosis': record['diagnosis'] or '',
                'treatment_details': record['treatment_details'] or '',
                'prescriptions': record['prescriptions'] or '',
                'procedures': record['procedures'] or '',
                'notes': record['notes'] or '',
                'doctor_name': record['doctor_name'] or '',
                'created_at': str(record['created_at'])
            })
        
        cursor.close()
        connection.close()
        
        return jsonify({
            'records': formatted_records,
            'count': len(formatted_records)
        }), 200
        
    except Exception as e:
        print(f"Get patient records error: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'message': 'An error occurred while fetching records'}), 500


@app.route('/api/patient/invoices', methods=['GET'])
@token_required
def get_patient_invoices(current_user_id):
    """Get patient's own invoices"""
    try:
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor(dictionary=True)
        
        # Get user email
        cursor.execute("SELECT email FROM users WHERE id = %s", (current_user_id,))
        user = cursor.fetchone()
        
        if not user:
            cursor.close()
            connection.close()
            return jsonify({'message': 'User not found'}), 404
        
        # Get patient_id from patients table
        cursor.execute("SELECT patient_id FROM patients WHERE email = %s", (user['email'],))
        patient = cursor.fetchone()
        
        if not patient:
            cursor.close()
            connection.close()
            return jsonify({'invoices': [], 'count': 0, 'total_outstanding': 0.0}), 200
        
        # Get invoices
        query = "SELECT * FROM invoices WHERE patient_id = %s ORDER BY invoice_date DESC, created_at DESC"
        cursor.execute(query, (patient['patient_id'],))
        invoices = cursor.fetchall()
        
        formatted_invoices = []
        total_outstanding = 0.0
        import json as json_lib
        
        for invoice in invoices:
            items = []
            if invoice.get('items'):
                try:
                    items = json_lib.loads(invoice['items']) if isinstance(invoice['items'], str) else invoice['items']
                except:
                    items = []
            
            balance_due = float(invoice['balance_due'])
            if balance_due > 0:
                total_outstanding += balance_due
            
            formatted_invoices.append({
                'id': invoice['id'],
                'invoice_number': invoice['invoice_number'],
                'patient_id': invoice['patient_id'],
                'appointment_id': invoice['appointment_id'],
                'invoice_date': str(invoice['invoice_date']),
                'due_date': str(invoice['due_date']),
                'status': invoice['status'],
                'subtotal': float(invoice['subtotal']),
                'tax_rate': float(invoice['tax_rate']),
                'tax_amount': float(invoice['tax_amount']),
                'discount': float(invoice['discount']),
                'total_amount': float(invoice['total_amount']),
                'amount_paid': float(invoice['amount_paid']),
                'balance_due': balance_due,
                'payment_method': invoice['payment_method'] or '',
                'payment_date': str(invoice['payment_date']) if invoice['payment_date'] else None,
                'payment_notes': invoice['payment_notes'] or '',
                'description': invoice['description'] or '',
                'items': items,
                'created_at': str(invoice['created_at'])
            })
        
        cursor.close()
        connection.close()
        
        return jsonify({
            'invoices': formatted_invoices,
            'count': len(formatted_invoices),
            'total_outstanding': total_outstanding
        }), 200
        
    except Exception as e:
        print(f"Get patient invoices error: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'message': 'An error occurred while fetching invoices'}), 500


@app.route('/api/patient/invoices/<int:invoice_id>/payment', methods=['POST'])
@token_required
def record_patient_payment(current_user_id, invoice_id):
    """Record payment for patient's own invoice"""
    try:
        data = request.get_json()
        connection = get_db_connection()
        if not connection:
            return jsonify({'message': 'Database connection failed'}), 500
        
        cursor = connection.cursor(dictionary=True)
        
        # Get user email
        cursor.execute("SELECT email FROM users WHERE id = %s", (current_user_id,))
        user = cursor.fetchone()
        
        if not user:
            cursor.close()
            connection.close()
            return jsonify({'message': 'User not found'}), 404
        
        # Get patient_id
        cursor.execute("SELECT patient_id FROM patients WHERE email = %s", (user['email'],))
        patient = cursor.fetchone()
        
        if not patient:
            cursor.close()
            connection.close()
            return jsonify({'message': 'Patient record not found'}), 404
        
        # Get invoice and verify it belongs to this patient
        cursor.execute("SELECT * FROM invoices WHERE id = %s AND patient_id = %s", (invoice_id, patient['patient_id']))
        invoice = cursor.fetchone()
        
        if not invoice:
            cursor.close()
            connection.close()
            return jsonify({'message': 'Invoice not found'}), 404
        
        if 'amount_paid' not in data:
            cursor.close()
            connection.close()
            return jsonify({'message': 'amount_paid is required'}), 400
        
        # Calculate new amounts
        current_amount_paid = float(invoice['amount_paid'])
        new_payment = float(data['amount_paid'])
        total_amount_paid = current_amount_paid + new_payment
        total_amount = float(invoice['total_amount'])
        balance_due = total_amount - total_amount_paid
        
        # Update status
        if balance_due <= 0:
            status = 'paid'
        elif total_amount_paid > 0:
            status = 'partial'
        else:
            status = invoice['status']
        
        # Update invoice
        update_query = """
        UPDATE invoices SET
            amount_paid = %s,
            balance_due = %s,
            status = %s,
            payment_method = %s,
            payment_date = %s,
            payment_notes = %s
        WHERE id = %s AND patient_id = %s
        """
        
        cursor.execute(update_query, (
            total_amount_paid,
            balance_due,
            status,
            data.get('payment_method', invoice['payment_method'] or 'cash'),
            data.get('payment_date') or None,
            data.get('payment_notes', invoice['payment_notes'] or ''),
            invoice_id,
            patient['patient_id']
        ))
        
        connection.commit()
        cursor.close()
        connection.close()
        
        return jsonify({
            'message': 'Payment recorded successfully',
            'balance_due': balance_due,
            'status': status
        }), 200
        
    except Exception as e:
        print(f"Record patient payment error: {e}")
        import traceback
        traceback.print_exc()
        return jsonify({'message': 'An error occurred while recording payment'}), 500


def reminder_scheduler():
    """Background thread that checks for appointments and sends reminders daily"""
    while True:
        try:
            # Calculate time until next 8:00 AM
            now = datetime.datetime.now()
            next_run = now.replace(hour=8, minute=0, second=0, microsecond=0)
            
            # If it's past 8 AM today, schedule for tomorrow
            if now >= next_run:
                next_run += datetime.timedelta(days=1)
            
            # Calculate seconds until next run
            seconds_until_run = (next_run - now).total_seconds()
            
            print(f"Appointment reminder scheduler: Next check scheduled for {next_run.strftime('%Y-%m-%d %H:%M:%S')}")
            
            # Wait until scheduled time
            time.sleep(seconds_until_run)
            
            # Send reminders
            check_and_send_appointment_reminders()
            
            # Wait 24 hours before next check
            time.sleep(86400)  # 24 hours in seconds
            
        except Exception as e:
            print(f"Error in reminder scheduler: {e}")
            import traceback
            traceback.print_exc()
            # Wait 1 hour before retrying if there's an error
            time.sleep(3600)


if __name__ == '__main__':
    print("Initializing database...")
    if init_db():
        print("Database initialized successfully!")
    else:
        print("Warning: Database initialization failed. Please check your database connection.")
    
    # Start background reminder scheduler
    reminder_thread = threading.Thread(target=reminder_scheduler, daemon=True)
    reminder_thread.start()
    print("Appointment reminder scheduler started (will check daily at 8:00 AM)")
    
    print("Starting Flask server on http://localhost:5000")
    app.run(debug=True, host='0.0.0.0', port=5000)
