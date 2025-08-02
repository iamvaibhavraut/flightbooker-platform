import request from 'supertest';
import { Application } from 'express';
import jwt from 'jsonwebtoken';
import { testUsers, testTokens } from './test-fixtures';

// HTTP testing helpers
export class ApiTestHelper {
  constructor(private app: Application) {}

  // Authentication helpers
  generateAuthToken(userId: string, role: string = 'USER'): string {
    return jwt.sign(
      {
        sub: userId,
        email: `test-${userId}@example.com`,
        role,
      },
      process.env.JWT_SECRET || 'test-secret',
      { expiresIn: '1h' }
    );
  }

  createAuthenticatedRequest(method: 'get' | 'post' | 'put' | 'delete', endpoint: string, token?: string) {
    const req = request(this.app)[method](endpoint);
    if (token) {
      req.set('Authorization', `Bearer ${token}`);
    }
    return req;
  }

  // Common API test patterns
  async testUnauthorizedAccess(method: 'get' | 'post' | 'put' | 'delete', endpoint: string) {
    const response = await request(this.app)[method](endpoint);
    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
    return response;
  }

  async testInvalidToken(method: 'get' | 'post' | 'put' | 'delete', endpoint: string) {
    const response = await this.createAuthenticatedRequest(method, endpoint, 'invalid-token');
    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
    return response;
  }

  async testAdminOnlyEndpoint(endpoint: string, method: 'get' | 'post' | 'put' | 'delete' = 'get') {
    const userToken = this.generateAuthToken('user-1', 'USER');
    const adminToken = this.generateAuthToken('admin-1', 'ADMIN');

    // Test with regular user (should fail)
    const userResponse = await this.createAuthenticatedRequest(method, endpoint, userToken);
    expect(userResponse.status).toBe(403);

    // Test with admin (should succeed)
    const adminResponse = await this.createAuthenticatedRequest(method, endpoint, adminToken);
    expect(adminResponse.status).not.toBe(403);

    return { userResponse, adminResponse };
  }

  async testValidationErrors(method: 'post' | 'put', endpoint: string, invalidData: any, token?: string) {
    const response = await this.createAuthenticatedRequest(method, endpoint, token).send(invalidData);
    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
    expect(response.body.errors).toBeDefined();
    return response;
  }

  // Pagination testing
  async testPagination(endpoint: string, token?: string) {
    const page1 = await this.createAuthenticatedRequest('get', `${endpoint}?page=1&limit=5`, token);
    const page2 = await this.createAuthenticatedRequest('get', `${endpoint}?page=2&limit=5`, token);
    
    expect(page1.status).toBe(200);
    expect(page1.body.meta.pagination.page).toBe(1);
    expect(page1.body.meta.pagination.limit).toBe(5);
    
    if (page1.body.meta.pagination.totalPages > 1) {
      expect(page2.status).toBe(200);
      expect(page2.body.meta.pagination.page).toBe(2);
      expect(page1.body.data).not.toEqual(page2.body.data);
    }

    return { page1, page2 };
  }

  // Rate limiting testing
  async testRateLimit(endpoint: string, maxRequests: number = 100) {
    const requests = Array.from({ length: maxRequests + 5 }, () =>
      request(this.app).get(endpoint)
    );

    const responses = await Promise.all(requests);
    const rateLimitedResponses = responses.filter(r => r.status === 429);
    
    expect(rateLimitedResponses.length).toBeGreaterThan(0);
    return responses;
  }
}

// Database testing helpers
export class DatabaseTestHelper {
  constructor(private prisma: any) {}

  async clearAllTables() {
    const tablenames = await this.prisma.$queryRaw`
      SELECT tablename FROM pg_tables WHERE schemaname='public'
    `;

    const tables = tablenames
      .map(({ tablename }: any) => tablename)
      .filter((name: string) => name !== '_prisma_migrations');

    for (const table of tables) {
      await this.prisma.$executeRawUnsafe(`TRUNCATE TABLE "public"."${table}" CASCADE;`);
    }
  }

  async createTestUser(overrides = {}) {
    return this.prisma.user.create({
      data: {
        ...testUsers.regularUser,
        ...overrides,
        id: `user-${Date.now()}`,
        email: `test-${Date.now()}@example.com`,
      },
    });
  }

  async createTestFlight(overrides = {}) {
    return this.prisma.flight.create({
      data: {
        id: `flight-${Date.now()}`,
        flightNumber: `TEST${Math.floor(Math.random() * 1000)}`,
        airlineId: 'airline-1',
        aircraftId: 'aircraft-1',
        departureAirportId: 'airport-jfk',
        arrivalAirportId: 'airport-lax',
        departureTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        arrivalTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000 + 6 * 60 * 60 * 1000),
        duration: 360,
        price: 299.99,
        currency: 'USD',
        totalSeats: 180,
        availableSeats: 150,
        status: 'SCHEDULED',
        ...overrides,
      },
    });
  }

  async createTestBooking(userId: string, flightId: string, overrides = {}) {
    return this.prisma.booking.create({
      data: {
        id: `booking-${Date.now()}`,
        userId,
        flightId,
        bookingReference: `TEST${Math.floor(Math.random() * 100000)}`,
        status: 'PENDING',
        totalAmount: 299.99,
        currency: 'USD',
        paymentStatus: 'PENDING',
        contactEmail: 'test@example.com',
        contactPhone: '+1234567890',
        ...overrides,
      },
    });
  }
}

