import React, { createContext, useContext, useState, useEffect } from 'react';
import * as SecureStore from 'expo-secure-store';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { stompClient } from '../api/websocket/StompClient';
import axios, { AxiosRequestConfig, AxiosResponse } from 'axios';
import { apiClient } from '../api/rest/client';
import { getApiBaseUrlCandidates } from '../utils/networkConfig';

export interface User {
  id: string;
  name: string;
  phone: string;
  avatarUrl?: string;
}

interface AuthContextType {
  user: User | null;
  isLoading: boolean;
  login: (phone: string, otp: string, name?: string) => Promise<boolean>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  skipToGuestLogin: () => void;
}

const AuthContext = createContext<AuthContextType | null>(null);

async function requestAcrossApiCandidates<T = any>(
  config: AxiosRequestConfig,
  options?: {
    includeAuthToken?: boolean;
    timeoutMs?: number;
  }
): Promise<AxiosResponse<T>> {
  const includeAuthToken = options?.includeAuthToken ?? false;
  const timeoutMs = options?.timeoutMs ?? 3000;
  const candidates = getApiBaseUrlCandidates();
  const token = includeAuthToken
    ? await SecureStore.getItemAsync('access_token')
    : null;

  let lastNetworkError: unknown = null;

  for (const baseURL of candidates) {
    try {
      return await axios.request<T>({
        ...config,
        baseURL,
        timeout: timeoutMs,
        headers: {
          'Content-Type': 'application/json',
          ...(config.headers || {}),
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
      });
    } catch (error: any) {
      if (error?.response) {
        throw error;
      }
      lastNetworkError = error;
    }
  }

  throw lastNetworkError ?? new Error('Unable to reach backend');
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refreshUser = async () => {
    try {
      const res = await requestAcrossApiCandidates({
        method: 'GET',
        url: '/users/me',
      }, {
        includeAuthToken: true,
        timeoutMs: 2500,
      });

      if (res.data.success) {
        setUser(res.data.data);
      }
    } catch (e) {
      console.warn("Could not refresh user", e);
    }
  };

  useEffect(() => {
    const loadToken = async () => {
      const token = await SecureStore.getItemAsync('access_token');
      if (token) {
        await refreshUser();
      }
      setIsLoading(false);
    };
    loadToken();
  }, []);

  const login = async (phone: string, otp: string, name?: string): Promise<boolean> => {
    try {
      const res = await requestAcrossApiCandidates({
        method: 'POST',
        url: '/auth/verify-otp',
        data: { phone, otp, name },
      }, {
        timeoutMs: 3000,
      });

      if (res.data.success) {
        await SecureStore.setItemAsync('access_token', res.data.data.accessToken);
        await SecureStore.setItemAsync('refresh_token', res.data.data.refreshToken);
        setUser(res.data.data.user);
        return true;
      }
      return false;
    } catch (error) {
      console.warn('Login request failed');
      throw error;
    }
  };

  const logout = async () => {
    stompClient.disconnect();
    delete apiClient.defaults.headers.common.Authorization;
    const keys = await AsyncStorage.getAllKeys();
    await AsyncStorage.multiRemove(keys.filter(k => k.startsWith('offline_location_queue') || ['activeRideId','userId','userName','isLeader'].includes(k)));
    await SecureStore.deleteItemAsync('access_token');
    await SecureStore.deleteItemAsync('refresh_token');
    setUser(null);
  };

  const skipToGuestLogin = () => {
    setUser({
      id: 'guest-pilot-001',
      name: 'Guest Pilot',
      phone: '0000000000',
      avatarUrl: 'https://images.unsplash.com/photo-1558981403-c5f9899a28bc?w=100&h=100&fit=crop'
    });
  };

  return (
    <AuthContext.Provider value={{ user, isLoading, login, logout, refreshUser, skipToGuestLogin }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
