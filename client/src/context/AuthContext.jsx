import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api, { setStoredTokens, clearStoredTokens } from '../services/api';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchCurrentUser = useCallback(async () => {
    try {
      const { data } = await api.get('/auth/me');
      setUser(data.user);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchCurrentUser();
  }, [fetchCurrentUser]);

  const login = async (credentials) => {
    const { data } = await api.post('/auth/login', credentials);
    if (data?.accessToken || data?.refreshToken) {
      setStoredTokens(data.accessToken, data.refreshToken);
    }
    setUser(data.user);
    return data;
  };

  const register = async (payload) => {
    const { data } = await api.post('/auth/register', payload);
    if (data?.accessToken || data?.refreshToken) {
      setStoredTokens(data.accessToken, data.refreshToken);
    }
    setUser(data.user);
    return data;
  };

  const logout = async () => {
    try {
      await api.post('/auth/logout');
    } finally {
      clearStoredTokens();
      setUser(null);
    }
  };

  const toggleSaveMovie = async (movieId) => {
    const { data } = await api.post(`/auth/saved-movies/${movieId}`);
    await fetchCurrentUser();
    return data;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        setUser,
        loading,
        isAuthenticated: Boolean(user),
        isAdmin: user?.role === 'admin',
        login,
        register,
        logout,
        refreshUser: fetchCurrentUser,
        toggleSaveMovie,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
