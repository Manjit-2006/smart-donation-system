import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import Landing from './pages/Landing';
import Dashboard from './pages/Dashboard';
import DonorLogin from './pages/donor/DonorLogin';
import DonorSignup from './pages/donor/DonorSignup';
import NgoLogin from './pages/ngo/NgoLogin';
import NgoSignup from './pages/ngo/NgoSignup';
import NgoDashboard from './pages/ngo/NgoDashboard';
import AdminLogin from './pages/admin/AdminLogin';
import AdminDashboard from './pages/admin/AdminDashboard';

function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/donor/login" element={<DonorLogin />} />
          <Route path="/donor/signup" element={<DonorSignup />} />
          <Route path="/ngo/login" element={<NgoLogin />} />
          <Route path="/ngo/signup" element={<NgoSignup />} />
          <Route path="/ngo/dashboard" element={<NgoDashboard />} />
          <Route path="/ngo-dashboard" element={<NgoDashboard />} />
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/admin/dashboard" element={<AdminDashboard />} />
          <Route path="/dashboard" element={<Dashboard />} />
          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;
