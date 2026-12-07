import { Navigate, Route, Routes } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Loader from '../components/common/Loader';

import Home from '../pages/Home';
import PublicProfile from '../pages/PublicProfile';
import Login from '../pages/auth/Login';
import Register from '../pages/auth/Register';

import Dashboard from '../pages/therapist/Dashboard';
import Clients from '../pages/therapist/Clients';
import Schedule from '../pages/therapist/Schedule';
import Notes from '../pages/therapist/Notes';
import Analytics from '../pages/therapist/Analytics';

import BookingPage from '../pages/client/BookingPage';
import ClientPortal from '../pages/client/ClientPortal';
import Payment from '../pages/client/Payment';

function ProtectedRoute({ allowedRoles, children }) {
  const { user, loading } = useAuth();
  if (loading) return <Loader label="Checking session..." />;
  if (!user) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Navigate to={user.role === 'therapist' ? '/therapist/dashboard' : '/portal'} replace />;
  }
  return children;
}

export default function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      {/* Therapist Dashboard Routes */}
      <Route
        path="/therapist/dashboard"
        element={
          <ProtectedRoute allowedRoles={['therapist']}>
            <Dashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/therapist/clients"
        element={
          <ProtectedRoute allowedRoles={['therapist']}>
            <Clients />
          </ProtectedRoute>
        }
      />
      <Route
        path="/therapist/schedule"
        element={
          <ProtectedRoute allowedRoles={['therapist']}>
            <Schedule />
          </ProtectedRoute>
        }
      />
      <Route
        path="/therapist/notes"
        element={
          <ProtectedRoute allowedRoles={['therapist']}>
            <Notes />
          </ProtectedRoute>
        }
      />
      <Route
        path="/therapist/analytics"
        element={
          <ProtectedRoute allowedRoles={['therapist']}>
            <Analytics />
          </ProtectedRoute>
        }
      />

      {/* Client Portal Routes */}
      <Route
        path="/portal"
        element={
          <ProtectedRoute allowedRoles={['client']}>
            <ClientPortal />
          </ProtectedRoute>
        }
      />
      <Route
        path="/portal/pay"
        element={
          <ProtectedRoute allowedRoles={['client']}>
            <Payment />
          </ProtectedRoute>
        }
      />

      {/* Branded Therapist Link Routes (e.g. /dr-sharma & /dr-sharma/book) */}
      <Route path="/:slug/book" element={<BookingPage />} />
      <Route path="/:slug" element={<PublicProfile />} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
