import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL ||
  (import.meta.env.DEV ? `${window.location.protocol}//${window.location.hostname}:8000` : '/api');

// In-Memory Token Store (No localStorage / sessionStorage saved on client disk)
let inMemoryToken = null;

export const setAuthToken = (token) => {
  inMemoryToken = token;
};

export const getAuthToken = () => {
  return inMemoryToken;
};

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor to attach in-memory JWT token dynamically
api.interceptors.request.use(
  (config) => {
    if (inMemoryToken) {
      config.headers.Authorization = `Bearer ${inMemoryToken}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && inMemoryToken && !error.config?.url?.startsWith('/auth/')) {
      setAuthToken(null);
      window.dispatchEvent(new Event('kogn:session-expired'));
    }
    return Promise.reject(error);
  }
);

export default api;
