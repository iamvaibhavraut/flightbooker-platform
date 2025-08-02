import request from 'supertest';
import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { authController } from '@/controllers/auth';
import { ApiTestHelper, TimeHelper } from '../utils/test-helpers';
import { testUsers, testTokens } from '../utils/test-fixtures';

// Mock dependencies
jest.mock('bcryptjs');
jest.mock('jsonwebtoken');
jest.mock('@/server', () => ({
  prisma: {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    session: {
      create: jest.fn(),
      deleteMany: jest.fn(),
      findFirst: jest.fn(),
      update: jest.fn(),
    },
  },
}));

const { prisma } = require('@/server');

// Mock middleware
jest.mock('@/middleware/error', () => ({
  asyncHandler: (fn: any) => fn,
  createError: (message: string, status: number, code: string) => {
    const error = new Error(message) as any;
    error.status = status;
    error.code = code;
    return error;
  },
}));

jest.mock('@/config', () => ({
  JWT_SECRET: 'test-secret',
  JWT_EXPIRES_IN: '1h',
  JWT_REFRESH_EXPIRES_IN: '7d',
}));

const mockedBcrypt = bcrypt as jest.Mocked<typeof bcrypt>;
const mockedJwt = jwt as jest.Mocked<typeof jwt>;

describe('AuthController', () => {
  let app: express.Application;
  let apiHelper: ApiTestHelper;

  beforeEach(() => {
    app = express();
    app.use(express.json());

    // Set up routes
    app.post('/auth/register', authController.register);
    app.post('/auth/login', authController.login);
    app.post('/auth/logout', authController.logout);
    app.post('/auth/refresh-token', authController.refreshToken);
    app.get('/auth/profile', authController.getProfile);
    app.put('/auth/profile', authController.updateProfile);
    app.post('/auth/change-password', authController.changePassword);
    app.post('/auth/forgot-password', authController.forgotPassword);

    apiHelper = new ApiTestHelper(app);

    // Reset all mocks
    jest.clearAllMocks();
  });

  describe('POST /auth/register', () => {
    const validRegistrationData = {
      email: 'newuser@example.com',
      password: 'password123',
      firstName: 'John',
      lastName: 'Doe',
      phone: '+1234567890',
      dateOfBirth: '1990-01-01',
    };

    beforeEach(() => {
      mockedBcrypt.hash.mockResolvedValue('hashed_password' as never);
      mockedJwt.sign
        .mockReturnValueOnce('access_token' as never)
        .mockReturnValueOnce('refresh_token' as never);
    });

    it('should register a new user successfully', async () => {
      const mockCreatedUser = {
        id: 'user-new',
        email: validRegistrationData.email,
        firstName: validRegistrationData.firstName,
        lastName: validRegistrationData.lastName,
        phone: validRegistrationData.phone,
        dateOfBirth: new Date(validRegistrationData.dateOfBirth),
        password: 'hashed_password',
        profile: {},
        preferences: {},
      };

      prisma.user.findUnique.mockResolvedValue(null); // User doesn't exist
      prisma.user.create.mockResolvedValue(mockCreatedUser);
      prisma.session.create.mockResolvedValue({});

      const response = await request(app)
        .post('/auth/register')
        .send(validRegistrationData);

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.user).toEqual(
        expect.objectContaining({
          email: validRegistrationData.email,
          firstName: validRegistrationData.firstName,
          lastName: validRegistrationData.lastName,
        })
      );
      expect(response.body.data.user.password).toBeUndefined();
      expect(response.body.data.accessToken).toBe('access_token');
      expect(response.body.data.refreshToken).toBe('refresh_token');

      expect(mockedBcrypt.hash).toHaveBeenCalledWith('password123', 12);
      expect(prisma.user.create).toHaveBeenCalledWith({
        data: {
          email: validRegistrationData.email,
          password: 'hashed_password',
          firstName: validRegistrationData.firstName,
          lastName: validRegistrationData.lastName,
          phone: validRegistrationData.phone,
          dateOfBirth: new Date(validRegistrationData.dateOfBirth),
          profile: { create: {} },
          preferences: { create: {} },
        },
        include: {
          profile: true,
          preferences: true,
        },
      });
    });

    it('should fail if user already exists', async () => {
      prisma.user.findUnique.mockResolvedValue(testUsers.regularUser);

      const response = await request(app)
        .post('/auth/register')
        .send(validRegistrationData);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('User already exists with this email');
      expect(prisma.user.create).not.toHaveBeenCalled();
    });

    it('should generate JWT tokens correctly', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue({ id: 'user-new', ...validRegistrationData } as any);
      prisma.session.create.mockResolvedValue({});

      await request(app).post('/auth/register').send(validRegistrationData);

      expect(mockedJwt.sign).toHaveBeenCalledWith(
        { userId: 'user-new', type: 'access' },
        'test-secret',
        { expiresIn: '1h' }
      );
      expect(mockedJwt.sign).toHaveBeenCalledWith(
        { userId: 'user-new', type: 'refresh' },
        'test-secret',
        { expiresIn: '7d' }
      );
    });

    it('should create user session', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue({ id: 'user-new' } as any);
      prisma.session.create.mockResolvedValue({});

      await request(app).post('/auth/register').send(validRegistrationData);

      expect(prisma.session.create).toHaveBeenCalledWith({
        data: {
          userId: 'user-new',
          token: 'access_token',
          refreshToken: 'refresh_token',
          expiresAt: expect.any(Date),
        },
      });
    });
  });

  describe('POST /auth/login', () => {
    const loginData = {
      email: 'test@example.com',
      password: 'password123',
    };

    beforeEach(() => {
      mockedJwt.sign
        .mockReturnValueOnce('access_token' as never)
        .mockReturnValueOnce('refresh_token' as never);
    });

    it('should login user successfully', async () => {
      const mockUser = {
        ...testUsers.regularUser,
        password: 'hashed_password',
        profile: {},
        preferences: {},
      };

      prisma.user.findUnique.mockResolvedValue(mockUser);
      mockedBcrypt.compare.mockResolvedValue(true as never);
      prisma.session.create.mockResolvedValue({});

      const response = await request(app).post('/auth/login').send(loginData);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.user.email).toBe(loginData.email);
      expect(response.body.data.user.password).toBeUndefined();
      expect(response.body.data.accessToken).toBe('access_token');
      expect(response.body.data.refreshToken).toBe('refresh_token');

      expect(mockedBcrypt.compare).toHaveBeenCalledWith('password123', 'hashed_password');
    });

    it('should fail with invalid email', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      const response = await request(app).post('/auth/login').send(loginData);

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Invalid credentials');
      expect(mockedBcrypt.compare).not.toHaveBeenCalled();
    });

    it('should fail with invalid password', async () => {
      prisma.user.findUnique.mockResolvedValue({
        ...testUsers.regularUser,
        password: 'hashed_password',
      });
      mockedBcrypt.compare.mockResolvedValue(false as never);

      const response = await request(app).post('/auth/login').send(loginData);

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Invalid credentials');
    });
  });

  describe('POST /auth/logout', () => {
    it('should logout user successfully', async () => {
      const token = apiHelper.generateAuthToken('user-1');
      
      // Mock middleware to add user to request
      app.use((req: any, res, next) => {
        req.user = { id: 'user-1', email: 'test@example.com' };
        next();
      });

      prisma.session.deleteMany.mockResolvedValue({});

      const response = await request(app)
        .post('/auth/logout')
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Logout successful');

      expect(prisma.session.deleteMany).toHaveBeenCalledWith({
        where: {
          userId: 'user-1',
          token,
        },
      });
    });
  });

  describe('POST /auth/refresh-token', () => {
    const refreshTokenData = {
      refreshToken: 'valid_refresh_token',
    };

    it('should refresh token successfully', async () => {
      const mockDecodedToken = { userId: 'user-1', type: 'refresh' };
      const mockSession = {
        id: 'session-1',
        userId: 'user-1',
        user: {
          ...testUsers.regularUser,
          password: 'hashed_password',
          profile: {},
          preferences: {},
        },
      };

      mockedJwt.verify.mockReturnValue(mockDecodedToken as never);
      mockedJwt.sign
        .mockReturnValueOnce('new_access_token' as never)
        .mockReturnValueOnce('new_refresh_token' as never);
      prisma.session.findFirst.mockResolvedValue(mockSession);
      prisma.session.update.mockResolvedValue({});

      const response = await request(app)
        .post('/auth/refresh-token')
        .send(refreshTokenData);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.accessToken).toBe('new_access_token');
      expect(response.body.data.refreshToken).toBe('new_refresh_token');
      expect(response.body.data.user.password).toBeUndefined();

      expect(mockedJwt.verify).toHaveBeenCalledWith('valid_refresh_token', 'test-secret');
      expect(prisma.session.update).toHaveBeenCalledWith({
        where: { id: 'session-1' },
        data: {
          token: 'new_access_token',
          refreshToken: 'new_refresh_token',
          expiresAt: expect.any(Date),
        },
      });
    });

    it('should fail with missing refresh token', async () => {
      const response = await request(app).post('/auth/refresh-token').send({});

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Refresh token is required');
    });

    it('should fail with invalid refresh token', async () => {
      mockedJwt.verify.mockImplementation(() => {
        throw new Error('Invalid token');
      });

      const response = await request(app)
        .post('/auth/refresh-token')
        .send(refreshTokenData);

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Invalid refresh token');
    });

    it('should fail with expired session', async () => {
      const mockDecodedToken = { userId: 'user-1', type: 'refresh' };
      
      mockedJwt.verify.mockReturnValue(mockDecodedToken as never);
      prisma.session.findFirst.mockResolvedValue(null); // Session not found or expired

      const response = await request(app)
        .post('/auth/refresh-token')
        .send(refreshTokenData);

      expect(response.status).toBe(401);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Invalid refresh token');
    });
  });

  describe('GET /auth/profile', () => {
    it('should get user profile successfully', async () => {
      const mockUser = {
        ...testUsers.regularUser,
        password: 'hashed_password',
        profile: {},
        preferences: {},
      };

      // Mock middleware to add user to request
      app.use((req: any, res, next) => {
        req.user = { id: 'user-1' };
        next();
      });

      prisma.user.findUnique.mockResolvedValue(mockUser);

      const response = await request(app).get('/auth/profile');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.email).toBe(testUsers.regularUser.email);
      expect(response.body.data.password).toBeUndefined();

      expect(prisma.user.findUnique).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        include: {
          profile: true,
          preferences: true,
        },
      });
    });

    it('should fail if user not found', async () => {
      app.use((req: any, res, next) => {
        req.user = { id: 'user-1' };
        next();
      });

      prisma.user.findUnique.mockResolvedValue(null);

      const response = await request(app).get('/auth/profile');

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('User not found');
    });
  });

  describe('PUT /auth/profile', () => {
    const updateData = {
      firstName: 'Updated',
      lastName: 'Name',
      phone: '+9876543210',
      dateOfBirth: '1985-05-15',
    };

    it('should update user profile successfully', async () => {
      const mockUpdatedUser = {
        ...testUsers.regularUser,
        ...updateData,
        dateOfBirth: new Date(updateData.dateOfBirth),
        password: 'hashed_password',
        profile: {},
        preferences: {},
      };

      app.use((req: any, res, next) => {
        req.user = { id: 'user-1' };
        next();
      });

      prisma.user.update.mockResolvedValue(mockUpdatedUser);

      const response = await request(app).put('/auth/profile').send(updateData);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.firstName).toBe('Updated');
      expect(response.body.data.lastName).toBe('Name');
      expect(response.body.data.password).toBeUndefined();

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: {
          firstName: 'Updated',
          lastName: 'Name',
          phone: '+9876543210',
          dateOfBirth: new Date('1985-05-15'),
        },
        include: {
          profile: true,
          preferences: true,
        },
      });
    });

    it('should update only provided fields', async () => {
      const partialUpdate = { firstName: 'NewFirst' };

      app.use((req: any, res, next) => {
        req.user = { id: 'user-1' };
        next();
      });

      prisma.user.update.mockResolvedValue({
        ...testUsers.regularUser,
        firstName: 'NewFirst',
      } as any);

      await request(app).put('/auth/profile').send(partialUpdate);

      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: { firstName: 'NewFirst' },
        include: {
          profile: true,
          preferences: true,
        },
      });
    });
  });

  describe('POST /auth/change-password', () => {
    const changePasswordData = {
      currentPassword: 'oldpassword',
      newPassword: 'newpassword123',
    };

    it('should change password successfully', async () => {
      const mockUser = {
        ...testUsers.regularUser,
        password: 'hashed_old_password',
      };

      app.use((req: any, res, next) => {
        req.user = { id: 'user-1' };
        next();
      });

      prisma.user.findUnique.mockResolvedValue(mockUser);
      mockedBcrypt.compare.mockResolvedValue(true as never);
      mockedBcrypt.hash.mockResolvedValue('hashed_new_password' as never);
      prisma.user.update.mockResolvedValue({});
      prisma.session.deleteMany.mockResolvedValue({});

      const response = await request(app)
        .post('/auth/change-password')
        .send(changePasswordData);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('Password changed successfully. Please log in again.');

      expect(mockedBcrypt.compare).toHaveBeenCalledWith('oldpassword', 'hashed_old_password');
      expect(mockedBcrypt.hash).toHaveBeenCalledWith('newpassword123', 12);
      expect(prisma.user.update).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        data: { password: 'hashed_new_password' },
      });
      expect(prisma.session.deleteMany).toHaveBeenCalledWith({
        where: { userId: 'user-1' },
      });
    });

    it('should fail with incorrect current password', async () => {
      app.use((req: any, res, next) => {
        req.user = { id: 'user-1' };
        next();
      });

      prisma.user.findUnique.mockResolvedValue({
        ...testUsers.regularUser,
        password: 'hashed_password',
      });
      mockedBcrypt.compare.mockResolvedValue(false as never);

      const response = await request(app)
        .post('/auth/change-password')
        .send(changePasswordData);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Current password is incorrect');
      expect(prisma.user.update).not.toHaveBeenCalled();
    });
  });

  describe('POST /auth/forgot-password', () => {
    it('should always return success to prevent email enumeration', async () => {
      const response = await request(app)
        .post('/auth/forgot-password')
        .send({ email: 'test@example.com' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toContain('If an account with that email exists');
    });

    it('should work for existing users', async () => {
      prisma.user.findUnique.mockResolvedValue(testUsers.regularUser);

      const response = await request(app)
        .post('/auth/forgot-password')
        .send({ email: 'test@example.com' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });

    it('should work for non-existing users', async () => {
      prisma.user.findUnique.mockResolvedValue(null);

      const response = await request(app)
        .post('/auth/forgot-password')
        .send({ email: 'nonexistent@example.com' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });
  });

  describe('error handling', () => {
    it('should handle database errors during registration', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockRejectedValue(new Error('Database error'));

      const response = await request(app).post('/auth/register').send({
        email: 'test@example.com',
        password: 'password',
        firstName: 'Test',
        lastName: 'User',
      });

      expect(response.status).toBe(500);
      expect(response.body.success).toBe(false);
    });

    it('should handle JWT signing errors', async () => {
      prisma.user.findUnique.mockResolvedValue(null);
      prisma.user.create.mockResolvedValue(testUsers.regularUser as any);
      mockedJwt.sign.mockImplementation(() => {
        throw new Error('JWT error');
      });

      const response = await request(app).post('/auth/register').send({
        email: 'test@example.com',
        password: 'password',
        firstName: 'Test',
        lastName: 'User',
      });

      expect(response.status).toBe(500);
    });

    it('should handle bcrypt errors', async () => {
      mockedBcrypt.hash.mockRejectedValue(new Error('Bcrypt error') as never);

      const response = await request(app).post('/auth/register').send({
        email: 'test@example.com',
        password: 'password',
        firstName: 'Test',
        lastName: 'User',
      });

      expect(response.status).toBe(500);
    });
  });
});