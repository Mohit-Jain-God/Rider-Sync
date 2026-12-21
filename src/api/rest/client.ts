import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { getApiBaseUrl, getApiBaseUrlCandidates } from '../../utils/networkConfig';

function getFreshApiBaseUrls(): string[] {
  return getApiBaseUrlCandidates();
}

function getPreferredApiBaseUrl(): string {
  return getFreshApiBaseUrls()[0] ?? getApiBaseUrl();
}

export const apiClient = axios.create({
  baseURL: getPreferredApiBaseUrl(),
  timeout: 12000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor: attach token
apiClient.interceptors.request.use(async (config) => {
  try {
    const token = await SecureStore.getItemAsync('access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    } else {
      config.headers.delete('Authorization');
    }
  } catch (error) {
    console.warn('Error reading token', error);
  }

  if (!config.baseURL) {
    config.baseURL = getPreferredApiBaseUrl();
  }
  return config;
});

// Response interceptor: handle token refresh
apiClient.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const apiBaseUrls = getFreshApiBaseUrls();
    const currentBase = (originalRequest?.baseURL || getPreferredApiBaseUrl()).replace(/\/+$/, '');

    if (!error.response && originalRequest) {
      const attempts = Number(originalRequest._networkRetryAttempted ?? 0);
      if (attempts < Math.max(apiBaseUrls.length, 2)) {
        for (const candidate of apiBaseUrls) {
          const normalizedCandidate = candidate.replace(/\/+$/, '');
          if (normalizedCandidate === currentBase) {
            continue;
          }

          try {
            return await apiClient.request({
              ...originalRequest,
              baseURL: candidate,
              _networkRetryAttempted: attempts + 1,
            });
          } catch (retryError: any) {
            if (retryError.response) {
              return Promise.reject(retryError);
            }
          }
        }
      }

      if (!originalRequest._startupBackoffRetried) {
        await new Promise((resolve) => setTimeout(resolve, 1200));
        try {
          return await apiClient.request({
            ...originalRequest,
            baseURL: getPreferredApiBaseUrl(),
            _startupBackoffRetried: true,
            _networkRetryAttempted: attempts + 1,
          });
        } catch (retryError: any) {
          if (retryError.response) {
            return Promise.reject(retryError);
          }
        }
      }
    }

    if (error.response?.status === 401 && originalRequest && !originalRequest._retry) {
      originalRequest._retry = true;
      try {
        const refreshToken = await SecureStore.getItemAsync('refresh_token');
        if (refreshToken) {
          const res = await axios.post(`${getPreferredApiBaseUrl()}/auth/refresh`, { refreshToken });
          if (res.data.success && res.data.data.accessToken) {
            await SecureStore.setItemAsync('access_token', res.data.data.accessToken);
            apiClient.defaults.headers.common.Authorization = `Bearer ${res.data.data.accessToken}`;
            return apiClient(originalRequest);
          }
        }
      } catch (refreshError) {
        // Refresh failed, prompt logout (handled via AuthContext normally)
        console.warn('Refresh token failed');
        delete apiClient.defaults.headers.common.Authorization;
        await SecureStore.deleteItemAsync('access_token');
        await SecureStore.deleteItemAsync('refresh_token');
      }
    }
    return Promise.reject(error);
  }
);
