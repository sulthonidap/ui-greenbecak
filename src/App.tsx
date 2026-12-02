import React from 'react';
import { BrowserRouter as Router, Routes, Route, useLocation } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider, useAuth } from './context/AuthContext';
import { OrderProvider } from './context/OrderContext';
import LandingPage from './pages/LandingPage';
import OrderPage from './pages/OrderPage';
import PaymentPage from './pages/PaymentPage';
import Login from './pages/Login';
import AdminDashboard from './pages/AdminDashboard';
import DriverDashboard from './pages/DriverDashboard';
import ProtectedRoute from './components/ProtectedRoute';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import NotFound from './pages/NotFound';
import AppLoading from './components/common/AppLoading';
import BookingPage from './pages/BookingPage';
import BookingStatusPage from './pages/BookingStatusPage';
import ScanPage from './pages/ScanPage';

const AppContent: React.FC = () => {
  const { isAuthenticated, loading } = useAuth();
  const location = useLocation();
  
  // Cek apakah path saat ini adalah dashboard admin atau driver
  const isDashboardPath = location.pathname.startsWith('/admin') || location.pathname.startsWith('/driver');
  
  // Tampilkan Navbar dan Footer hanya jika pengguna tidak terautentikasi atau tidak berada di halaman dashboard
  const shouldShowNavbarFooter = !isAuthenticated || !isDashboardPath;

  // Show loading while checking authentication
  if (loading) {
    return <AppLoading />;

  }

  return (
    <>
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            background: '#022c22',
            color: '#fff',
            borderRadius: '12px',
            fontSize: '14px',
            fontWeight: 500,
            padding: '10px 14px',
          },
          success: {
            duration: 3000,
            iconTheme: {
              primary: '#facc15',
              secondary: '#022c22',
            },
          },
          error: {
            duration: 5000,
            iconTheme: {
              primary: '#EF4444',
              secondary: '#fff',
            },
          },
        }}
      />
      {shouldShowNavbarFooter && <Navbar />}
      <main className={shouldShowNavbarFooter ? 'min-h-screen' : 'h-screen'}>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/scan" element={<ScanPage />} />
          <Route path="/pesan" element={<OrderPage />} />
          <Route path="/pembayaran" element={<PaymentPage />} />
          <Route path="/booking" element={<BookingPage />} />
          <Route path="/booking/status/:token" element={<BookingStatusPage />} />
          <Route path="/login" element={<Login />} />
          <Route 
            path="/admin/*" 
            element={
              <ProtectedRoute userType="admin">
                <AdminDashboard />
              </ProtectedRoute>
            } 
          />
          <Route 
            path="/driver/*" 
            element={
              <ProtectedRoute userType="driver">
                <DriverDashboard />
              </ProtectedRoute>
            } 
          />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      {shouldShowNavbarFooter && <Footer />}
    </>
  );
};

const App: React.FC = () => {
  return (
    <AuthProvider>
      <OrderProvider>
        <Router>
          <AppContent />
        </Router>
      </OrderProvider>
    </AuthProvider>
  );
};

export default App;