// Mock helpers
export const createMockPrisma = () => ({
  user: {
    create: jest.fn(),
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    findMany: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    count: jest.fn(),
    groupBy: jest.fn(),
    aggregate: jest.fn(),
  },
  booking: {
    create: jest.fn(),
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    findMany: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    count: jest.fn(),
    groupBy: jest.fn(),
    aggregate: jest.fn(),
  },
  flight: {
    create: jest.fn(),
    findUnique: jest.fn(),
    findFirst: jest.fn(),
    findMany: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    count: jest.fn(),
  },
  passenger: {
    create: jest.fn(),
    createMany: jest.fn(),
    findMany: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
  flightSeat: {
    create: jest.fn(),
    createMany: jest.fn(),
    findMany: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  },
  bookingSeat: {
    create: jest.fn(),
    findMany: jest.fn(),
    delete: jest.fn(),
  },
  bookingModification: {
    create: jest.fn(),
    findMany: jest.fn(),
  },
  session: {
    create: jest.fn(),
    findFirst: jest.fn(),
    findMany: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
    deleteMany: jest.fn(),
  },
  $connect: jest.fn(),
  $disconnect: jest.fn(),
  $transaction: jest.fn(),
  $queryRaw: jest.fn(),
  $executeRaw: jest.fn(),
  $executeRawUnsafe: jest.fn(),
});

// Redis mock helpers
export const createMockRedis = () => ({
  get: jest.fn(),
  set: jest.fn(),
  setex: jest.fn(),
  del: jest.fn(),
  exists: jest.fn(),
  keys: jest.fn(),
  flushall: jest.fn(),
});

// Socket.IO mock helpers
export const createMockSocket = () => ({
  id: 'mock-socket-id',
  emit: jest.fn(),
  on: jest.fn(),
  join: jest.fn(),
  leave: jest.fn(),
  disconnect: jest.fn(),
  handshake: {
    auth: { token: 'mock-token' },
    address: '127.0.0.1',
  },
});

export const createMockIO = () => ({
  to: jest.fn().mockReturnThis(),
  in: jest.fn().mockReturnThis(),
  emit: jest.fn(),
  sockets: {
    sockets: new Map(),
  },
  engine: {
    clientsCount: 0,
  },
});

// Time manipulation helpers
export class TimeHelper {
  static addDays(date: Date, days: number): Date {
    const result = new Date(date);
    result.setDate(result.getDate() + days);
    return result;
  }

  static addHours(date: Date, hours: number): Date {
    const result = new Date(date);
    result.setTime(result.getTime() + hours * 60 * 60 * 1000);
    return result;
  }

  static addMinutes(date: Date, minutes: number): Date {
    const result = new Date(date);
    result.setTime(result.getTime() + minutes * 60 * 1000);
    return result;
  }

  static formatToISO(date: Date): string {
    return date.toISOString();
  }

  static formatToDateString(date: Date): string {
    return date.toISOString().split('T')[0];
  }

  static mockSystemTime(date: Date | string) {
    const mockDate = typeof date === 'string' ? new Date(date) : date;
    jest.useFakeTimers();
    jest.setSystemTime(mockDate);
  }

  static restoreSystemTime() {
    jest.useRealTimers();
  }
}

// Custom matchers for Jest
export const customMatchers = {
  toBeValidBookingReference: (received: string) => {
    const pass = /^[A-Z0-9]{6}$/.test(received);
    return {
      pass,
      message: () =>
        pass
          ? `expected ${received} not to be a valid booking reference`
          : `expected ${received} to be a valid booking reference (6 alphanumeric characters)`,
    };
  },

  toBeValidEmail: (received: string) => {
    const pass = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(received);
    return {
      pass,
      message: () =>
        pass
          ? `expected ${received} not to be a valid email`
          : `expected ${received} to be a valid email`,
    };
  },

  toBeValidPhoneNumber: (received: string) => {
    const pass = /^\+?[\d\s\-()]+$/.test(received);
    return {
      pass,
      message: () =>
        pass
          ? `expected ${received} not to be a valid phone number`
          : `expected ${received} to be a valid phone number`,
    };
  },

  toHaveValidPagination: (received: any) => {
    const hasRequiredFields = 
      received.page !== undefined &&
      received.limit !== undefined &&
      received.total !== undefined &&
      received.totalPages !== undefined;
      
    const hasValidValues = 
      received.page > 0 &&
      received.limit > 0 &&
      received.total >= 0 &&
      received.totalPages >= 0;
      
    const pass = hasRequiredFields && hasValidValues;
    
    return {
      pass,
      message: () =>
        pass
          ? `expected ${JSON.stringify(received)} not to have valid pagination`
          : `expected ${JSON.stringify(received)} to have valid pagination structure`,
    };
  },
};

// Performance testing helpers
export class PerformanceTestHelper {
  static async measureExecutionTime<T>(fn: () => Promise<T>): Promise<{ result: T; duration: number }> {
    const start = Date.now();
    const result = await fn();
    const duration = Date.now() - start;
    return { result, duration };
  }

  static async testConcurrentRequests(
    requestFn: () => Promise<any>, 
    concurrency: number = 10
  ): Promise<{ successes: number; failures: number; averageTime: number }> {
    const requests = Array.from({ length: concurrency }, async () => {
      const start = Date.now();
      try {
        await requestFn();
        return { success: true, duration: Date.now() - start };
      } catch (error) {
        return { success: false, duration: Date.now() - start };
      }
    });

    const results = await Promise.all(requests);
    const successes = results.filter(r => r.success).length;
    const failures = results.length - successes;
    const averageTime = results.reduce((sum, r) => sum + r.duration, 0) / results.length;

    return { successes, failures, averageTime };
  }
}

// Export all helpers
export {
  ApiTestHelper,
  DatabaseTestHelper,
  TimeHelper,
  PerformanceTestHelper,
};