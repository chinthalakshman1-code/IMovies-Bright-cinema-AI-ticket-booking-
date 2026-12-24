import axios from 'axios';

const baseURL = import.meta.env.VITE_API_URL || '/api';

const ACCESS_TOKEN_KEY = 'imovies_access_token';
const REFRESH_TOKEN_KEY = 'imovies_refresh_token';

export const getStoredAccessToken = () => {
  try {
    return localStorage.getItem(ACCESS_TOKEN_KEY) || '';
  } catch {
    return '';
  }
};

export const setStoredTokens = (accessToken, refreshToken) => {
  try {
    if (accessToken) localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    if (refreshToken) localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  } catch {
    // ignore storage quota errors
  }
};

export const clearStoredTokens = () => {
  try {
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
};

const api = axios.create({
  baseURL,
  withCredentials: true,
  timeout: 45000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = getStoredAccessToken();
  if (token && !config.headers?.Authorization) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

let isRefreshing = false;
let failedQueue = [];

const processQueue = (error, token = '') => {
  failedQueue.forEach((prom) => {
    if (error) prom.reject(error);
    else prom.resolve(token);
  });
  failedQueue = [];
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    if (!originalRequest) {
      return Promise.reject(error);
    }

    // Retry transient GET errors once (e.g., Render free-tier cold start wake-up)
    const status = error.response?.status;
    const isColdStartTransient =
      originalRequest.method?.toLowerCase() === 'get' &&
      !originalRequest._coldRetry &&
      (!error.response || status === 502 || status === 503 || status === 504);

    if (isColdStartTransient) {
      originalRequest._coldRetry = true;
      await new Promise((r) => setTimeout(r, 1800));
      return api(originalRequest);
    }

    if (
      status === 401 &&
      !originalRequest._retry &&
      !originalRequest.url?.includes('/auth/login') &&
      !originalRequest.url?.includes('/auth/register') &&
      !originalRequest.url?.includes('/auth/refresh')
    ) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((newToken) => {
          if (newToken) {
            originalRequest.headers.Authorization = `Bearer ${newToken}`;
          }
          return api(originalRequest);
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const storedRefresh = localStorage.getItem(REFRESH_TOKEN_KEY) || '';
        const { data } = await api.post('/auth/refresh', storedRefresh ? { refreshToken: storedRefresh } : {});
        if (data?.accessToken || data?.refreshToken) {
          setStoredTokens(data.accessToken, data.refreshToken);
        }
        processQueue(null, data?.accessToken || getStoredAccessToken());
        return api(originalRequest);
      } catch (refreshError) {
        clearStoredTokens();
        processQueue(refreshError);
        return Promise.reject(error);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export const getErrorMessage = (err, fallback = 'Something went wrong') =>
  err?.response?.data?.message || err?.message || fallback;

export default api;
