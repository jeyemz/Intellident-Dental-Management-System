import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LogIn, Mail, Lock, AlertCircle, Stethoscope, UserPlus, User, CheckCircle } from 'lucide-react';

const Login = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [requiresVerification, setRequiresVerification] = useState(false);
  const [resendMessage, setResendMessage] = useState('');
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  // Sign up form state
  const [showSignUpForm, setShowSignUpForm] = useState(false);
  const [signUpSuccess, setSignUpSuccess] = useState(false);
  const [signUpFormData, setSignUpFormData] = useState({
    first_name: '',
    last_name: '',
    email: '',
    password: '',
    confirm_password: ''
  });

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated) {
      navigate('/', { replace: true });
    }
  }, [isAuthenticated, navigate]);

  const handleResendVerification = async () => {
    if (!email) {
      setResendMessage('Please enter your email address first.');
      return;
    }

    try {
      const response = await fetch('http://localhost:5001/api/auth/resend-verification', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email }),
      });

      const data = await response.json();

      if (response.ok) {
        setResendMessage(data.message || 'Verification email has been sent. Please check your inbox.');
        setRequiresVerification(false);
      } else {
        setResendMessage(data.message || 'Failed to resend verification email.');
      }
    } catch (err) {
      setResendMessage('Unable to resend verification email. Please try again later.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setResendMessage('');
    setRequiresVerification(false);
    setLoading(true);

    try {
      const response = await fetch('http://localhost:5001/api/auth/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (response.ok) {
        login(data.user, data.token);
        // Check if email is verified, if not redirect to waiting page
        if (data.user && !data.user.email_verified) {
          navigate('/waiting-for-verification', { replace: true });
        } else {
          navigate('/', { replace: true });
        }
      } else {
        // Check if email verification is required
        if (data.requires_verification || data.email_verified === false) {
          setError(data.message || 'Please verify your email address before logging in.');
          setRequiresVerification(true);
        } else {
          setError(data.message || 'Login failed. Please check your credentials.');
          setRequiresVerification(false);
        }
      }
    } catch (err) {
      setError('Unable to connect to server. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignUpSubmit = async (e) => {
    e.preventDefault();
    setError('');
    
    // Validate passwords match
    if (signUpFormData.password !== signUpFormData.confirm_password) {
      setError('Passwords do not match');
      return;
    }

    // Validate password length
    if (signUpFormData.password.length < 6) {
      setError('Password must be at least 6 characters');
      return;
    }

    setLoading(true);
    
    try {
      const response = await fetch('http://localhost:5001/api/auth/register', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          first_name: signUpFormData.first_name,
          last_name: signUpFormData.last_name,
          email: signUpFormData.email,
          password: signUpFormData.password
        }),
      });

      const data = await response.json();

      if (response.ok) {
        setSignUpSuccess(true);
        setSignUpFormData({
          first_name: '',
          last_name: '',
          email: '',
          password: '',
          confirm_password: ''
        });
      } else {
        setError(data.message || 'Failed to create account. Please try again.');
      }
    } catch (err) {
      console.error('Sign up error:', err);
      setError('Unable to connect to server. Please try again later.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignUpInputChange = (e) => {
    const { name, value } = e.target;
    setSignUpFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md p-8">
        {!showSignUpForm && !signUpSuccess && (
          <>
            <div className="text-center mb-8">
              <div className="inline-flex items-center justify-center w-20 h-20 rounded-full mb-4 shadow-lg" style={{ backgroundColor: '#0047ff' }}>
                <Stethoscope className="w-10 h-10 text-white" />
              </div>
              <h1 className="text-3xl font-bold text-gray-900 mb-2">Intellident</h1>
              <p className="text-gray-600">Sign in to your account</p>
            </div>

            {error && (
              <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg">
                <div className="flex items-center space-x-2 mb-2">
                  <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
                  <p className="text-sm text-red-600">{error}</p>
                </div>
                {requiresVerification && (
                  <button
                    type="button"
                    onClick={handleResendVerification}
                    className="mt-2 text-sm text-blue-600 hover:text-blue-700 underline"
                  >
                    Resend verification email
                  </button>
                )}
              </div>
            )}

            {resendMessage && (
              <div className="mb-6 p-4 bg-green-50 border border-green-200 rounded-lg flex items-center space-x-2">
                <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0" />
                <p className="text-sm text-green-700">{resendMessage}</p>
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
                  Email Address
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Mail className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className="block w-full pl-10 pr-3 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-colors"
                    placeholder="you@example.com"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
                  Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                    <Lock className="h-5 w-5 text-gray-400" />
                  </div>
                  <input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    className="block w-full pl-10 pr-3 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-colors"
                    placeholder="Enter your password"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full text-white py-4 px-6 rounded-lg text-lg font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center justify-center space-x-3 shadow-lg hover:shadow-xl transform hover:scale-[1.02] active:scale-[0.98]"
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
            <LogIn className="w-6 h-6" />
            <span>{loading ? 'Signing in...' : 'Login'}</span>
          </button>
        </form>

        {/* Sign Up section HIDDEN - Only admin/owner can use the system (code kept for future use when system grows) */}
        {/* <div className="my-6 flex items-center">
          <div className="flex-1 border-t border-gray-300"></div>
          <span className="px-4 text-sm text-gray-500">OR</span>
          <div className="flex-1 border-t border-gray-300"></div>
        </div>

            Sign Up Button 
            <button
              onClick={() => setShowSignUpForm(true)}
              className="w-full text-white py-4 px-6 rounded-lg text-lg font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 transition-all flex items-center justify-center space-x-3 shadow-lg hover:shadow-xl transform hover:scale-[1.02] active:scale-[0.98]"
              style={{ backgroundColor: '#0047ff' }}
              onMouseEnter={(e) => {
                e.target.style.backgroundColor = '#0038e6';
              }}
              onMouseLeave={(e) => {
                e.target.style.backgroundColor = '#0047ff';
              }}
            >
              <UserPlus className="w-6 h-6" />
              <span>Sign Up for New Customers</span>
            </button> */}
          </>
        )}

        {/* Sign Up Form - HIDDEN (code kept for future use when system grows) */}
        {/* {(showSignUpForm || signUpSuccess) && (
          <div>
            {signUpSuccess ? (
              <div className="text-center py-6">
                <div className="inline-flex items-center justify-center w-20 h-20 rounded-full mb-4 shadow-lg" style={{ backgroundColor: '#10b981' }}>
                  <CheckCircle className="w-10 h-10 text-white" />
                </div>
                <h1 className="text-3xl font-bold text-gray-900 mb-2">Account Request Submitted!</h1>
                <p className="text-gray-600 mb-4">Your account request has been submitted and is pending admin approval.</p>
                <p className="text-sm text-gray-500 mb-6">You will receive an email notification once your account is approved.</p>
                <button
                  onClick={() => {
                    setSignUpSuccess(false);
                    setShowSignUpForm(false);
                  }}
                  className="px-6 py-3 rounded-lg text-white font-semibold transition-colors"
                  style={{ backgroundColor: '#0047ff' }}
                  onMouseEnter={(e) => e.target.style.backgroundColor = '#0038e6'}
                  onMouseLeave={(e) => e.target.style.backgroundColor = '#0047ff'}
                >
                  Back to Login
                </button>
              </div>
            ) : (
              <>
                <div className="text-center mb-8">
                  <div className="inline-flex items-center justify-center w-20 h-20 rounded-full mb-4 shadow-lg" style={{ backgroundColor: '#0047ff' }}>
                    <UserPlus className="w-10 h-10 text-white" />
                  </div>
                  <h1 className="text-3xl font-bold text-gray-900 mb-2">Sign Up</h1>
                  <p className="text-gray-600">Create a new patient account</p>
                </div>

                {error && (
                  <div className="mb-6 p-4 bg-red-50 border border-red-200 rounded-lg flex items-center space-x-2">
                    <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0" />
                    <p className="text-sm text-red-600">{error}</p>
                  </div>
                )}

                <form onSubmit={handleSignUpSubmit} className="space-y-6">
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        First Name <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                          <User className="h-5 w-5 text-gray-400" />
                        </div>
                        <input
                          type="text"
                          name="first_name"
                          value={signUpFormData.first_name}
                          onChange={handleSignUpInputChange}
                          required
                          className="block w-full pl-10 pr-3 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-colors"
                          placeholder="John"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-2">
                        Last Name <span className="text-red-500">*</span>
                      </label>
                      <div className="relative">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                          <User className="h-5 w-5 text-gray-400" />
                        </div>
                        <input
                          type="text"
                          name="last_name"
                          value={signUpFormData.last_name}
                          onChange={handleSignUpInputChange}
                          required
                          className="block w-full pl-10 pr-3 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-colors"
                          placeholder="Doe"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Email Address <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Mail className="h-5 w-5 text-gray-400" />
                      </div>
                      <input
                        type="email"
                        name="email"
                        value={signUpFormData.email}
                        onChange={handleSignUpInputChange}
                        required
                        className="block w-full pl-10 pr-3 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-colors"
                        placeholder="you@example.com"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Password <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Lock className="h-5 w-5 text-gray-400" />
                      </div>
                      <input
                        type="password"
                        name="password"
                        value={signUpFormData.password}
                        onChange={handleSignUpInputChange}
                        required
                        minLength={6}
                        className="block w-full pl-10 pr-3 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-colors"
                        placeholder="At least 6 characters"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Confirm Password <span className="text-red-500">*</span>
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <Lock className="h-5 w-5 text-gray-400" />
                      </div>
                      <input
                        type="password"
                        name="confirm_password"
                        value={signUpFormData.confirm_password}
                        onChange={handleSignUpInputChange}
                        required
                        minLength={6}
                        className="block w-full pl-10 pr-3 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none transition-colors"
                        placeholder="Confirm your password"
                      />
                    </div>
                  </div>

                  <div className="flex space-x-3 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setShowSignUpForm(false);
                        setSignUpFormData({
                          first_name: '',
                          last_name: '',
                          email: '',
                          password: '',
                          confirm_password: ''
                        });
                        setError('');
                      }}
                      className="flex-1 px-4 py-2 border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50 transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={loading}
                      className="flex-1 px-4 py-2 rounded-lg text-white font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      style={{ backgroundColor: loading ? '#7ab8ff' : '#0047ff' }}
                      onMouseEnter={(e) => {
                        if (!loading) e.target.style.backgroundColor = '#0038e6';
                      }}
                      onMouseLeave={(e) => {
                        if (!loading) e.target.style.backgroundColor = '#0047ff';
                      }}
                    >
                      {loading ? 'Creating Account...' : 'Sign Up'}
                    </button>
                  </div>
                </form>
              </>
            )}
          </div>
        )} */}
      </div>
    </div>
  );
};

export default Login;
