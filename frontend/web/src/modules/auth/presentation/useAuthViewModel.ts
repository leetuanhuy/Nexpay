import { useState, useEffect, useCallback, useMemo } from 'react';
import type { User } from '../domain/User';
import { HttpAuthRepository } from '../infrastructure/HttpAuthRepository';
import { defaultHttpClient } from '../../../core/http/HttpClient';
import { LoginUseCase } from '../application/LoginUseCase';
import { RegisterUseCase } from '../application/RegisterUseCase';
import { GetCurrentUserUseCase } from '../application/GetCurrentUserUseCase';
import { TokenStorage } from '../../../core/storage/TokenStorage';

export const useAuthViewModel = () => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [sessionExpired, setSessionExpired] = useState<boolean>(false);

  const { loginUseCase, registerUseCase, getCurrentUserUseCase } = useMemo(() => {
    const repo = new HttpAuthRepository(defaultHttpClient);
    return {
      loginUseCase: new LoginUseCase(repo),
      registerUseCase: new RegisterUseCase(repo),
      getCurrentUserUseCase: new GetCurrentUserUseCase(repo),
    };
  }, []);

  const refreshUser = useCallback(async () => {
    const token = TokenStorage.getAccessToken();
    if (!token) {
      setUser(null);
      return;
    }

    try {
      setLoading(true);
      const currentUser = await getCurrentUserUseCase.execute();
      setUser(currentUser);
      setError(null);
      setSessionExpired(false);
    } catch {
      setUser(null);
      TokenStorage.clear();
    } finally {
      setLoading(false);
    }
  }, [getCurrentUserUseCase]);

  useEffect(() => {
    refreshUser();

    const onAuthLogout = (e: Event) => {
      setUser(null);
      const custom = e as CustomEvent<{ expired?: boolean }>;
      if (custom.detail?.expired) {
        setSessionExpired(true);
      }
    };

    const onAuthLogin = () => {
      refreshUser();
    };

    window.addEventListener('nexpay_auth_logout', onAuthLogout);
    window.addEventListener('nexpay_auth_login', onAuthLogin);
    return () => {
      window.removeEventListener('nexpay_auth_logout', onAuthLogout);
      window.removeEventListener('nexpay_auth_login', onAuthLogin);
    };
  }, [refreshUser]);

  const login = async (credentials: { email: string; password: string }) => {
    try {
      setLoading(true);
      setError(null);
      await loginUseCase.execute(credentials);
      setSessionExpired(false);
      await refreshUser();
      window.dispatchEvent(new CustomEvent('nexpay_auth_login'));
    } catch (err: any) {
      setError(err.message || 'Sign in failed.');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const register = async (payload: { email: string; password: string; fullName: string; role?: 'Customer' | 'Merchant' }) => {
    try {
      setLoading(true);
      setError(null);
      await registerUseCase.execute(payload);
      setSessionExpired(false);
      await refreshUser();
      window.dispatchEvent(new CustomEvent('nexpay_auth_login'));
    } catch (err: any) {
      setError(err.message || 'Registration failed.');
      throw err;
    } finally {
      setLoading(false);
    }
  };

  const logout = () => {
    TokenStorage.clear();
    setUser(null);
    setSessionExpired(false);
    window.dispatchEvent(new CustomEvent('nexpay_auth_logout', { detail: { expired: false } }));
  };

  const clearError = () => setError(null);
  const clearSessionExpired = () => setSessionExpired(false);

  return {
    user,
    isAuthenticated: !!user,
    loading,
    error,
    sessionExpired,
    login,
    register,
    logout,
    refreshUser,
    clearError,
    clearSessionExpired,
  };
};
