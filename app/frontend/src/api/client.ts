/**
 * Centralized Axios client for backend API communication.
 * All API calls should use this configured instance.
 */

import axios from 'axios';
import { API_CONFIG } from '../config/constants';

/**
 * Configured Axios instance with backend base URL and timeout.
 */
export const apiClient = axios.create({
  baseURL: API_CONFIG.baseURL,
  timeout: API_CONFIG.timeout,
  headers: {
    'Accept': 'application/json',
  },
});

/**
 * Request interceptor for adding authentication or logging (future use).
 */
apiClient.interceptors.request.use(
  (config) => {
    // Add request ID for tracking (optional)
    if (!config.headers['X-Request-ID']) {
      config.headers['X-Request-ID'] = `req_${Date.now()}_${Math.random().toString(36).substring(7)}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

/**
 * Response interceptor for centralized error handling.
 */
apiClient.interceptors.response.use(
  (response) => {
    return response;
  },
  (error) => {
    // Centralized error handling
    if (error.response) {
      // Server responded with error status
      console.error('API Error Response:', error.response.status, error.response.data);
    } else if (error.request) {
      // Request made but no response received
      console.error('API No Response:', error.message);
    } else {
      // Error setting up the request
      console.error('API Request Error:', error.message);
    }
    return Promise.reject(error);
  }
);
