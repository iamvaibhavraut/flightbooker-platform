import request from 'supertest';
import express from 'express';
import { flightController } from '@/controllers/flight';
import { FlightService } from '@/services/flight';
import { ApiTestHelper, TimeHelper, PerformanceTestHelper } from '../utils/test-helpers';
import { testFlights, testFlightSearches, generateFlightData } from '../utils/test-fixtures';

// Mock the FlightService
jest.mock('@/services/flight');
const MockedFlightService = FlightService as jest.MockedClass<typeof FlightService>;

// Mock middleware
jest.mock('@/middleware/error', () => ({
  asyncHandler: (fn: any) => fn,
}));

jest.mock('@/middleware/auth', () => ({
  authenticate: (req: any, res: any, next: any) => {
    req.user = { id: 'user-1', email: 'test@example.com', role: 'USER' };
    next();
  },
  requireRole: (role: string) => (req: any, res: any, next: any) => {
    if (req.user?.role === role) {
      next();
    } else {
      res.status(403).json({ success: false, message: 'Insufficient permissions' });
    }
  },
}));

// Mock Redis for caching
jest.mock('@/utils/redis', () => ({
  RedisService: jest.fn().mockImplementation(() => ({
    get: jest.fn(),
    set: jest.fn(),
    del: jest.fn(),
    setex: jest.fn(),
  })),
}));

