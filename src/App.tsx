import { useEffect, useState } from 'react';
import { api } from './api';
import { AdminPortal } from './components/AdminPortal';
import { LoginPage } from './components/LoginPage';
import { SchoolPortal } from './components/SchoolPortal';
import type { AuthUser } from './types';

export function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);

  useEffect(() => {
    api
      .me()
      .then((res) => setUser(res.user))
      .catch(() => setUser(null))
      .finally(() => setCheckingSession(false));
  }, []);

  const handleLogout = async () => {
    try {
      await api.logout();
    } finally {
      setUser(null);
    }
  };

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center text-sky-200 text-sm font-medium">
        Initializing TET Information System...
      </div>
    );
  }

  if (!user) {
    return <LoginPage onLoginSuccess={setUser} />;
  }

  if (user.role === 'admin') {
    return <AdminPortal user={user} onLogout={handleLogout} />;
  }

  return <SchoolPortal user={user} onLogout={handleLogout} />;
}

export default App;

