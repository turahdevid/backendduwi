import axios, { AxiosInstance, AxiosRequestConfig, AxiosResponse } from 'axios';
import { LoginCredentials, RegisterData, Device, Location, DeviceStats } from '../types';

const API_URL =
  process.env.REACT_APP_API_URL ||
  (typeof window !== 'undefined'
    ? `${window.location.protocol}//${window.location.hostname}:5050/api/v1`
    : 'http://localhost:5050/api/v1');

class ApiService {
  private api: AxiosInstance;

  constructor() {
    this.api = axios.create({
      baseURL: API_URL,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    // Add request interceptor to add auth token to requests
    this.api.interceptors.request.use((config) => {
      const token = localStorage.getItem('token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    });
  }

  // Auth endpoints
  async login(credentials: LoginCredentials): Promise<{ token: string; user: any }> {
    const { data } = await this.api.post('/auth/login', credentials);
    return data;
  }

  async register(userData: RegisterData): Promise<{ token: string; user: any }> {
    const { data } = await this.api.post('/auth/register', userData);
    return data;
  }

  async getCurrentUser(): Promise<any> {
    const { data } = await this.api.get('/auth/me');
    return data;
  }

  // Device endpoints
  async getDevices(params?: Record<string, any>): Promise<{ data: Device[]; count: number; pagination: any }> {
    const { data } = await this.api.get('/devices', { params });
    return data;
  }

  async getDevice(deviceId: string): Promise<Device> {
    const { data } = await this.api.get(`/devices/${deviceId}`);
    return data.data;
  }

  async createDevice(deviceData: Partial<Device>): Promise<Device> {
    const { data } = await this.api.post('/devices', deviceData);
    return data.data;
  }

  async updateDevice(deviceId: string, deviceData: Partial<Device>): Promise<Device> {
    const { data } = await this.api.put(`/devices/${deviceId}`, deviceData);
    return data.data;
  }

  async deleteDevice(deviceId: string): Promise<void> {
    await this.api.delete(`/devices/${deviceId}`);
  }

  // Location endpoints
  async getDeviceLocations(deviceId: string, params?: Record<string, any>): Promise<{ data: Location[]; count: number }> {
    const { data } = await this.api.get(`/devices/${deviceId}/locations`, { params });
    return data;
  }

  // Device stats
  async getDeviceStats(deviceId: string): Promise<DeviceStats> {
    const { data } = await this.api.get(`/devices/${deviceId}/stats`);
    return data.data;
  }

  // Geofence endpoints
  async getDeviceGeofence(deviceId: string): Promise<any | null> {
    const { data } = await this.api.get(`/devices/${deviceId}/geofence`);
    return data.data || null;
  }

  async updateDeviceGeofence(deviceId: string, polygonGeoJson: any | null): Promise<any | null> {
    const body = polygonGeoJson === null ? { geofence: null } : polygonGeoJson;
    const { data } = await this.api.put(`/devices/${deviceId}/geofence`, body);
    return data.data || null;
  }

  // Send command to device
  async sendCommand(deviceId: string, command: string, payload: Record<string, any> = {}): Promise<boolean> {
    const { data } = await this.api.post(`/devices/${deviceId}/command`, { command, ...payload });
    return data.success;
  }

  // Generic request method for other API calls
  async request<T = any>(config: AxiosRequestConfig): Promise<AxiosResponse<T>> {
    return this.api.request<T>(config);
  }
}

export const apiService = new ApiService();