describe('FlightController', () => {
  let app: express.Application;
  let apiHelper: ApiTestHelper;
  let mockFlightService: jest.Mocked<FlightService>;

  beforeEach(() => {
    // Create Express app for testing
    app = express();
    app.use(express.json());
    app.use(express.urlencoded({ extended: true }));

    // Set up routes
    app.get('/flights/search', flightController.searchFlights);
    app.get('/flights/popular-destinations', flightController.getPopularDestinations);
    app.get('/flights/price-calendar', flightController.getPriceCalendar);
    app.get('/flights/deals', flightController.getDeals);
    app.get('/flights/:flightId', flightController.getFlightDetails);
    app.get('/flights/:flightId/seats', flightController.getFlightSeats);
    app.get('/flights/:flightId/pricing', flightController.getFlightPricing);
    app.post('/flights/:flightId/price-alert', flightController.createPriceAlert);
    
    // Admin routes
    app.post('/admin/flights', flightController.createFlight);
    app.put('/admin/flights/:flightId', flightController.updateFlight);
    app.delete('/admin/flights/:flightId', flightController.deleteFlight);
    app.get('/admin/flights', flightController.getFlightsAdmin);
    app.post('/admin/flights/bulk-import', flightController.bulkImportFlights);

    apiHelper = new ApiTestHelper(app);

    // Mock FlightService instance
    mockFlightService = {
      searchFlights: jest.fn(),
      getFlightById: jest.fn(),
      getFlightSeats: jest.fn(),
      getFlightPricing: jest.fn(),
      getPopularDestinations: jest.fn(),
      getPriceCalendar: jest.fn(),
      getDeals: jest.fn(),
      createPriceAlert: jest.fn(),
      createFlight: jest.fn(),
      updateFlight: jest.fn(),
      deleteFlight: jest.fn(),
      getFlightsAdmin: jest.fn(),
      bulkImportFlights: jest.fn(),
      checkFlightAvailability: jest.fn(),
      calculateDynamicPricing: jest.fn(),
    } as any;

    MockedFlightService.mockImplementation(() => mockFlightService);
  });

  afterEach(() => {
    jest.clearAllMocks();
    TimeHelper.restoreSystemTime();
  });

  describe('GET /flights/search', () => {
    const validSearchQuery = {
      from: 'JFK',
      to: 'LAX',
      departureDate: '2024-03-15',
      passengers: '1',
      class: 'economy',
    };

    it('should search flights successfully', async () => {
      const mockFlights = [
        {
          ...testFlights.upcomingFlight,
          airline: { name: 'American Airlines', code: 'AA' },
          departureAirport: { code: 'JFK', name: 'John F. Kennedy International' },
          arrivalAirport: { code: 'LAX', name: 'Los Angeles International' },
          aircraft: { model: 'Boeing 737', totalSeats: 180 },
        },
      ];

      const mockSearchResult = {
        flights: mockFlights,
        pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
        filters: {
          applied: { from: 'JFK', to: 'LAX', departureDate: '2024-03-15' },
          available: {
            airlines: [{ code: 'AA', name: 'American Airlines', count: 1 }],
            priceRanges: [{ min: 200, max: 400, count: 1 }],
            durations: [{ min: 300, max: 420, count: 1 }],
          },
        },
        sortOptions: ['price_asc', 'duration_asc', 'departure_time'],
      };

      mockFlightService.searchFlights.mockResolvedValue(mockSearchResult as any);

      const response = await request(app)
        .get('/flights/search')
        .query(validSearchQuery);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.flights).toEqual(mockFlights);
      expect(response.body.data.pagination).toEqual(mockSearchResult.pagination);
      expect(response.body.data.filters).toEqual(mockSearchResult.filters);
      expect(response.body.meta.searchId).toBeDefined();
      expect(response.body.meta.searchTimestamp).toBeDefined();

      expect(mockFlightService.searchFlights).toHaveBeenCalledWith({
        from: 'JFK',
        to: 'LAX',
        departureDate: '2024-03-15',
        passengers: { adults: 1, children: 0, infants: 0 },
        class: 'economy',
        page: 1,
        limit: 20,
        sortBy: 'price',
        sortOrder: 'asc',
      });
    });

    it('should validate required search parameters', async () => {
      const invalidQueries = [
        {},
        { from: 'JFK' },
        { from: 'JFK', to: 'LAX' },
        { from: 'JFK', to: 'LAX', departureDate: 'invalid-date' },
        { from: 'JFK', to: 'LAX', departureDate: '2024-03-15', passengers: '0' },
      ];

      for (const query of invalidQueries) {
        const response = await request(app)
          .get('/flights/search')
          .query(query);

        expect(response.status).toBe(400);
        expect(response.body.success).toBe(false);
        expect(response.body.errors).toBeDefined();
      }
    });

    it('should handle round-trip searches', async () => {
      const roundTripQuery = {
        ...validSearchQuery,
        returnDate: '2024-03-22',
        tripType: 'round-trip',
      };

      const mockOutboundFlights = [testFlights.upcomingFlight];
      const mockReturnFlights = [{ ...testFlights.upcomingFlight, id: 'return-flight' }];

      mockFlightService.searchFlights.mockResolvedValue({
        outboundFlights: mockOutboundFlights,
        returnFlights: mockReturnFlights,
        combinations: [
          {
            outbound: mockOutboundFlights[0],
            return: mockReturnFlights[0],
            totalPrice: 599.98,
            savings: 50.00,
          },
        ],
      } as any);

      const response = await request(app)
        .get('/flights/search')
        .query(roundTripQuery);

      expect(response.status).toBe(200);
      expect(response.body.data.combinations).toBeDefined();
      expect(response.body.data.combinations[0].totalPrice).toBe(599.98);
    });

    it('should apply filters correctly', async () => {
      const filteredQuery = {
        ...validSearchQuery,
        airlines: 'AA,UA',
        minPrice: '200',
        maxPrice: '500',
        maxDuration: '400',
        stops: '0',
        departureTimeStart: '06:00',
        departureTimeEnd: '18:00',
      };

      mockFlightService.searchFlights.mockResolvedValue({
        flights: [],
        pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
      } as any);

      await request(app)
        .get('/flights/search')
        .query(filteredQuery);

      expect(mockFlightService.searchFlights).toHaveBeenCalledWith(
        expect.objectContaining({
          filters: {
            airlines: ['AA', 'UA'],
            priceRange: { min: 200, max: 500 },
            maxDuration: 400,
            stops: 0,
            departureTimeRange: { start: '06:00', end: '18:00' },
          },
        })
      );
    });

    it('should handle sorting options', async () => {
      const sortingOptions = [
        { sortBy: 'price', sortOrder: 'asc' },
        { sortBy: 'duration', sortOrder: 'asc' },
        { sortBy: 'departure', sortOrder: 'asc' },
        { sortBy: 'arrival', sortOrder: 'desc' },
      ];

      for (const sort of sortingOptions) {
        mockFlightService.searchFlights.mockResolvedValue({
          flights: [],
          pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
        } as any);

        await request(app)
          .get('/flights/search')
          .query({ ...validSearchQuery, ...sort });

        expect(mockFlightService.searchFlights).toHaveBeenCalledWith(
          expect.objectContaining(sort)
        );
      }
    });

    it('should cache search results', async () => {
      const cacheKey = 'flight_search_JFK_LAX_2024-03-15_1_economy';
      const mockCachedResult = { flights: [], fromCache: true };

      // Mock Redis cache hit
      const mockRedis = require('@/utils/redis').RedisService();
      mockRedis.get.mockResolvedValue(JSON.stringify(mockCachedResult));

      const response = await request(app)
        .get('/flights/search')
        .query(validSearchQuery);

      expect(response.status).toBe(200);
      expect(response.body.meta.fromCache).toBe(true);
    });

    it('should handle pagination correctly', async () => {
      const paginationQuery = {
        ...validSearchQuery,
        page: '2',
        limit: '10',
      };

      mockFlightService.searchFlights.mockResolvedValue({
        flights: [],
        pagination: { page: 2, limit: 10, total: 25, totalPages: 3 },
      } as any);

      const response = await request(app)
        .get('/flights/search')
        .query(paginationQuery);

      expect(response.status).toBe(200);
      expect(response.body.data.pagination.page).toBe(2);
      expect(response.body.data.pagination.limit).toBe(10);
    });

    it('should measure search performance', async () => {
      mockFlightService.searchFlights.mockImplementation(async () => {
        await new Promise(resolve => setTimeout(resolve, 100)); // Simulate 100ms search
        return { flights: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } };
      });

      const { duration } = await PerformanceTestHelper.measureExecutionTime(async () => {
        await request(app)
          .get('/flights/search')
          .query(validSearchQuery);
      });

      expect(duration).toBeGreaterThan(90);
      expect(duration).toBeLessThan(200); // Should be fast
    });

    it('should handle no results found', async () => {
      mockFlightService.searchFlights.mockResolvedValue({
        flights: [],
        pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
        suggestions: [
          { from: 'JFK', to: 'SFO', message: 'Try San Francisco instead' },
          { departureDate: '2024-03-16', message: 'More flights available tomorrow' },
        ],
      } as any);

      const response = await request(app)
        .get('/flights/search')
        .query(validSearchQuery);

      expect(response.status).toBe(200);
      expect(response.body.data.flights).toHaveLength(0);
      expect(response.body.data.suggestions).toBeDefined();
      expect(response.body.message).toContain('No flights found');
    });
  });

  describe('GET /flights/:flightId', () => {
    const flightId = 'flight-1';

    it('should get flight details successfully', async () => {
      const mockFlight = {
        ...testFlights.upcomingFlight,
        airline: { name: 'American Airlines', code: 'AA', logo: 'aa-logo.png' },
        aircraft: { model: 'Boeing 737-800', totalSeats: 180, configuration: '3-3' },
        departureAirport: {
          code: 'JFK',
          name: 'John F. Kennedy International Airport',
          city: 'New York',
          timezone: 'America/New_York',
          terminals: ['T1', 'T2', 'T4'],
        },
        arrivalAirport: {
          code: 'LAX',
          name: 'Los Angeles International Airport',
          city: 'Los Angeles',
          timezone: 'America/Los_Angeles',
          terminals: ['TBIT', 'T1', 'T2', 'T3'],
        },
        route: {
          distance: 2475,
          coordinates: [
            [-73.7781, 40.6413], // JFK
            [-118.4085, 33.9425], // LAX
          ],
        },
        amenities: ['wifi', 'entertainment', 'power_outlets'],
        baggage: {
          carry_on: { included: 1, weight: 22 },
          checked: { included: 0, fees: [{ weight: 23, price: 30 }] },
        },
        cancellationPolicy: {
          refundable: false,
          changeFee: 200,
          cancellationFee: 250,
        },
      };

      mockFlightService.getFlightById.mockResolvedValue(mockFlight as any);

      const response = await request(app).get(`/flights/${flightId}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockFlight);
      expect(mockFlightService.getFlightById).toHaveBeenCalledWith(flightId);
    });

    it('should return 404 for non-existent flight', async () => {
      const error = new Error('Flight not found');
      (error as any).code = 'FLIGHT_NOT_FOUND';
      mockFlightService.getFlightById.mockRejectedValue(error);

      const response = await request(app).get('/flights/non-existent');

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('Flight not found');
    });

    it('should include real-time updates', async () => {
      const mockFlight = {
        ...testFlights.upcomingFlight,
        realTimeUpdates: {
          status: 'ON_TIME',
          gate: 'A12',
          terminal: 'T4',
          estimatedDeparture: new Date(Date.now() + 2 * 60 * 60 * 1000),
          delay: 0,
          lastUpdated: new Date(),
        },
      };

      mockFlightService.getFlightById.mockResolvedValue(mockFlight as any);

      const response = await request(app).get(`/flights/${flightId}`);

      expect(response.body.data.realTimeUpdates).toBeDefined();
      expect(response.body.data.realTimeUpdates.status).toBe('ON_TIME');
    });

    it('should validate flight ID format', async () => {
      const invalidIds = ['', '123', 'invalid-id-format'];

      for (const invalidId of invalidIds) {
        const response = await request(app).get(`/flights/${invalidId}`);
        expect(response.status).toBe(400);
        expect(response.body.errors).toBeDefined();
      }
    });
  });

  describe('GET /flights/:flightId/seats', () => {
    const flightId = 'flight-1';

    it('should get flight seat map', async () => {
      const mockSeatMap = {
        aircraft: { model: 'Boeing 737-800', totalSeats: 180 },
        configuration: { economy: 150, premium: 24, business: 6 },
        seatMap: [
          {
            section: 'business',
            rows: [
              {
                rowNumber: 1,
                seats: [
                  { id: 'seat-1A', number: '1A', available: true, type: 'window', price: 250 },
                  { id: 'seat-1B', number: '1B', available: true, type: 'aisle', price: 250 },
                  { id: 'seat-1F', number: '1F', available: false, type: 'window', price: 250 },
                ],
              },
            ],
          },
          {
            section: 'economy',
            rows: Array.from({ length: 25 }, (_, i) => ({
              rowNumber: i + 6,
              seats: [
                { id: `seat-${i + 6}A`, number: `${i + 6}A`, available: true, type: 'window', price: 0 },
                { id: `seat-${i + 6}B`, number: `${i + 6}B`, available: true, type: 'middle', price: 0 },
                { id: `seat-${i + 6}C`, number: `${i + 6}C`, available: true, type: 'aisle', price: 0 },
                { id: `seat-${i + 6}D`, number: `${i + 6}D`, available: true, type: 'aisle', price: 0 },
                { id: `seat-${i + 6}E`, number: `${i + 6}E`, available: true, type: 'middle', price: 0 },
                { id: `seat-${i + 6}F`, number: `${i + 6}F`, available: true, type: 'window', price: 0 },
              ],
            })),
          },
        ],
        legend: {
          available: 'Available',
          occupied: 'Occupied',
          selected: 'Selected',
          blocked: 'Blocked',
        },
      };

      mockFlightService.getFlightSeats.mockResolvedValue(mockSeatMap as any);

      const response = await request(app).get(`/flights/${flightId}/seats`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.seatMap).toBeDefined();
      expect(response.body.data.configuration).toBeDefined();
      expect(mockFlightService.getFlightSeats).toHaveBeenCalledWith(flightId);
    });

    it('should filter seats by class', async () => {
      const classFilter = 'economy';
      
      await request(app)
        .get(`/flights/${flightId}/seats`)
        .query({ class: classFilter });

      expect(mockFlightService.getFlightSeats).toHaveBeenCalledWith(flightId, { class: classFilter });
    });

    it('should handle seat selection conflicts', async () => {
      const mockSeatMap = {
        seatMap: [],
        warnings: [
          {
            type: 'SEAT_TAKEN',
            message: 'Seat 12A is no longer available',
            seatId: 'seat-12A',
          },
        ],
      };

      mockFlightService.getFlightSeats.mockResolvedValue(mockSeatMap as any);

      const response = await request(app).get(`/flights/${flightId}/seats`);

      expect(response.body.data.warnings).toBeDefined();
      expect(response.body.data.warnings[0].type).toBe('SEAT_TAKEN');
    });
  });

  describe('GET /flights/popular-destinations', () => {
    it('should get popular destinations', async () => {
      const mockDestinations = [
        {
          code: 'LAX',
          name: 'Los Angeles',
          country: 'United States',
          bookings: 1250,
          averagePrice: 350,
          image: 'la-image.jpg',
          description: 'City of Angels',
          trending: true,
        },
        {
          code: 'LHR',
          name: 'London',
          country: 'United Kingdom',
          bookings: 980,
          averagePrice: 650,
          image: 'london-image.jpg',
          description: 'Historic capital',
          trending: false,
        },
      ];

      mockFlightService.getPopularDestinations.mockResolvedValue(mockDestinations as any);

      const response = await request(app).get('/flights/popular-destinations');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockDestinations);
      expect(mockFlightService.getPopularDestinations).toHaveBeenCalled();
    });

    it('should filter by origin', async () => {
      const origin = 'JFK';
      
      await request(app)
        .get('/flights/popular-destinations')
        .query({ from: origin });

      expect(mockFlightService.getPopularDestinations).toHaveBeenCalledWith({ from: origin });
    });

    it('should limit results', async () => {
      const limit = 5;
      
      await request(app)
        .get('/flights/popular-destinations')
        .query({ limit });

      expect(mockFlightService.getPopularDestinations).toHaveBeenCalledWith({ limit });
    });
  });

  describe('GET /flights/price-calendar', () => {
    it('should get price calendar data', async () => {
      const mockPriceCalendar = {
        route: { from: 'JFK', to: 'LAX' },
        dates: [
          { date: '2024-03-15', price: 299, available: true },
          { date: '2024-03-16', price: 320, available: true },
          { date: '2024-03-17', price: 275, available: true, deal: true },
        ],
        statistics: {
          averagePrice: 298,
          lowestPrice: 275,
          highestPrice: 320,
          bestDay: '2024-03-17',
        },
      };

      mockFlightService.getPriceCalendar.mockResolvedValue(mockPriceCalendar as any);

      const response = await request(app)
        .get('/flights/price-calendar')
        .query({ from: 'JFK', to: 'LAX', month: '2024-03' });

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockPriceCalendar);
    });

    it('should validate required parameters', async () => {
      const response = await request(app).get('/flights/price-calendar');

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
    });
  });

  describe('GET /flights/deals', () => {
    it('should get current deals and promotions', async () => {
      const mockDeals = [
        {
          id: 'deal-1',
          title: 'Spring Break Special',
          description: '25% off flights to Miami',
          discount: 0.25,
          validUntil: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          routes: ['JFK-MIA', 'LAX-MIA'],
          promoCode: 'SPRING25',
          terms: 'Valid for bookings made by March 31st',
        },
        {
          id: 'deal-2',
          title: 'Last Minute Deals',
          description: 'Up to 40% off flights departing within 7 days',
          discount: 0.40,
          validUntil: new Date(Date.now() + 24 * 60 * 60 * 1000),
          lastMinute: true,
        },
      ];

      mockFlightService.getDeals.mockResolvedValue(mockDeals as any);

      const response = await request(app).get('/flights/deals');

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockDeals);
    });

    it('should filter deals by type', async () => {
      await request(app)
        .get('/flights/deals')
        .query({ type: 'last-minute' });

      expect(mockFlightService.getDeals).toHaveBeenCalledWith({ type: 'last-minute' });
    });
  });

  describe('POST /flights/:flightId/price-alert', () => {
    const flightId = 'flight-1';
    const token = 'valid-token';

    beforeEach(() => {
      // Mock authentication middleware
      app.use((req: any, res, next) => {
        req.user = { id: 'user-1', email: 'test@example.com' };
        next();
      });
    });

    it('should create price alert successfully', async () => {
      const alertData = {
        targetPrice: 250,
        email: 'test@example.com',
        alertType: 'price_drop',
      };

      const mockAlert = {
        id: 'alert-1',
        userId: 'user-1',
        flightId,
        targetPrice: 250,
        currentPrice: 299,
        active: true,
        createdAt: new Date(),
      };

      mockFlightService.createPriceAlert.mockResolvedValue(mockAlert as any);

      const response = await request(app)
        .post(`/flights/${flightId}/price-alert`)
        .set('Authorization', `Bearer ${token}`)
        .send(alertData);

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockAlert);
      expect(mockFlightService.createPriceAlert).toHaveBeenCalledWith(
        flightId,
        'user-1',
        alertData
      );
    });

    it('should require authentication', async () => {
      const response = await request(app)
        .post(`/flights/${flightId}/price-alert`)
        .send({ targetPrice: 250 });

      expect(response.status).toBe(401);
    });

    it('should validate alert data', async () => {
      const invalidData = {
        targetPrice: -50, // Invalid negative price
        email: 'invalid-email',
      };

      const response = await request(app)
        .post(`/flights/${flightId}/price-alert`)
        .set('Authorization', `Bearer ${token}`)
        .send(invalidData);

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
    });
  });

  describe('Admin endpoints', () => {
    const adminToken = 'admin-token';

    beforeEach(() => {
      // Mock admin authentication
      app.use((req: any, res, next) => {
        req.user = { id: 'admin-1', email: 'admin@example.com', role: 'ADMIN' };
        next();
      });
    });

    describe('POST /admin/flights', () => {
      it('should create flight successfully', async () => {
        const flightData = {
          flightNumber: 'AA123',
          airlineId: 'airline-1',
          aircraftId: 'aircraft-1',
          departureAirportId: 'airport-jfk',
          arrivalAirportId: 'airport-lax',
          departureTime: '2024-03-15T08:00:00Z',
          arrivalTime: '2024-03-15T11:30:00Z',
          price: 299.99,
          totalSeats: 180,
        };

        const mockCreatedFlight = {
          id: 'flight-new',
          ...flightData,
          status: 'SCHEDULED',
          availableSeats: 180,
        };

        mockFlightService.createFlight.mockResolvedValue(mockCreatedFlight as any);

        const response = await request(app)
          .post('/admin/flights')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(flightData);

        expect(response.status).toBe(201);
        expect(response.body.success).toBe(true);
        expect(response.body.data).toEqual(mockCreatedFlight);
      });

      it('should require admin role', async () => {
        // Override middleware for this test
        app.use((req: any, res, next) => {
          req.user = { id: 'user-1', role: 'USER' };
          next();
        });

        const response = await request(app)
          .post('/admin/flights')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({});

        expect(response.status).toBe(403);
      });
    });

    describe('POST /admin/flights/bulk-import', () => {
      it('should bulk import flights', async () => {
        const bulkData = {
          flights: [
            generateFlightData({ flightNumber: 'AA123' }),
            generateFlightData({ flightNumber: 'UA456' }),
          ],
          validateOnly: false,
        };

        const mockResult = {
          imported: 2,
          failed: 0,
          errors: [],
          flights: bulkData.flights,
        };

        mockFlightService.bulkImportFlights.mockResolvedValue(mockResult as any);

        const response = await request(app)
          .post('/admin/flights/bulk-import')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(bulkData);

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.data.imported).toBe(2);
      });

      it('should validate bulk import data', async () => {
        const invalidData = {
          flights: [
            { flightNumber: '' }, // Invalid flight
          ],
          validateOnly: true,
        };

        const mockResult = {
          imported: 0,
          failed: 1,
          errors: [{ row: 0, message: 'Flight number is required' }],
        };

        mockFlightService.bulkImportFlights.mockResolvedValue(mockResult as any);

        const response = await request(app)
          .post('/admin/flights/bulk-import')
          .set('Authorization', `Bearer ${adminToken}`)
          .send(invalidData);

        expect(response.status).toBe(400);
        expect(response.body.data.errors).toHaveLength(1);
      });
    });
  });

  describe('Error handling and edge cases', () => {
    it('should handle service unavailable errors', async () => {
      mockFlightService.searchFlights.mockRejectedValue(new Error('Service unavailable'));

      const response = await request(app)
        .get('/flights/search')
        .query({ from: 'JFK', to: 'LAX', departureDate: '2024-03-15', passengers: '1' });

      expect(response.status).toBe(500);
      expect(response.body.success).toBe(false);
    });

    it('should handle invalid date formats gracefully', async () => {
      const response = await request(app)
        .get('/flights/search')
        .query({ from: 'JFK', to: 'LAX', departureDate: 'invalid-date', passengers: '1' });

      expect(response.status).toBe(400);
      expect(response.body.errors).toBeDefined();
    });

    it('should handle past dates appropriately', async () => {
      const pastDate = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0];
      
      const response = await request(app)
        .get('/flights/search')
        .query({ from: 'JFK', to: 'LAX', departureDate: pastDate, passengers: '1' });

      expect(response.status).toBe(400);
      expect(response.body.message).toContain('past date');
    });

    it('should handle concurrent seat booking conflicts', async () => {
      const error = new Error('Seat no longer available');
      (error as any).code = 'SEAT_UNAVAILABLE';
      mockFlightService.getFlightSeats.mockRejectedValue(error);

      const response = await request(app).get('/flights/flight-1/seats');

      expect(response.status).toBe(409);
      expect(response.body.message).toContain('no longer available');
    });

    it('should handle rate limiting', async () => {
      const responses = [];
      
      // Simulate multiple rapid requests
      for (let i = 0; i < 10; i++) {
        const response = await request(app)
          .get('/flights/search')
          .query({ from: 'JFK', to: 'LAX', departureDate: '2024-03-15', passengers: '1' });
        responses.push(response);
      }

      // Some requests should be rate limited
      const rateLimitedResponses = responses.filter(r => r.status === 429);
      expect(rateLimitedResponses.length).toBeGreaterThan(0);
    });

    it('should validate airport codes', async () => {
      const invalidCodes = ['INVALID', '123', 'J'];
      
      for (const code of invalidCodes) {
        const response = await request(app)
          .get('/flights/search')
          .query({ from: code, to: 'LAX', departureDate: '2024-03-15', passengers: '1' });

        expect(response.status).toBe(400);
        expect(response.body.errors).toBeDefined();
      }
    });

    it('should handle timezone edge cases', async () => {
      // Test midnight departures and arrivals across timezones
      TimeHelper.mockSystemTime(new Date('2024-03-15T23:59:59Z'));

      const response = await request(app)
        .get('/flights/search')
        .query({ from: 'JFK', to: 'LAX', departureDate: '2024-03-16', passengers: '1' });

      // Should still be valid as we're searching for tomorrow
      expect(response.status).not.toBe(400);
    });
  });

  describe('Performance requirements', () => {
    it('should respond to search within 500ms', async () => {
      mockFlightService.searchFlights.mockResolvedValue({
        flights: Array.from({ length: 20 }, () => testFlights.upcomingFlight),
        pagination: { page: 1, limit: 20, total: 100, totalPages: 5 },
      } as any);

      const { duration } = await PerformanceTestHelper.measureExecutionTime(async () => {
        await request(app)
          .get('/flights/search')
          .query({ from: 'JFK', to: 'LAX', departureDate: '2024-03-15', passengers: '1' });
      });

      expect(duration).toBeLessThan(500);
    });

    it('should handle concurrent searches efficiently', async () => {
      mockFlightService.searchFlights.mockResolvedValue({
        flights: [],
        pagination: { page: 1, limit: 20, total: 0, totalPages: 0 },
      } as any);

      const { successes, failures, averageTime } = await PerformanceTestHelper.testConcurrentRequests(
        () => request(app)
          .get('/flights/search')
          .query({ from: 'JFK', to: 'LAX', departureDate: '2024-03-15', passengers: '1' }),
        10
      );

      expect(successes).toBe(10);
      expect(failures).toBe(0);
      expect(averageTime).toBeLessThan(1000);
    });
  });
});