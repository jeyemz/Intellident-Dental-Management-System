import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-gray-600">Loading...</div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  // Allow waiting-for-verification page even if email is not verified
  if (location.pathname === '/waiting-for-verification') {
    return children;
  }

  // Check if email is verified, if not redirect to waiting page
  if (user && !user.email_verified) {
    return <Navigate to="/waiting-for-verification" replace />;
  }

  return children;
};

export default ProtectedRoute;
