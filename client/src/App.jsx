import AppShell from './components/AppShell';

import { Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/Login';
import PatientDashboard from './pages/PatientDashboard';
import DoctorPortal from './pages/DoctorPortal';

export default function App() {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('user') || 'null'));

  const onAuth = (data) => {
    localStorage.clear(); // never mix one person's cached data with another's
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user));
    setUser(data.user);
  };
  const logout = () => {
    localStorage.clear();
    setUser(null);
  };

  const home = user ? (user.role === 'doctor' ? '/doctor' : '/patient') : '/login';

  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to={home} /> : <Login onAuth={onAuth} />} />
            <Route path="/patient" element={user?.role === 'patient' ? <AppShell user={user} logout={logout}><PatientDashboard user={user} logout={logout} /></AppShell> : <Navigate to="/login" />} />
      <Route path="/doctor" element={user?.role === 'doctor' ? <AppShell user={user} logout={logout}><DoctorPortal user={user} logout={logout} /></AppShell> : <Navigate to="/login" />} />
      <Route path="*" element={<Navigate to={home} />} />
    </Routes>
  );
}