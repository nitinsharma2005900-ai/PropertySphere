'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { apiFetch } from './api';

export type UserRole =
  | 'OWNER'
  | 'BROKER'
  | 'PROSPECTIVE_TENANT'
  | 'ACTIVE_TENANT'
  | 'FACILITY_MANAGER'
  | 'ADMIN';

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  phone?: string;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  register: (payload: {
    email: string;
    password: string;
    fullName: string;
    phone?: string;
    role: string;
  }) => Promise<AuthUser>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refreshUser = async () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('ps_access_token') : null;
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const me = await apiFetch<AuthUser>('/auth/me', { token });
      setUser(me);
    } catch {
      localStorage.removeItem('ps_access_token');
      localStorage.removeItem('ps_refresh_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshUser();
  }, []);

  const login = async (email: string, password: string) => {
    const data = await apiFetch<{ user: AuthUser; accessToken: string; refreshToken: string }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
      token: null,
    });
    localStorage.setItem('ps_access_token', data.accessToken);
    localStorage.setItem('ps_refresh_token', data.refreshToken);
    setUser(data.user);
    return data.user;
  };

  const register = async (payload: {
    email: string;
    password: string;
    fullName: string;
    phone?: string;
    role: string;
  }) => {
    const data = await apiFetch<{ user: AuthUser; accessToken: string; refreshToken: string }>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
      token: null,
    });
    localStorage.setItem('ps_access_token', data.accessToken);
    localStorage.setItem('ps_refresh_token', data.refreshToken);
    setUser(data.user);
    return data.user;
  };

  const logout = async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // ignore if token already expired
    }
    localStorage.removeItem('ps_access_token');
    localStorage.removeItem('ps_refresh_token');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

export function getPortalPathForRole(role: UserRole): string {
  switch (role) {
    case 'OWNER':
      return '/portal/owner';
    case 'BROKER':
      return '/portal/broker';
    case 'PROSPECTIVE_TENANT':
      return '/portal/prospect';
    case 'ACTIVE_TENANT':
      return '/portal/tenant';
    case 'FACILITY_MANAGER':
      return '/portal/facility';
    case 'ADMIN':
      return '/portal/admin';
  }
}
