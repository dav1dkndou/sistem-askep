
import React, { useState } from 'react';
import './App.css';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Login from './pages/login';
import Regis from './pages/regis';
import Dashboard from './pages/dashboard';
import { getStoredUser, logout } from './services/api';

function App() {
  const [user, setUser] = useState(getStoredUser());

  const handleLogout = async () => {
    try {
      await logout();
    } catch (e) { /* ignore */ }
    setUser(null);
  };

  const handleLogin = (userData) => {
    setUser(userData);
  };

  const handleRegister = (userData) => {
    setUser(userData);
  };

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/regis" element={user ? <Navigate to="/" replace /> : <Regis onRegister={handleRegister} />} />
        <Route path="/" element={
          !user ? <Login onLogin={handleLogin} /> : <Dashboard user={user} onLogout={handleLogout} />
        } />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
