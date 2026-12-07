import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import axiosInstance from '../api/axiosInstance';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem('unfazed_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshProfile = useCallback(async () => {
    const token = localStorage.getItem('unfazed_token');
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const { data } = await axiosInstance.get('/auth/me');
      setProfile(data.profile);
      const nextUser = {
        id: data.profile._id,
        role: data.role,
        name: data.profile.name,
        email: data.profile.email,
        slug: data.profile.slug,
        therapist_id: data.profile.therapist_id?._id || data.profile.therapist_id,
        therapist_slug: data.profile.therapist_id?.slug,
      };
      setUser(nextUser);
      localStorage.setItem('unfazed_user', JSON.stringify(nextUser));
    } catch {
      localStorage.removeItem('unfazed_token');
      localStorage.removeItem('unfazed_user');
      setUser(null);
      setProfile(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshProfile();
  }, [refreshProfile]);

  const saveSession = (token, userData) => {
    localStorage.setItem('unfazed_token', token);
    localStorage.setItem('unfazed_user', JSON.stringify(userData));
    setUser(userData);
    refreshProfile();
  };

  const logout = () => {
    localStorage.removeItem('unfazed_token');
    localStorage.removeItem('unfazed_user');
    setUser(null);
    setProfile(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        saveSession,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
