import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const logout = useCallback(() => {
    localStorage.removeItem('prms_token');
    localStorage.removeItem('prms_user');
    setUser(null);
  }, []);

  useEffect(() => {
    const token = localStorage.getItem('prms_token');
    const stored = localStorage.getItem('prms_user');

    if (!token || !stored) {
      setLoading(false);
      return;
    }

    // Set user from storage immediately so UI doesn't flash
    try {
      setUser(JSON.parse(stored));
    } catch {
      logout();
      setLoading(false);
      return;
    }

    // Then verify token is still valid in background
    api.get('/auth/me')
      .then(res => {
        setUser(res.data);
        localStorage.setItem('prms_user', JSON.stringify(res.data));
      })
      .catch(() => {
        // Token invalid — log out
        logout();
      })
      .finally(() => setLoading(false));
  }, [logout]);

  const login = async (email, password) => {
    const res = await api.post('/auth/login', { email, password });
    const { token, user: userData } = res.data;
    localStorage.setItem('prms_token', token);
    localStorage.setItem('prms_user', JSON.stringify(userData));
    setUser(userData);
    return userData;
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, loading, isAuthenticated: !!user }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
