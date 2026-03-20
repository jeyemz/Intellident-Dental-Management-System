import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Mail, CheckCircle, AlertCircle, Send, LogOut } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const WaitingForVerification = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [resendMessage, setResendMessage] = useState('');
  const [resendError, setResendError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleResendEmail = async () => {
    if (!user?.email) {
      setResendError('Email address not found.');
      return;
    }

    setResendError('');
    setResendMessage('');
    setLoading(true);

    try {
      const response = await fetch('http://localhost:5001/api/auth/resend-verification', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email: user.email }),
      });

      const data = await response.json();

      if (response.ok) {
        setResendMessage(data.message || 'Verification email has been sent. Please check your inbox.');
      } else {
        setResendError(data.message || 'Failed to resend verification email. Please try again later.');
      }
    } catch (err) {
      setResendError('Unable to resend verification email. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-8">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 rounded-full mb-4 shadow-lg bg-blue-100">
            <Mail className="w-10 h-10 text-blue-600" />
          </div>
          <h1 className="text-3xl font-bold text-gray-900 mb-2">Verify Your Email</h1>
          <p className="text-gray-600">
            We've sent a verification email to
          </p>
          <p className="text-gray-900 font-semibold mt-1">
            {user?.email || 'your email address'}
          </p>
        </div>

        <div className="mb-6 p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <div className="flex items-start space-x-3">
            <AlertCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-0.5" />
            <div className="flex-1">
              <p className="text-sm text-blue-900 font-medium mb-1">Check your inbox</p>
              <p className="text-sm text-blue-700">
                Please check your email and click on the verification link to complete your account setup.
                The link will expire in 24 hours.
              </p>
            </div>
          </div>
        </div>

        {resendMessage && (
          <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg flex items-center space-x-2">
            <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0" />
            <p className="text-sm text-green-700">{resendMessage}</p>
          </div>
        )}

        {resendError && (
          <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center space-x-2">
            <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
            <p className="text-sm text-red-600">{resendError}</p>
          </div>
        )}

        <div className="space-y-4">
          <button
            onClick={handleResendEmail}
            disabled={loading}
            className="w-full text-white py-3 px-6 rounded-lg font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center space-x-2 shadow-lg hover:shadow-xl transform hover:scale-[1.02] active:scale-[0.98]"
            style={{ 
              backgroundColor: loading ? '#7ab8ff' : '#0047ff',
            }}
            onMouseEnter={(e) => {
              if (!loading) e.target.style.backgroundColor = '#0038e6';
            }}
            onMouseLeave={(e) => {
              if (!loading) e.target.style.backgroundColor = '#0047ff';
            }}
          >
            <Send className="w-5 h-5" />
            <span>{loading ? 'Sending...' : 'Resend Verification Email'}</span>
          </button>

          <button
            onClick={handleLogout}
            className="w-full py-3 px-6 rounded-lg font-semibold text-gray-700 border border-gray-300 hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2 transition-colors flex items-center justify-center space-x-2"
          >
            <LogOut className="w-5 h-5" />
            <span>Back to Login</span>
          </button>
        </div>

        <div className="mt-6 pt-6 border-t border-gray-200 text-center">
          <p className="text-xs text-gray-500">
            Didn't receive the email? Check your spam folder or click "Resend Verification Email" above.
          </p>
        </div>
      </div>
    </div>
  );
};

export default WaitingForVerification;
