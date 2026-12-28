import { createContext, useContext, useEffect, useState } from 'react';
import { api } from '../api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('pdca_token');
    if (!token) {
      setLoading(false);
      return;
    }
    api
      .get('/auth/me')
      .then((res) => setUser(res.user))
      .catch(() => localStorage.removeItem('pdca_token'))
      .finally(() => setLoading(false));
  }, []);

  async function login(email, password) {
    const res = await api.post('/auth/login', { email, password });
    localStorage.setItem('pdca_token', res.token);
    setUser(res.user);
    return res.user;
  }

  async function bootstrapOrganization(payload) {
    const res = await api.post('/auth/bootstrap', payload);
    localStorage.setItem('pdca_token', res.token);
    setUser(res.user);
    return res.user;
  }

  function logout() {
    localStorage.removeItem('pdca_token');
    setUser(null);
  }

  function hasPermission(perm) {
    if (!user) return false;
    if (user.isSystemAdmin || user.permissions?.includes('*')) return true;
    return user.permissions?.includes(perm);
  }

  return (
    <AuthContext.Provider value={{ user, loading, login, bootstrapOrganization, logout, hasPermission }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
