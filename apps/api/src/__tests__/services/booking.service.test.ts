import { BookingService } from '@/services/booking';
import { createMockPrisma, createMockRedis } from '../utils/test-helpers';
import { testBookingRequests, testFlights, testUsers, generateBookingData } from '../utils/test-fixtures';
import { BookingStatus, PaymentStatus } from '@prisma/client';

describe('BookingService', () => {
  let bookingService: BookingService;
  let mockPrisma: ReturnType<typeof createMockPrisma>;
  let mockRedis: ReturnType<typeof createMockRedis>;
  let mockFlightService: any;

  beforeEach(() => {
    mockPrisma = createMockPrisma();
    mockRedis = createMockRedis();
    mockFlightService = {
      lockSeats: jest.fn(),
      releaseSeats: jest.fn(),
    };

    bookingService = new BookingService({
      prisma: mockPrisma as any,
      flightService: mockFlightService,
      redis: mockRedis,
    });

    // Reset all mocks
    jest.clearAllMocks();
  });

  describe('createBooking', () => {
    const userId = 'user-1';
    const validBookingRequest = testBookingRequests.validSinglePassenger;

    beforeEach(() => {
      // Default successful mocks
      mockRedis.set.mockResolvedValue('OK');
      mockRedis.del.mockResolvedValue(1);
      mockFlightService.lockSeats.mockResolvedValue(true);
      
      mockPrisma.$transaction.mockImplementation(async (callback) => {
        return callback(mockPrisma);
      });

      mockPrisma.flight.findUnique.mockResolvedValue({
        id: 'flight-1',
        status: 'SCHEDULED',
        price: 299.99,
        availableSeats: 150,
        totalSeats: 180,
        airline: { id: 'airline-1', code: 'AA', name: 'American Airlines' },
        aircraft: { id: 'aircraft-1', model: 'Boeing 737' },
        departureAirport: { id: 'airport-jfk', code: 'JFK', name: 'JFK Airport' },
        arrivalAirport: { id: 'airport-lax', code: 'LAX', name: 'LAX Airport' },
        flightSeats: [],
      });

      mockPrisma.booking.create.mockResolvedValue({
        id: 'booking-1',
        bookingReference: 'ABC123',
        status: BookingStatus.PENDING,
        totalAmount: 299.99,
      });

      mockPrisma.passenger.create.mockResolvedValue({
        id: 'passenger-1',
        bookingId: 'booking-1',
        firstName: 'John',
        lastName: 'Doe',
      });

      mockPrisma.flight.update.mockResolvedValue({});
    });

    it('should create a booking successfully', async () => {
      // Mock the final booking fetch
      const mockCompleteBooking = {
        id: 'booking-1',
        bookingReference: 'ABC123',
        status: 'pending',
        flight: testFlights.upcomingFlight,
        passengers: [{ firstName: 'John', lastName: 'Doe' }],
        seats: [],
        totalAmount: 299.99,
        currency: 'USD',
        paymentStatus: 'pending',
        contactInfo: { email: 'john.doe@example.com', phone: '+1234567890' },
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      // Mock the getBookingById call at the end
      jest.spyOn(bookingService, 'getBookingById').mockResolvedValue(mockCompleteBooking as any);

      const result = await bookingService.createBooking(userId, validBookingRequest);

      expect(result).toEqual(mockCompleteBooking);
      expect(mockRedis.set).toHaveBeenCalledWith(
        expect.stringContaining('booking_process:'),
        userId,
        'EX',
        300,
        'NX'
      );
      expect(mockPrisma.booking.create).toHaveBeenCalled();
      expect(mockPrisma.passenger.create).toHaveBeenCalled();
      expect(mockPrisma.flight.update).toHaveBeenCalledWith({
        where: { id: validBookingRequest.flightId },
        data: { availableSeats: { decrement: 1 } },
      });
    });

    it('should fail if booking lock cannot be acquired', async () => {
      mockRedis.set.mockResolvedValue(null); // Lock not acquired

      await expect(
        bookingService.createBooking(userId, validBookingRequest)
      ).rejects.toThrow('Another booking is in progress for this flight');

      expect(mockPrisma.booking.create).not.toHaveBeenCalled();
    });

    it('should fail if flight is not found', async () => {
      mockPrisma.flight.findUnique.mockResolvedValue(null);

      await expect(
        bookingService.createBooking(userId, validBookingRequest)
      ).rejects.toThrow('Flight not found');

      expect(mockRedis.del).toHaveBeenCalled(); // Should release lock
    });

    it('should fail if flight is not available for booking', async () => {
      mockPrisma.flight.findUnique.mockResolvedValue({
        ...testFlights.upcomingFlight,
        status: 'CANCELLED',
      });

      await expect(
        bookingService.createBooking(userId, validBookingRequest)
      ).rejects.toThrow('Flight is not available for booking');
    });

    it('should apply surge pricing when availability is low', async () => {
      mockPrisma.flight.findUnique.mockResolvedValue({
        ...testFlights.upcomingFlight,
        availableSeats: 10, // Less than 20% of 180 total seats
        totalSeats: 180,
        price: 100,
      });

      jest.spyOn(bookingService, 'getBookingById').mockResolvedValue({} as any);

      await bookingService.createBooking(userId, validBookingRequest);

      expect(mockPrisma.booking.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            totalAmount: 115, // 100 * 1.15 surge pricing
          }),
        })
      );
    });

    it('should handle seat selection correctly', async () => {
      const bookingWithSeats = testBookingRequests.validMultiplePassengers;
      mockFlightService.lockSeats.mockResolvedValue(true);
      
      mockPrisma.flight.findUnique.mockResolvedValue({
        ...testFlights.upcomingFlight,
        flightSeats: [
          { id: 'seat-1A', price: 25, isAvailable: true },
          { id: 'seat-1B', price: 25, isAvailable: true },
        ],
      });

      mockPrisma.passenger.create
        .mockResolvedValueOnce({ id: 'passenger-1', bookingId: 'booking-1' })
        .mockResolvedValueOnce({ id: 'passenger-2', bookingId: 'booking-1' });

      mockPrisma.bookingSeat.create.mockResolvedValue({});
      mockPrisma.flightSeat.update.mockResolvedValue({});

      jest.spyOn(bookingService, 'getBookingById').mockResolvedValue({} as any);

      await bookingService.createBooking(userId, bookingWithSeats);

      expect(mockFlightService.lockSeats).toHaveBeenCalledWith(
        bookingWithSeats.flightId,
        ['seat-1A', 'seat-1B'],
        userId,
        900 // 15 minutes in seconds
      );
      expect(mockPrisma.bookingSeat.create).toHaveBeenCalledTimes(2);
      expect(mockPrisma.flightSeat.update).toHaveBeenCalledTimes(2);
    });

    it('should release resources on error', async () => {
      mockPrisma.$transaction.mockRejectedValue(new Error('Database error'));

      await expect(
        bookingService.createBooking(userId, validBookingRequest)
      ).rejects.toThrow();

      expect(mockRedis.del).toHaveBeenCalled();
    });
  });

  describe('getBookingById', () => {
    const userId = 'user-1';
    const bookingId = 'booking-1';

    it('should return booking details for authorized user', async () => {
      const mockBooking = {
        id: bookingId,
        userId,
        bookingReference: 'ABC123',
        status: BookingStatus.CONFIRMED,
        totalAmount: 299.99,
        currency: 'USD',
        paymentStatus: PaymentStatus.COMPLETED,
        contactEmail: 'test@example.com',
        contactPhone: '+1234567890',
        createdAt: new Date(),
        updatedAt: new Date(),
        flight: {
          id: 'flight-1',
          flightNumber: 'AA123',
          departureTime: new Date(),
          arrivalTime: new Date(),
          duration: 360,
          price: 299.99,
          airline: { code: 'AA', name: 'American Airlines', logo: 'logo.png' },
          aircraft: { model: 'Boeing 737', manufacturer: 'Boeing' },
          departureAirport: { code: 'JFK', name: 'JFK', city: 'New York', country: 'US', timezone: 'America/New_York' },
          arrivalAirport: { code: 'LAX', name: 'LAX', city: 'Los Angeles', country: 'US', timezone: 'America/Los_Angeles' },
          availableSeats: 150,
          status: 'SCHEDULED',
        },
        passengers: [],
        seats: [],
        payments: [],
      };

      mockPrisma.booking.findFirst.mockResolvedValue(mockBooking);

      const result = await bookingService.getBookingById(bookingId, userId);

      expect(result).toBeDefined();
      expect(result.id).toBe(bookingId);
      expect(result.bookingReference).toBe('ABC123');
      expect(mockPrisma.booking.findFirst).toHaveBeenCalledWith({
        where: { id: bookingId, userId },
        include: expect.any(Object),
      });
    });

    it('should throw error if booking not found', async () => {
      mockPrisma.booking.findFirst.mockResolvedValue(null);

      await expect(
        bookingService.getBookingById(bookingId, userId)
      ).rejects.toThrow('Booking not found');
    });

    it('should not return booking for different user', async () => {
      mockPrisma.booking.findFirst.mockResolvedValue(null);

      await expect(
        bookingService.getBookingById(bookingId, 'different-user')
      ).rejects.toThrow('Booking not found');
    });
  });

  describe('cancelBooking', () => {
    const userId = 'user-1';
    const bookingId = 'booking-1';

    beforeEach(() => {
      mockPrisma.$transaction.mockImplementation(async (callback) => {
        return callback(mockPrisma);
      });
    });

    it('should cancel a pending booking successfully', async () => {
      const mockBooking = {
        id: bookingId,
        userId,
        status: BookingStatus.PENDING,
        flightId: 'flight-1',
        flight: { departureTime: new Date(Date.now() + 86400000) }, // Tomorrow
        seats: [
          { flightSeatId: 'seat-1', flightSeat: { id: 'seat-1' } },
        ],
        passengers: [{ id: 'passenger-1' }],
      };

      mockPrisma.booking.findFirst.mockResolvedValue(mockBooking);
      mockPrisma.booking.update.mockResolvedValue({});
      mockPrisma.flightSeat.update.mockResolvedValue({});
      mockPrisma.flight.update.mockResolvedValue({});
      mockPrisma.bookingModification.create.mockResolvedValue({});

      await bookingService.cancelBooking(bookingId, userId, 'Changed plans');

      expect(mockPrisma.booking.update).toHaveBeenCalledWith({
        where: { id: bookingId },
        data: {
          status: BookingStatus.CANCELLED,
          paymentStatus: PaymentStatus.REFUNDED,
        },
      });
      expect(mockPrisma.flightSeat.update).toHaveBeenCalledWith({
        where: { id: 'seat-1' },
        data: { isAvailable: true },
      });
      expect(mockPrisma.flight.update).toHaveBeenCalledWith({
        where: { id: 'flight-1' },
        data: { availableSeats: { increment: 1 } },
      });
    });

    it('should not cancel already cancelled booking', async () => {
      mockPrisma.booking.findFirst.mockResolvedValue({
        id: bookingId,
        userId,
        status: BookingStatus.CANCELLED,
      });

      await expect(
        bookingService.cancelBooking(bookingId, userId)
      ).rejects.toThrow('Booking is already cancelled');
    });

    it('should not cancel completed flight that has departed', async () => {
      mockPrisma.booking.findFirst.mockResolvedValue({
        id: bookingId,
        userId,
        status: BookingStatus.COMPLETED,
        flight: { departureTime: new Date(Date.now() - 86400000) }, // Yesterday
      });

      await expect(
        bookingService.cancelBooking(bookingId, userId)
      ).rejects.toThrow('Cannot cancel completed flights that have already departed');
    });

    it('should throw error if booking not found', async () => {
      mockPrisma.booking.findFirst.mockResolvedValue(null);

      await expect(
        bookingService.cancelBooking(bookingId, userId)
      ).rejects.toThrow('Booking not found');
    });
  });

  describe('searchBookings', () => {
    const userId = 'user-1';

    it('should search bookings with filters', async () => {
      const mockBookings = [generateBookingData()];
      mockPrisma.booking.findMany.mockResolvedValue(mockBookings);
      mockPrisma.booking.count.mockResolvedValue(1);

      // Mock getAvailableFilters method
      jest.spyOn(bookingService as any, 'getAvailableFilters').mockResolvedValue({
        statuses: [],
        destinations: [],
        airlines: [],
        priceRange: { min: 0, max: 1000 },
      });

      const filters = {
        status: ['confirmed'],
        dateRange: { start: '2024-01-01', end: '2024-12-31' },
      };

      const result = await bookingService.searchBookings(userId, filters, 1, 10);

      expect(result.bookings).toHaveLength(1);
      expect(result.pagination.total).toBe(1);
      expect(result.filters.applied).toEqual(filters);
      expect(mockPrisma.booking.findMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          userId,
          status: { in: ['CONFIRMED'] },
          createdAt: {
            gte: new Date('2024-01-01'),
            lte: new Date('2024-12-31'),
          },
        }),
        include: expect.any(Object),
        orderBy: { createdAt: 'desc' },
        skip: 0,
        take: 10,
      });
    });

    it('should handle amount range filters', async () => {
      mockPrisma.booking.findMany.mockResolvedValue([]);
      mockPrisma.booking.count.mockResolvedValue(0);
      jest.spyOn(bookingService as any, 'getAvailableFilters').mockResolvedValue({});

      const filters = { minAmount: 100, maxAmount: 500 };

      await bookingService.searchBookings(userId, filters, 1, 10);

      expect(mockPrisma.booking.findMany).toHaveBeenCalledWith({
        where: expect.objectContaining({
          totalAmount: { gte: 100, lte: 500 },
        }),
        include: expect.any(Object),
        orderBy: { createdAt: 'desc' },
        skip: 0,
        take: 10,
      });
    });
  });

  describe('getBookingAnalytics', () => {
    const userId = 'user-1';
    const days = 90;

    it('should return booking analytics', async () => {
      mockPrisma.booking.groupBy
        .mockResolvedValueOnce([]) // bookingTrends
        .mockResolvedValueOnce([]) // destinationStats
        .mockResolvedValueOnce([]); // statusDistribution

      mockPrisma.$queryRaw.mockResolvedValue([]); // spendingByMonth

      const result = await bookingService.getBookingAnalytics(userId, days);

      expect(result).toHaveProperty('bookingTrends');
      expect(result).toHaveProperty('monthlySpending');
      expect(result).toHaveProperty('topDestinations');
      expect(result).toHaveProperty('statusDistribution');
      expect(result.period).toBe('90 days');
    });
  });

  describe('updateBookingStatus', () => {
    const bookingId = 'booking-1';

    it('should update booking status', async () => {
      const mockUpdatedBooking = { id: bookingId, status: BookingStatus.CONFIRMED };
      mockPrisma.booking.update.mockResolvedValue(mockUpdatedBooking);

      const result = await bookingService.updateBookingStatus(
        bookingId,
        BookingStatus.CONFIRMED,
        PaymentStatus.COMPLETED
      );

      expect(result).toEqual(mockUpdatedBooking);
      expect(mockPrisma.booking.update).toHaveBeenCalledWith({
        where: { id: bookingId },
        data: {
          status: BookingStatus.CONFIRMED,
          paymentStatus: PaymentStatus.COMPLETED,
        },
      });
    });

    it('should cancel booking expiry when payment completed', async () => {
      mockPrisma.booking.update.mockResolvedValue({});
      jest.spyOn(bookingService, 'cancelBookingExpiry').mockResolvedValue();

      await bookingService.updateBookingStatus(
        bookingId,
        BookingStatus.CONFIRMED,
        PaymentStatus.COMPLETED
      );

      expect(bookingService.cancelBookingExpiry).toHaveBeenCalledWith(bookingId);
    });
  });

  describe('edge cases and error handling', () => {
    it('should handle database connection errors gracefully', async () => {
      mockPrisma.booking.findFirst.mockRejectedValue(new Error('Connection failed'));

      await expect(
        bookingService.getBookingById('booking-1', 'user-1')
      ).rejects.toThrow('Failed to get booking');
    });

    it('should generate unique booking reference', async () => {
      const method = (bookingService as any).generateUniqueBookingReference.bind(bookingService);
      
      // Mock existing booking check
      mockPrisma.booking.findUnique
        .mockResolvedValueOnce({ bookingReference: 'ABC123' }) // First attempt exists
        .mockResolvedValueOnce(null); // Second attempt is unique

      const reference = await method();
      
      expect(reference).toMatch(/^[A-Z0-9]{6}$/);
      expect(mockPrisma.booking.findUnique).toHaveBeenCalledTimes(2);
    });

    it('should handle timeout in seat locking', async () => {
      mockRedis.set.mockResolvedValue('OK');
      mockFlightService.lockSeats.mockResolvedValue(false); // Seats couldn't be locked

      await expect(
        bookingService.createBooking('user-1', testBookingRequests.validMultiplePassengers)
      ).rejects.toThrow('Selected seats are no longer available');

      expect(mockRedis.del).toHaveBeenCalled(); // Should release booking lock
    });
  });
});