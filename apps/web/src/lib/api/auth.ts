import { AuthResponse, LoginRequest, RegisterRequest, User } from '@/shared';
import { apiClient } from './client';

export const authApi = {
  login: async (data: LoginRequest): Promise<AuthResponse> => {
    return apiClient.post('/auth/login', data);
  },

  register: async (data: RegisterRequest): Promise<AuthResponse> => {
    return apiClient.post('/auth/register', data);
  },

  logout: async (): Promise<void> => {
    return apiClient.post('/auth/logout');
  },

  refreshToken: async (refreshToken: string): Promise<AuthResponse> => {
    return apiClient.post('/auth/refresh', { refreshToken });
  },

  getProfile: async (): Promise<User> => {
    return apiClient.get('/auth/profile');
  },

  updateProfile: async (data: Partial<User>): Promise<User> => {
    return apiClient.patch('/auth/profile', data);
  },

  changePassword: async (data: { currentPassword: string; newPassword: string }): Promise<void> => {
    return apiClient.post('/auth/change-password', data);
  },

  forgotPassword: async (email: string): Promise<void> => {
    return apiClient.post('/auth/forgot-password', { email });
  },

  resetPassword: async (data: { token: string; password: string }): Promise<void> => {
    return apiClient.post('/auth/reset-password', data);
  },

  verifyEmail: async (token: string): Promise<void> => {
    return apiClient.post('/auth/verify-email', { token });
  },

  resendVerification: async (): Promise<void> => {
    return apiClient.post('/auth/resend-verification');
  },
};