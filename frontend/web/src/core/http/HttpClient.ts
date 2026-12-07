import axios, { type AxiosInstance, type AxiosRequestConfig } from 'axios';
import { TokenStorage } from '../storage/TokenStorage';
import { UnauthorizedError, AppError, NetworkError } from '../errors/AppError';

export interface IHttpClient {
  get<T>(url: string, config?: AxiosRequestConfig): Promise<T>;
  post<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T>;
  put<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T>;
}

interface RetriableConfig extends AxiosRequestConfig {
  _retry?: boolean;
}

export class AxiosHttpClient implements IHttpClient {
  private readonly client: AxiosInstance;
  private readonly baseURL: string;
  private refreshPromise: Promise<string | null> | null = null;

  constructor(baseURL: string = import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000') {
    this.baseURL = baseURL;
    this.client = axios.create({
      baseURL,
      headers: {
        'Content-Type': 'application/json',
      },
      timeout: 15000,
    });

    this.setupInterceptors();
  }

  private async tryRefreshToken(): Promise<string | null> {
    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    const refreshToken = TokenStorage.getRefreshToken();
    if (!refreshToken) {
      return null;
    }

    this.refreshPromise = axios
      .post<{ accessToken: string; refreshToken?: string }>(
        `${this.baseURL}/api/auth/refresh`,
        { refreshToken },
        { headers: { 'Content-Type': 'application/json' }, timeout: 10000 }
      )
      .then((res) => {
        if (res.data?.accessToken) {
          TokenStorage.setTokens(res.data.accessToken, res.data.refreshToken);
          return res.data.accessToken;
        }
        return null;
      })
      .catch(() => null)
      .finally(() => {
        this.refreshPromise = null;
      });

    return this.refreshPromise;
  }

  private setupInterceptors(): void {
    this.client.interceptors.request.use((config) => {
      const token = TokenStorage.getAccessToken();
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      config.headers['X-Correlation-ID'] = `fe-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
      return config;
    });

    this.client.interceptors.response.use(
      (response) => response,
      async (error) => {
        if (!error.response) {
          throw new NetworkError('Unable to connect to Nexpay API Gateway. Please check your connection or services.');
        }

        const status = error.response.status;
        const data = error.response.data;
        const originalConfig = (error.config || {}) as RetriableConfig;
        const isAuthEndpoint =
          typeof originalConfig.url === 'string' &&
          (originalConfig.url.includes('/api/auth/login') ||
            originalConfig.url.includes('/api/auth/register') ||
            originalConfig.url.includes('/api/auth/refresh'));

        if (status === 401 && !originalConfig._retry && !isAuthEndpoint) {
          originalConfig._retry = true;
          const newToken = await this.tryRefreshToken();
          if (newToken) {
            originalConfig.headers = {
              ...(originalConfig.headers || {}),
              Authorization: `Bearer ${newToken}`,
            };
            return this.client.request(originalConfig);
          }

          TokenStorage.clear();
          window.dispatchEvent(new CustomEvent('nexpay_auth_logout', { detail: { expired: true } }));
          throw new UnauthorizedError(data?.error || 'Your session has expired. Please sign in again.');
        }

        if (status === 401) {
          if (!isAuthEndpoint) {
            TokenStorage.clear();
            window.dispatchEvent(new CustomEvent('nexpay_auth_logout', { detail: { expired: true } }));
          }
          throw new UnauthorizedError(data?.error || 'Authentication failed.');
        }

        const message =
          data?.error ||
          (data?.errors ? Object.values(data.errors).flat().join(', ') : null) ||
          error.message ||
          'An unexpected server error occurred.';

        throw new AppError(message, 'API_ERROR', status);
      }
    );
  }

  async get<T>(url: string, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.client.get<T>(url, config);
    return response.data;
  }

  async post<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.client.post<T>(url, data, config);
    return response.data;
  }

  async put<T>(url: string, data?: unknown, config?: AxiosRequestConfig): Promise<T> {
    const response = await this.client.put<T>(url, data, config);
    return response.data;
  }
}

export const defaultHttpClient = new AxiosHttpClient();
