import React, { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import AppLoading from './common/AppLoading';

interface ProtectedRouteProps {
  children: ReactNode;
  userType: 'admin' | 'driver';
}

const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ children, userType }) => {
  const { isAuthenticated, userType: currentUserType, loading } = useAuth();

  // Show loading while checking authentication
  if (loading) {
    return <AppLoading label="Memuat…" />;

  }

  if (!isAuthenticated || currentUserType !== userType) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

export default ProtectedRoute;