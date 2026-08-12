import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
  timeout: 10000,
});

let logListener = null;

export const setLogListener = (listener) => {
  logListener = listener;
};

// Request Interceptor: Attach Token & Correlation ID
apiClient.interceptors.request.use(
  (config) => {
    config.metadata = { startTime: Date.now() };

    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    if (!config.headers['x-request-id']) {
      config.headers['x-request-id'] = `req_${Math.random().toString(36).substr(2, 9)}`;
    }

    return config;
  },
  (error) => Promise.reject(error)
);

// Response Interceptor: Capture Metrics & Dispatch to Dev Console Stream
apiClient.interceptors.response.use(
  (response) => {
    const latencyMs = Date.now() - (response.config.metadata?.startTime || Date.now());
    response.latencyMs = latencyMs;

    if (logListener) {
      logListener({
        id: Math.random().toString(36).substring(2),
        timestamp: new Date().toISOString(),
        requestId: response.headers['x-request-id'] || response.config.headers['x-request-id'],
        method: response.config.method.toUpperCase(),
        endpoint: response.config.url,
        status: response.status,
        latencyMs,
        requestBody: response.config.data ? JSON.parse(response.config.data) : null,
        requestHeaders: response.config.headers,
        responseHeaders: response.headers,
        responseBody: response.data,
      });
    }

    return response;
  },
  (error) => {
    const latencyMs = Date.now() - (error.config?.metadata?.startTime || Date.now());
    const response = error.response;

    if (logListener && error.config) {
      logListener({
        id: Math.random().toString(36).substring(2),
        timestamp: new Date().toISOString(),
        requestId: error.config.headers['x-request-id'] || 'unknown',
        method: error.config.method?.toUpperCase() || 'GET',
        endpoint: error.config.url,
        status: response?.status || 500,
        latencyMs,
        requestBody: error.config.data ? JSON.parse(error.config.data) : null,
        requestHeaders: error.config.headers,
        responseHeaders: response?.headers || {},
        responseBody: response?.data || { error: error.message },
        isError: true,
      });
    }

    return Promise.reject(error);
  }
);
