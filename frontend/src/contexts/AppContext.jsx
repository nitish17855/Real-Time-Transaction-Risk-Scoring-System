import React, { createContext, useContext, useState, useEffect } from 'react';
import { apiClient, setLogListener } from '../api/client';

const AppContext = createContext();

export const AppProvider = ({ children }) => {
  const [activeTab, setActiveTab] = useState('overview');
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(localStorage.getItem('token') || null);
  const [accountSummary, setAccountSummary] = useState(null);
  const [health, setHealth] = useState({ status: 'CHECKING' });
  const [readiness, setReadiness] = useState({ ready: false });
  const [logs, setLogs] = useState([]);
  const [isDemoRunning, setIsDemoRunning] = useState(false);
  const [lastTransaction, setLastTransaction] = useState(null);

  // Hook into API Client Logging Stream
  useEffect(() => {
    setLogListener((newLog) => {
      setLogs((prev) => [newLog, ...prev].slice(0, 50));
    });
  }, []);

  // Poll Health & Readiness Endpoints
  const checkHealth = async () => {
    try {
      const res = await apiClient.get('/health');
      setHealth(res.data.data);
    } catch (e) {
      setHealth({ status: 'DOWN', error: e.message });
    }

    try {
      const resReady = await apiClient.get('/ready');
      setReadiness(resReady.data.data);
    } catch (e) {
      setReadiness({ ready: false, error: e.message });
    }
  };

  useEffect(() => {
    checkHealth();
    const interval = setInterval(checkHealth, 15000);
    return () => clearInterval(interval);
  }, []);

  // Auto-login or Fetch Account Data if Token Exists
  const fetchAccountSummary = async (authToken = token) => {
    if (!authToken) return;
    try {
      const res = await apiClient.get('/api/v1/accounts/me', {
        headers: { Authorization: `Bearer ${authToken}` }
      });
      setAccountSummary(res.data.data);
    } catch (e) {
      console.warn('Failed to fetch account summary:', e.message);
    }
  };

  // Ensure an authenticated session exists for testing APIs
  const initDemoSession = async () => {
    if (token) {
      fetchAccountSummary(token);
      return;
    }

    try {
      const demoEmail = 'demo.user@banking.local';
      const demoPassword = 'DemoPassword123!';

      // Try login
      try {
        const loginRes = await apiClient.post('/api/v1/auth/login', {
          email: demoEmail,
          password: demoPassword,
        });
        const newToken = loginRes.data.data.token;
        setToken(newToken);
        setUser(loginRes.data.data.user);
        localStorage.setItem('token', newToken);
        fetchAccountSummary(newToken);
        return;
      } catch (err) {
        // Register if user doesn't exist
        const regRes = await apiClient.post('/api/v1/auth/register', {
          fullName: 'Demo Customer',
          email: demoEmail,
          password: demoPassword,
        });
        const newToken = regRes.data.data.token;
        setToken(newToken);
        setUser(regRes.data.data.user);
        localStorage.setItem('token', newToken);
        fetchAccountSummary(newToken);
      }
    } catch (err) {
      console.warn('Failed auto demo session init:', err.message);
    }
  };

  useEffect(() => {
    initDemoSession();
  }, []);

  const loginUser = (userData, userToken) => {
    setUser(userData);
    setToken(userToken);
    localStorage.setItem('token', userToken);
    fetchAccountSummary();
  };

  const logoutUser = () => {
    setUser(null);
    setToken(null);
    setAccountSummary(null);
    localStorage.removeItem('token');
  };

  return (
    <AppContext.Provider
      value={{
        activeTab,
        setActiveTab,
        user,
        token,
        accountSummary,
        setAccountSummary,
        health,
        readiness,
        logs,
        setLogs,
        loginUser,
        logoutUser,
        fetchAccountSummary,
        checkHealth,
        isDemoRunning,
        setIsDemoRunning,
        lastTransaction,
        setLastTransaction,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => useContext(AppContext);
