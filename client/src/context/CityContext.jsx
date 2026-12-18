import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import api from '../services/api';
import { useAuth } from './AuthContext';

const CityContext = createContext(null);

export const CityProvider = ({ children }) => {
  const { user, isAuthenticated, setUser } = useAuth();
  const [selectedCity, setSelectedCity] = useState(
    () => localStorage.getItem('imovies_city') || 'Hyderabad'
  );
  const [cities, setCities] = useState([]);
  const [cityModalOpen, setCityModalOpen] = useState(false);

  const fetchCities = useCallback(async () => {
    try {
      const { data } = await api.get('/theatres/cities');
      setCities(data.cities || []);
    } catch {
      // ignore initial error
    }
  }, []);

  useEffect(() => {
    fetchCities();
  }, [fetchCities]);

  // Sync user's saved city when authenticated and local choice wasn't explicitly set
  useEffect(() => {
    if (user?.city && !localStorage.getItem('imovies_city')) {
      setSelectedCity(user.city);
      localStorage.setItem('imovies_city', user.city);
    }
  }, [user?.city]);

  const selectCity = useCallback(
    async (cityName) => {
      const clean = String(cityName || '').trim() || 'Hyderabad';
      setSelectedCity(clean);
      localStorage.setItem('imovies_city', clean);
      setCityModalOpen(false);

      if (isAuthenticated && clean !== 'All') {
        try {
          const { data } = await api.put('/auth/profile', { city: clean });
          if (data?.user) setUser(data.user);
        } catch {
          // non-blocking profile sync
        }
      }
    },
    [isAuthenticated, setUser]
  );

  return (
    <CityContext.Provider
      value={{
        selectedCity,
        selectCity,
        cities,
        refreshCities: fetchCities,
        cityModalOpen,
        setCityModalOpen,
      }}
    >
      {children}
    </CityContext.Provider>
  );
};

export const useCity = () => {
  const ctx = useContext(CityContext);
  if (!ctx) throw new Error('useCity must be used inside CityProvider');
  return ctx;
};
