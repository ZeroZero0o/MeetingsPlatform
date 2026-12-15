import { useEffect, useState } from 'react';
import LoginForm from './components/LoginForm.jsx';
import Calendar from './components/Calendar.jsx';
import { getToken, getStoredUser, clearAuth } from './api.js';
import { disconnectSocket } from './socket.js';
import './App.css';

export default function App() {
  const [user, setUser] = useState(() => (getToken() ? getStoredUser() : null));

  useEffect(() => {
    function handleLogout() {
      setUser(null);
    }
    window.addEventListener('auth:logout', handleLogout);
    return () => window.removeEventListener('auth:logout', handleLogout);
  }, []);

  function handleLogout() {
    clearAuth();
    disconnectSocket();
    setUser(null);
  }

  if (!user) {
    return <LoginForm onAuth={setUser} />;
  }

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-brand">
          <h1>Календарь встреч</h1>
        </div>
        <div className="app-user">
          <span className="app-user-name">{user.name}</span>
          <button type="button" className="button-secondary" onClick={handleLogout}>
            Выйти
          </button>
        </div>
      </header>
      <Calendar user={user} onUserUpdate={setUser} />
    </div>
  );
}
