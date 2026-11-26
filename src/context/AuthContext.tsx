import React, { createContext, useContext, useState, useEffect } from 'react';
import type { User } from '../types';

interface AuthContextType {
  user: User | null;
  token: string | null;
  login: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
  register: (name: string, email: string, password: string, phone?: string, address?: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  updateUserAddress: (newAddress: string) => Promise<void>;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

import { API_BASE } from '../config';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Load persisted session on startup
  useEffect(() => {
    const savedToken = localStorage.getItem('pedidosya_token');
    const savedUser = localStorage.getItem('pedidosya_user');

    if (savedToken && savedUser) {
      try {
        setToken(savedToken);
        setUser(JSON.parse(savedUser));
        // Verify with server
        fetch(`${API_BASE}/auth/me`, {
          headers: { Authorization: `Bearer ${savedToken}` },
        })
          .then((res) => {
            if (res.ok) return res.json();
            throw new Error('Token inválido');
          })
          .then((freshUser) => {
            setUser(freshUser);
            localStorage.setItem('pedidosya_user', JSON.stringify(freshUser));
          })
          .catch(() => {
            logout();
          });
      } catch (e) {
        logout();
      }
    }
    setIsLoading(false);
  }, []);

  const login = async (email: string, password: string) => {
    try {
      const res = await fetch(`${API_BASE}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();

      if (!res.ok) {
        return { success: false, error: data.error || 'Credenciales incorrectas' };
      }

      setToken(data.token);
      setUser(data.user);
      localStorage.setItem('pedidosya_token', data.token);
      localStorage.setItem('pedidosya_user', JSON.stringify(data.user));
      return { success: true };
    } catch (err: any) {
      return { success: false, error: 'No se pudo conectar con el servidor' };
    }
  };

  const register = async (name: string, email: string, password: string, phone = '', address = '') => {
    try {
      const res = await fetch(`${API_BASE}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password, phone, address }),
      });
      const data = await res.json();

      if (!res.ok) {
        return { success: false, error: data.error || 'Error al registrar usuario' };
      }

      setToken(data.token);
      setUser(data.user);
      localStorage.setItem('pedidosya_token', data.token);
      localStorage.setItem('pedidosya_user', JSON.stringify(data.user));
      return { success: true };
    } catch (err: any) {
      return { success: false, error: 'No se pudo conectar con el servidor' };
    }
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('pedidosya_token');
    localStorage.removeItem('pedidosya_user');
  };

  const updateUserAddress = async (newAddress: string) => {
    if (!token || !user) return;
    try {
      const res = await fetch(`${API_BASE}/auth/profile`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ address: newAddress }),
      });
      if (res.ok) {
        const updated = await res.json();
        setUser(updated);
        localStorage.setItem('pedidosya_user', JSON.stringify(updated));
      }
    } catch (e) {
      console.error('Error al actualizar dirección:', e);
    }
  };

  return (
    <AuthContext.Provider value={{ user, token, login, register, logout, updateUserAddress, isLoading }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth debe usarse dentro de un AuthProvider');
  }
  return context;
}
