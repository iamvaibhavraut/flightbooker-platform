import request from 'supertest';
import express from 'express';
import { bookingController } from '@/controllers/booking';
import { BookingService } from '@/services/booking';
import { ApiTestHelper } from '../utils/test-helpers';
import { testBookingRequests, testBookings, mockBookingData } from '../utils/test-fixtures';

// Mock the BookingService
jest.mock('@/services/booking');
const MockedBookingService = BookingService as jest.MockedClass<typeof BookingService>;

// Mock middleware
jest.mock('@/middleware/error', () => ({
  asyncHandler: (fn: any) => fn,
}));

jest.mock('@/middleware/auth', () => ({
  authenticate: (req: any, res: any, next: any) => {
    req.user = { id: 'user-1', email: 'test@example.com', role: 'USER' };
    next();
  },
  authorize: (roles: string[]) => (req: any, res: any, next: any) => {
    if (roles.includes(req.user?.role)) {
      next();
    } else {
      res.status(403).json({ success: false, message: 'Forbidden' });
    }
  },
}));

describe('BookingController', () => {
  let app: express.Application;
  let apiHelper: ApiTestHelper;
  let mockBookingService: jest.Mocked<BookingService>;

  beforeEach(() => {
    // Create Express app for testing
    app = express();
    app.use(express.json());
    
    // Mock Socket.IO
    app.set('io', {
      to: jest.fn().mockReturnThis(),
      emit: jest.fn(),
    });

    // Set up routes
    app.post('/bookings', bookingController.createBooking);
    app.get('/bookings', bookingController.getUserBookings);
    app.get('/bookings/:bookingId', bookingController.getBookingDetails);
    app.get('/bookings/reference/:reference', bookingController.getBookingByReference);
    app.delete('/bookings/:bookingId', bookingController.cancelBooking);
    app.get('/bookings/stats', bookingController.getBookingStats);
    app.post('/bookings/validate', bookingController.validateBooking);

    apiHelper = new ApiTestHelper(app);

    // Mock BookingService instance
    mockBookingService = {
      createBooking: jest.fn(),
      getBookingById: jest.fn(),
      getUserBookings: jest.fn(),
      getBookingByReference: jest.fn(),
      cancelBooking: jest.fn(),
      searchBookings: jest.fn(),
      getBookingAnalytics: jest.fn(),
      updateBookingStatus: jest.fn(),
      cancelBookingExpiry: jest.fn(),
    } as any;

    MockedBookingService.mockImplementation(() => mockBookingService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('POST /bookings', () => {
    const validBookingData = testBookingRequests.validSinglePassenger;
    const token = apiHelper.generateAuthToken('user-1');

    it('should create a booking successfully', async () => {
      const mockBooking = {
        id: 'booking-1',
        bookingReference: 'ABC123',
        status: 'pending',
        totalAmount: 299.99,
        flight: { flightNumber: 'AA123' },
        passengers: validBookingData.passengers,
      };

      mockBookingService.createBooking.mockResolvedValue(mockBooking as any);

      const response = await apiHelper
        .createAuthenticatedRequest('post', '/bookings', token)
        .send(validBookingData);

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockBooking);
      expect(response.body.message).toContain('ABC123');
      expect(mockBookingService.createBooking).toHaveBeenCalledWith('user-1', validBookingData);
    });

    it('should validate seat selection count matches passenger count', async () => {
      const invalidData = {
        ...validBookingData,
        passengers: [validBookingData.passengers[0]],
        seatSelections: [{ seatId: 'seat-1' }, { seatId: 'seat-2' }], // More seats than passengers
      };

      const response = await apiHelper
        .createAuthenticatedRequest('post', '/bookings', token)
        .send(invalidData);

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('seat selections must match');
      expect(mockBookingService.createBooking).not.toHaveBeenCalled();
    });

    it('should emit real-time booking event', async () => {
      const mockBooking = { id: 'booking-1', bookingReference: 'ABC123', status: 'pending' };
      mockBookingService.createBooking.mockResolvedValue(mockBooking as any);

      const mockIO = app.get('io');
      
      await apiHelper
        .createAuthenticatedRequest('post', '/bookings', token)
        .send(validBookingData);

      expect(mockIO.to).toHaveBeenCalledWith('user-user-1');
      expect(mockIO.emit).toHaveBeenCalledWith('booking-created', {
        bookingId: 'booking-1',
        bookingReference: 'ABC123',
        status: 'pending',
      });
    });

    it('should require authentication', async () => {
      await apiHelper.testUnauthorizedAccess('post', '/bookings');
    });

    it('should handle booking service errors', async () => {
      mockBookingService.createBooking.mockRejectedValue(new Error('Flight not available'));

      const response = await apiHelper
        .createAuthenticatedRequest('post', '/bookings', token)
        .send(validBookingData);

      expect(response.status).toBe(500);
      expect(response.body.success).toBe(false);
    });
  });

  describe('GET /bookings', () => {
    const token = apiHelper.generateAuthToken('user-1');

    it('should get user bookings with pagination', async () => {
      const mockResult = {
        bookings: [testBookings.confirmedBooking],
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
      };

      mockBookingService.getUserBookings.mockResolvedValue(mockResult as any);

      const response = await apiHelper
        .createAuthenticatedRequest('get', '/bookings?page=1&limit=10', token);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockResult.bookings);
      expect(response.body.meta.pagination).toEqual(mockResult.pagination);
      expect(mockBookingService.getUserBookings).toHaveBeenCalledWith('user-1', 1, 10);
    });

    it('should search bookings with filters', async () => {
      const mockResult = {
        bookings: [testBookings.confirmedBooking],
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
        filters: { applied: { status: ['confirmed'] }, available: {} },
      };

      mockBookingService.searchBookings.mockResolvedValue(mockResult as any);

      const response = await apiHelper
        .createAuthenticatedRequest('get', '/bookings?status=confirmed&startDate=2024-01-01&endDate=2024-12-31', token);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockResult.bookings);
      expect(response.body.meta.filters).toEqual(mockResult.filters);
      expect(mockBookingService.searchBookings).toHaveBeenCalledWith(
        'user-1',
        expect.objectContaining({
          status: ['confirmed'],
          dateRange: { start: '2024-01-01', end: '2024-12-31' },
        }),
        1,
        10
      );
    });

    it('should default to getUserBookings when no filters provided', async () => {
      const mockResult = {
        bookings: [],
        pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
      };

      mockBookingService.getUserBookings.mockResolvedValue(mockResult as any);

      const response = await apiHelper
        .createAuthenticatedRequest('get', '/bookings', token);

      expect(mockBookingService.getUserBookings).toHaveBeenCalled();
      expect(mockBookingService.searchBookings).not.toHaveBeenCalled();
    });

    it('should require authentication', async () => {
      await apiHelper.testUnauthorizedAccess('get', '/bookings');
    });
  });

  describe('GET /bookings/:bookingId', () => {
    const bookingId = 'booking-1';
    const token = apiHelper.generateAuthToken('user-1');

    it('should get booking details for authorized user', async () => {
      const mockBooking = {
        id: bookingId,
        bookingReference: 'ABC123',
        status: 'confirmed',
        flight: { flightNumber: 'AA123' },
      };

      mockBookingService.getBookingById.mockResolvedValue(mockBooking as any);

      const response = await apiHelper
        .createAuthenticatedRequest('get', `/bookings/${bookingId}`, token);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockBooking);
      expect(mockBookingService.getBookingById).toHaveBeenCalledWith(bookingId, 'user-1');
    });

    it('should return 404 for non-existent booking', async () => {
      const error = new Error('Booking not found');
      (error as any).code = 'BOOKING_NOT_FOUND';
      mockBookingService.getBookingById.mockRejectedValue(error);

      const response = await apiHelper
        .createAuthenticatedRequest('get', `/bookings/${bookingId}`, token);

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
    });

    it('should require authentication', async () => {
      await apiHelper.testUnauthorizedAccess('get', `/bookings/${bookingId}`);
    });
  });

  describe('GET /bookings/reference/:reference', () => {
    const reference = 'ABC123';

    it('should get booking by reference without authentication', async () => {
      const mockBooking = {
        id: 'booking-1',
        bookingReference: reference,
        contactInfo: { email: 'test@example.com' },
      };

      mockBookingService.getBookingByReference.mockResolvedValue(mockBooking as any);

      const response = await request(app).get(`/bookings/reference/${reference}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockBooking);
    });

    it('should verify email matches booking for security', async () => {
      const mockBooking = {
        contactInfo: { email: 'correct@example.com' },
      };

      mockBookingService.getBookingByReference.mockResolvedValue(mockBooking as any);

      const response = await request(app)
        .get(`/bookings/reference/${reference}?email=wrong@example.com`);

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('Email does not match');
    });

    it('should allow access with correct email', async () => {
      const mockBooking = {
        contactInfo: { email: 'correct@example.com' },
      };

      mockBookingService.getBookingByReference.mockResolvedValue(mockBooking as any);

      const response = await request(app)
        .get(`/bookings/reference/${reference}?email=correct@example.com`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
    });
  });

  describe('DELETE /bookings/:bookingId', () => {
    const bookingId = 'booking-1';
    const token = apiHelper.generateAuthToken('user-1');

    it('should cancel booking successfully', async () => {
      mockBookingService.cancelBooking.mockResolvedValue();

      const response = await apiHelper
        .createAuthenticatedRequest('delete', `/bookings/${bookingId}`, token)
        .send({ reason: 'Changed plans' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toContain('cancelled successfully');
      expect(mockBookingService.cancelBooking).toHaveBeenCalledWith(
        bookingId,
        'user-1',
        'Changed plans'
      );
    });

    it('should emit real-time cancellation event', async () => {
      mockBookingService.cancelBooking.mockResolvedValue();
      const mockIO = app.get('io');

      await apiHelper
        .createAuthenticatedRequest('delete', `/bookings/${bookingId}`, token)
        .send({ reason: 'Changed plans' });

      expect(mockIO.to).toHaveBeenCalledWith('user-user-1');
      expect(mockIO.emit).toHaveBeenCalledWith('booking-cancelled', {
        bookingId,
        message: 'Your booking has been cancelled successfully',
      });
    });

    it('should require authentication', async () => {
      await apiHelper.testUnauthorizedAccess('delete', `/bookings/${bookingId}`);
    });
  });

  describe('GET /bookings/stats', () => {
    const token = apiHelper.generateAuthToken('user-1');

    it('should get comprehensive booking statistics', async () => {
      const mockAnalytics = {
        bookingTrends: [{ date: '2024-03-01', bookings: 2, amount: 600 }],
        monthlySpending: [{ month: '2024-03', total_spent: 600 }],
        topDestinations: [{ destination: 'LAX', count: 2 }],
        statusDistribution: { confirmed: 2, pending: 1 },
        period: '90 days',
      };

      // Mock database queries
      const mockStats = {
        _sum: { totalAmount: 1200 },
        _count: { status: 3 },
      };

      mockBookingService.getBookingAnalytics.mockResolvedValue(mockAnalytics as any);

      // Mock prisma calls directly in the controller
      const mockPrisma = {
        booking: {
          count: jest.fn().mockResolvedValue(3),
          aggregate: jest.fn().mockResolvedValue(mockStats),
          groupBy: jest.fn().mockResolvedValue([
            { status: 'CONFIRMED', _count: { status: 2 } },
            { status: 'PENDING', _count: { status: 1 } },
          ]),
        },
      };

      // Mock the prisma import
      jest.doMock('@/server', () => ({ prisma: mockPrisma }));

      const response = await apiHelper
        .createAuthenticatedRequest('get', '/bookings/stats?days=90', token);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('analytics');
      expect(response.body.data.analytics).toEqual(mockAnalytics);
      expect(mockBookingService.getBookingAnalytics).toHaveBeenCalledWith('user-1', 90);
    });

    it('should default to 90 days if no period specified', async () => {
      mockBookingService.getBookingAnalytics.mockResolvedValue({} as any);

      // Mock prisma for basic stats
      const mockPrisma = {
        booking: {
          count: jest.fn().mockResolvedValue(0),
          aggregate: jest.fn().mockResolvedValue({ _sum: { totalAmount: null } }),
          groupBy: jest.fn().mockResolvedValue([]),
        },
      };

      jest.doMock('@/server', () => ({ prisma: mockPrisma }));

      await apiHelper.createAuthenticatedRequest('get', '/bookings/stats', token);

      expect(mockBookingService.getBookingAnalytics).toHaveBeenCalledWith('user-1', 90);
    });

    it('should require authentication', async () => {
      await apiHelper.testUnauthorizedAccess('get', '/bookings/stats');
    });
  });

  describe('POST /bookings/validate', () => {
    const token = apiHelper.generateAuthToken('user-1');

    it('should validate booking data successfully', async () => {
      const validationData = {
        flightId: 'flight-1',
        passengers: [{ firstName: 'John', lastName: 'Doe' }],
        seatSelections: [{ seatId: 'seat-1' }],
      };

      // Mock prisma flight query
      const mockFlight = {
        id: 'flight-1',
        status: 'SCHEDULED',
        availableSeats: 150,
        price: 299.99,
        flightSeats: [{ id: 'seat-1', isAvailable: true }],
      };

      const mockPrisma = {
        flight: {
          findUnique: jest.fn().mockResolvedValue(mockFlight),
        },
      };

      jest.doMock('@/server', () => ({ prisma: mockPrisma }));

      const response = await apiHelper
        .createAuthenticatedRequest('post', '/bookings/validate', token)
        .send(validationData);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toHaveProperty('canProceed', true);
      expect(response.body.data).toHaveProperty('flightAvailable', true);
      expect(response.body.data).toHaveProperty('seatsAvailable', true);
    });

    it('should fail validation for unavailable flight', async () => {
      const mockPrisma = {
        flight: {
          findUnique: jest.fn().mockResolvedValue(null),
        },
      };

      jest.doMock('@/server', () => ({ prisma: mockPrisma }));

      const response = await apiHelper
        .createAuthenticatedRequest('post', '/bookings/validate', token)
        .send({ flightId: 'non-existent', passengers: [] });

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toBe('Flight not found');
    });

    it('should require authentication', async () => {
      await apiHelper.testUnauthorizedAccess('post', '/bookings/validate');
    });
  });

  describe('error handling', () => {
    const token = apiHelper.generateAuthToken('user-1');

    it('should handle service errors gracefully', async () => {
      mockBookingService.createBooking.mockRejectedValue(new Error('Service unavailable'));

      const response = await apiHelper
        .createAuthenticatedRequest('post', '/bookings', token)
        .send(testBookingRequests.validSinglePassenger);

      expect(response.status).toBe(500);
      expect(response.body.success).toBe(false);
    });

    it('should handle malformed request data', async () => {
      const response = await apiHelper
        .createAuthenticatedRequest('post', '/bookings', token)
        .send({ invalid: 'data' });

      // This would normally be caught by validation middleware
      expect(response.status).toBeGreaterThanOrEqual(400);
    });

    it('should handle concurrent booking attempts', async () => {
      const error = new Error('Another booking is in progress');
      (error as any).code = 'BOOKING_IN_PROGRESS';
      mockBookingService.createBooking.mockRejectedValue(error);

      const response = await apiHelper
        .createAuthenticatedRequest('post', '/bookings', token)
        .send(testBookingRequests.validSinglePassenger);

      expect(response.status).toBe(429);
      expect(response.body.success).toBe(false);
    });
  });

  describe('real-time features', () => {
    it('should handle missing Socket.IO gracefully', async () => {
      const appWithoutSocket = express();
      appWithoutSocket.use(express.json());
      appWithoutSocket.post('/bookings', bookingController.createBooking);

      const token = apiHelper.generateAuthToken('user-1');
      mockBookingService.createBooking.mockResolvedValue({
        id: 'booking-1',
        bookingReference: 'ABC123',
      } as any);

      const response = await request(appWithoutSocket)
        .post('/bookings')
        .set('Authorization', `Bearer ${token}`)
        .send(testBookingRequests.validSinglePassenger);

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
    });
  });
});