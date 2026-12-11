'use client';

import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import apiFetch from '@/lib/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [permissions, setPermissions] = useState({});
  const router = useRouter();

  const loadUserPermissions = useCallback(async (role) => {
    try {
      const perms = await apiFetch(`/settings/permissions/${role}`);
      const permObj = {};
      if (Array.isArray(perms)) {
        perms.forEach((permission) => {
          permObj[permission.permission] = permission.allowed === 1 || permission.allowed === true;
        });
      } else if (perms && typeof perms === 'object') {
        permObj[perms.permission] = perms.allowed === 1 || perms.allowed === true;
      }
      setPermissions(permObj);
    } catch {
      setPermissions({});
    }
  }, []);

  useEffect(() => {
    const storedToken = localStorage.getItem('token');
    if (storedToken) {
      apiFetch('/auth/me', { method: 'GET' })
        .then((data) => {
          const userData = data.user || data;
          setToken(storedToken);
          setUser(userData);
          if (userData.role) {
            loadUserPermissions(userData.role);
          }
        })
        .catch(() => {
          localStorage.removeItem('token');
          localStorage.removeItem('user');
          setToken(null);
          setUser(null);
          setPermissions({});
        })
        .finally(() => setLoading(false));
    } else {
      Promise.resolve().then(() => setLoading(false));
    }
  }, [loadUserPermissions]);

  const login = useCallback(async (email, password) => {
    const response = await apiFetch('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });

    const { token: newToken, user: userData } = response;
    localStorage.setItem('token', newToken);
    localStorage.setItem('user', JSON.stringify(userData));
    setToken(newToken);
    setUser(userData);
    router.push(userData.must_change_password ? '/dashboard/perfil?senhaTemporaria=1' : '/dashboard');
    return response;
  }, [router]);

  const logout = useCallback(() => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
    router.push('/login');
  }, [router]);

  const updateSession = useCallback(({ token: nextToken, user: nextUser }) => {
    if (nextToken) {
      localStorage.setItem('token', nextToken);
      setToken(nextToken);
    }
    if (nextUser) {
      localStorage.setItem('user', JSON.stringify(nextUser));
      setUser(nextUser);
    }
  }, []);

  const isAuthenticated = !!token && !!user;

  const value = {
    user,
    token,
    loading,
    permissions,
    login,
    logout,
    updateSession,
    isAuthenticated,
    hasPermission: (permission) => permissions[permission] || false,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth deve ser usado dentro de um AuthProvider');
  }
  return context;
}
