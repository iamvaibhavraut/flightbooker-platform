import { Server } from 'socket.io';
import { createServer } from 'http';
import Client from 'socket.io-client';
import { PrismaClient } from '@prisma/client';
import { setupTestEnvironment, cleanupTestEnvironment } from '../utils/test-db';
import { ApiTestHelper, createMockSocket, createMockIO, TimeHelper } from '../utils/test-helpers';
import { testUsers, testBookings, testFlights } from '../utils/test-fixtures';
import { WebSocketService } from '@/services/websocket';
import { BookingService } from '@/services/booking';
import { FlightService } from '@/services/flight';
import { NotificationService } from '@/services/notification';

// Mock services
jest.mock('@/services/booking');
jest.mock('@/services/flight');
jest.mock('@/services/notification');

const MockedBookingService = BookingService as jest.MockedClass<typeof BookingService>;
const MockedFlightService = FlightService as jest.MockedClass<typeof FlightService>;
const MockedNotificationService = NotificationService as jest.MockedClass<typeof NotificationService>;

describe('WebSocket Integration Tests', () => {
  let server: any;
  let io: Server;
  let prisma: PrismaClient;
  let wsService: WebSocketService;
  let mockBookingService: jest.Mocked<BookingService>;
  let mockFlightService: jest.Mocked<FlightService>;
  let mockNotificationService: jest.Mocked<NotificationService>;
  
  // Client sockets for testing
  let userSocket: any;
  let adminSocket: any;
  let guestSocket: any;

  beforeAll(async () => {
    prisma = await setupTestEnvironment();
    
    // Create HTTP server
    server = createServer();
    
    // Initialize Socket.IO server
    io = new Server(server, {
      cors: {
        origin: '*',
        methods: ['GET', 'POST'],
      },
    });

    // Initialize WebSocket service
    wsService = new WebSocketService(io);
    
    // Mock services
    mockBookingService = {
      getBookingById: jest.fn(),
      updateBookingStatus: jest.fn(),
      getBookingUpdates: jest.fn(),
    } as any;

    mockFlightService = {
      getFlightById: jest.fn(),
      getFlightUpdates: jest.fn(),
      subscribeToFlightUpdates: jest.fn(),
    } as any;

    mockNotificationService = {
      sendNotification: jest.fn(),
      getUnreadNotifications: jest.fn(),
      markAsRead: jest.fn(),
    } as any;

    MockedBookingService.mockImplementation(() => mockBookingService);
    MockedFlightService.mockImplementation(() => mockFlightService);
    MockedNotificationService.mockImplementation(() => mockNotificationService);

    // Start server
    await new Promise<void>((resolve) => {
      server.listen(3001, () => {
        resolve();
      });
    });
  });

  afterAll(async () => {
    await cleanupTestEnvironment();
    io.close();
    server.close();
  });

  beforeEach(async () => {
    // Clear database between tests
    await prisma.booking.deleteMany();
    await prisma.user.deleteMany();
    await prisma.flight.deleteMany();

    // Reset all mocks
    jest.clearAllMocks();
  });

  afterEach(() => {
    // Disconnect all test clients
    if (userSocket?.connected) userSocket.disconnect();
    if (adminSocket?.connected) adminSocket.disconnect();
    if (guestSocket?.connected) guestSocket.disconnect();

    TimeHelper.restoreSystemTime();
  });

  describe('Connection and Authentication', () => {
    it('should authenticate user on connection', (done) => {
      const userToken = new ApiTestHelper(null as any).generateAuthToken('user-1');
      
      userSocket = Client('http://localhost:3001', {
        auth: { token: userToken },
      });

      userSocket.on('connect', () => {
        expect(userSocket.connected).toBe(true);
        
        // Should join user-specific room
        userSocket.on('authenticated', (data: any) => {
          expect(data.userId).toBe('user-1');
          expect(data.rooms).toContain('user-user-1');
          done();
        });
      });

      userSocket.on('connect_error', (error: any) => {
        done(error);
      });
    });

    it('should reject invalid authentication tokens', (done) => {
      guestSocket = Client('http://localhost:3001', {
        auth: { token: 'invalid-token' },
      });

      guestSocket.on('connect_error', (error: any) => {
        expect(error.message).toContain('Authentication failed');
        done();
      });
    });

    it('should allow guest connections without authentication', (done) => {
      guestSocket = Client('http://localhost:3001');

      guestSocket.on('connect', () => {
        expect(guestSocket.connected).toBe(true);
        
        guestSocket.on('guest_connected', (data: any) => {
          expect(data.isGuest).toBe(true);
          expect(data.permissions).toEqual(['flight_updates', 'price_alerts']);
          done();
        });
      });
    });

    it('should handle admin connections with elevated permissions', (done) => {
      const adminToken = new ApiTestHelper(null as any).generateAuthToken('admin-1', 'ADMIN');
      
      adminSocket = Client('http://localhost:3001', {
        auth: { token: adminToken },
      });

      adminSocket.on('connect', () => {
        adminSocket.on('authenticated', (data: any) => {
          expect(data.role).toBe('ADMIN');
          expect(data.rooms).toContain('admin');
          expect(data.permissions).toContain('manage_bookings');
          done();
        });
      });
    });
  });

  describe('Real-time Booking Updates', () => {
    beforeEach(() => {
      const userToken = new ApiTestHelper(null as any).generateAuthToken('user-1');
      userSocket = Client('http://localhost:3001', {
        auth: { token: userToken },
      });
    });

    it('should receive booking status updates', (done) => {
      const bookingId = 'booking-1';
      const statusUpdate = {
        bookingId,
        status: 'CONFIRMED',
        paymentStatus: 'COMPLETED',
        message: 'Your booking has been confirmed!',
        timestamp: new Date(),
      };

      userSocket.on('connect', () => {
        // Subscribe to booking updates
        userSocket.emit('subscribe_booking', { bookingId });

        // Listen for status updates
        userSocket.on('booking_status_updated', (data: any) => {
          expect(data.bookingId).toBe(bookingId);
          expect(data.status).toBe('CONFIRMED');
          expect(data.message).toContain('confirmed');
          done();
        });

        // Simulate server-side status update
        setTimeout(() => {
          wsService.emitToUser('user-1', 'booking_status_updated', statusUpdate);
        }, 100);
      });
    });

    it('should handle booking payment updates', (done) => {
      const paymentUpdate = {
        bookingId: 'booking-1',
        paymentStatus: 'PROCESSING',
        amount: 299.99,
        currency: 'USD',
        estimatedCompletion: new Date(Date.now() + 2 * 60 * 1000),
        message: 'Processing your payment...',
      };

      userSocket.on('connect', () => {
        userSocket.emit('subscribe_booking', { bookingId: 'booking-1' });

        userSocket.on('booking_payment_updated', (data: any) => {
          expect(data.paymentStatus).toBe('PROCESSING');
          expect(data.amount).toBe(299.99);
          expect(data.estimatedCompletion).toBeDefined();
          done();
        });

        setTimeout(() => {
          wsService.emitToUser('user-1', 'booking_payment_updated', paymentUpdate);
        }, 100);
      });
    });

    it('should send booking expiry warnings', (done) => {
      const expiryWarning = {
        bookingId: 'booking-1',
        expiresAt: new Date(Date.now() + 5 * 60 * 1000), // 5 minutes
        timeRemaining: 300, // seconds
        message: 'Your booking will expire in 5 minutes. Complete payment to secure your reservation.',
      };

      userSocket.on('connect', () => {
        userSocket.on('booking_expiry_warning', (data: any) => {
          expect(data.timeRemaining).toBe(300);
          expect(data.message).toContain('expire in 5 minutes');
          done();
        });

        setTimeout(() => {
          wsService.emitToUser('user-1', 'booking_expiry_warning', expiryWarning);
        }, 100);
      });
    });

    it('should handle booking cancellation notifications', (done) => {
      const cancellationNotice = {
        bookingId: 'booking-1',
        reason: 'Flight cancelled by airline',
        refundAmount: 299.99,
        refundMethod: 'original_payment_method',
        estimatedRefundDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        rebookingOptions: [
          {
            flightId: 'flight-alternative-1',
            departure: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
            priceDifference: 0,
          },
        ],
      };

      userSocket.on('connect', () => {
        userSocket.on('booking_cancelled', (data: any) => {
          expect(data.reason).toContain('cancelled by airline');
          expect(data.refundAmount).toBe(299.99);
          expect(data.rebookingOptions).toHaveLength(1);
          done();
        });

        setTimeout(() => {
          wsService.emitToUser('user-1', 'booking_cancelled', cancellationNotice);
        }, 100);
      });
    });
  });

  describe('Real-time Flight Updates', () => {
    beforeEach(() => {
      guestSocket = Client('http://localhost:3001');
    });

    it('should broadcast flight status changes to all subscribers', (done) => {
      const flightId = 'flight-1';
      const statusUpdate = {
        flightId,
        status: 'DELAYED',
        gate: 'B12',
        terminal: 'T2',
        estimatedDeparture: new Date(Date.now() + 60 * 60 * 1000), // 1 hour delay
        delay: 60, // minutes
        reason: 'Weather conditions',
        lastUpdated: new Date(),
      };

      guestSocket.on('connect', () => {
        // Subscribe to flight updates
        guestSocket.emit('subscribe_flight', { flightId });

        guestSocket.on('flight_status_updated', (data: any) => {
          expect(data.flightId).toBe(flightId);
          expect(data.status).toBe('DELAYED');
          expect(data.delay).toBe(60);
          expect(data.reason).toBe('Weather conditions');
          done();
        });

        // Simulate flight status update
        setTimeout(() => {
          wsService.broadcastToRoom(`flight-${flightId}`, 'flight_status_updated', statusUpdate);
        }, 100);
      });
    });

    it('should handle gate changes', (done) => {
      const gateChange = {
        flightId: 'flight-1',
        oldGate: 'A10',
        newGate: 'B15',
        terminal: 'T2',
        reason: 'Aircraft change',
        timestamp: new Date(),
      };

      guestSocket.on('connect', () => {
        guestSocket.emit('subscribe_flight', { flightId: 'flight-1' });

        guestSocket.on('flight_gate_changed', (data: any) => {
          expect(data.oldGate).toBe('A10');
          expect(data.newGate).toBe('B15');
          expect(data.reason).toBe('Aircraft change');
          done();
        });

        setTimeout(() => {
          wsService.broadcastToRoom('flight-flight-1', 'flight_gate_changed', gateChange);
        }, 100);
      });
    });

    it('should provide boarding announcements', (done) => {
      const boardingAnnouncement = {
        flightId: 'flight-1',
        phase: 'BOARDING_STARTED',
        gate: 'A12',
        groups: ['business', 'premium'],
        message: 'We are now boarding business and premium passengers.',
        priority: 'high',
      };

      guestSocket.on('connect', () => {
        guestSocket.emit('subscribe_flight', { flightId: 'flight-1' });

        guestSocket.on('flight_boarding_announcement', (data: any) => {
          expect(data.phase).toBe('BOARDING_STARTED');
          expect(data.groups).toContain('business');
          expect(data.priority).toBe('high');
          done();
        });

        setTimeout(() => {
          wsService.broadcastToRoom('flight-flight-1', 'flight_boarding_announcement', boardingAnnouncement);
        }, 100);
      });
    });
  });

  describe('Price Alerts and Notifications', () => {
    beforeEach(() => {
      const userToken = new ApiTestHelper(null as any).generateAuthToken('user-1');
      userSocket = Client('http://localhost:3001', {
        auth: { token: userToken },
      });
    });

    it('should send price drop alerts', (done) => {
      const priceAlert = {
        alertId: 'alert-1',
        flightId: 'flight-1',
        route: 'JFK → LAX',
        oldPrice: 350.00,
        newPrice: 299.99,
        discountPercentage: 14.3,
        validUntil: new Date(Date.now() + 24 * 60 * 60 * 1000),
        message: 'Great news! The price for your watched flight has dropped by $50.01!',
      };

      userSocket.on('connect', () => {
        userSocket.on('price_alert', (data: any) => {
          expect(data.oldPrice).toBe(350.00);
          expect(data.newPrice).toBe(299.99);
          expect(data.discountPercentage).toBe(14.3);
          expect(data.route).toBe('JFK → LAX');
          done();
        });

        setTimeout(() => {
          wsService.emitToUser('user-1', 'price_alert', priceAlert);
        }, 100);
      });
    });

    it('should handle flash sale notifications', (done) => {
      const flashSale = {
        id: 'sale-1',
        title: 'Flash Sale: 40% off Miami flights!',
        routes: ['JFK-MIA', 'LAX-MIA', 'ORD-MIA'],
        discount: 0.40,
        validUntil: new Date(Date.now() + 4 * 60 * 60 * 1000), // 4 hours
        promoCode: 'FLASH40',
        minBookingAmount: 200,
        priority: 'urgent',
      };

      guestSocket = Client('http://localhost:3001');
      
      guestSocket.on('connect', () => {
        guestSocket.on('flash_sale', (data: any) => {
          expect(data.discount).toBe(0.40);
          expect(data.promoCode).toBe('FLASH40');
          expect(data.priority).toBe('urgent');
          done();
        });

        setTimeout(() => {
          wsService.broadcast('flash_sale', flashSale);
        }, 100);
      });
    });

    it('should send targeted promotional offers', (done) => {
      const promotion = {
        id: 'promo-1',
        userId: 'user-1',
        title: 'Your personalized travel deal',
        destinations: ['Paris', 'Rome', 'Barcelona'],
        discount: 0.25,
        reason: 'Based on your recent searches',
        validUntil: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        targetedOffer: true,
      };

      userSocket.on('connect', () => {
        userSocket.on('personalized_offer', (data: any) => {
          expect(data.targetedOffer).toBe(true);
          expect(data.destinations).toContain('Paris');
          expect(data.reason).toContain('recent searches');
          done();
        });

        setTimeout(() => {
          wsService.emitToUser('user-1', 'personalized_offer', promotion);
        }, 100);
      });
    });
  });

  describe('Admin Real-time Features', () => {
    beforeEach(() => {
      const adminToken = new ApiTestHelper(null as any).generateAuthToken('admin-1', 'ADMIN');
      adminSocket = Client('http://localhost:3001', {
        auth: { token: adminToken },
      });
    });

    it('should provide real-time booking analytics', (done) => {
      const analyticsUpdate = {
        timestamp: new Date(),
        metrics: {
          activeBookings: 45,
          pendingPayments: 12,
          completedToday: 89,
          revenue: 26750.50,
          conversionRate: 0.342,
        },
        alerts: [
          {
            type: 'high_abandonment',
            message: 'Booking abandonment rate is 15% above average',
            severity: 'warning',
          },
        ],
      };

      adminSocket.on('connect', () => {
        // Join admin analytics room
        adminSocket.emit('join_admin_analytics');

        adminSocket.on('analytics_update', (data: any) => {
          expect(data.metrics.activeBookings).toBe(45);
          expect(data.metrics.revenue).toBe(26750.50);
          expect(data.alerts).toHaveLength(1);
          done();
        });

        setTimeout(() => {
          wsService.emitToRoom('admin_analytics', 'analytics_update', analyticsUpdate);
        }, 100);
      });
    });

    it('should handle urgent customer support alerts', (done) => {
      const supportAlert = {
        id: 'support-1',
        type: 'urgent_refund_request',
        bookingId: 'booking-urgent',
        userId: 'user-distressed',
        customerEmail: 'customer@example.com',
        issue: 'Flight cancelled, needs immediate refund for medical emergency',
        priority: 'critical',
        timestamp: new Date(),
        estimatedValue: 1250.00,
      };

      adminSocket.on('connect', () => {
        adminSocket.emit('join_admin_support');

        adminSocket.on('urgent_support_alert', (data: any) => {
          expect(data.priority).toBe('critical');
          expect(data.type).toBe('urgent_refund_request');
          expect(data.estimatedValue).toBe(1250.00);
          done();
        });

        setTimeout(() => {
          wsService.emitToRoom('admin_support', 'urgent_support_alert', supportAlert);
        }, 100);
      });
    });

    it('should broadcast system maintenance notifications', (done) => {
      const maintenanceNotice = {
        id: 'maintenance-1',
        title: 'Scheduled System Maintenance',
        startTime: new Date(Date.now() + 60 * 60 * 1000), // 1 hour from now
        endTime: new Date(Date.now() + 3 * 60 * 60 * 1000), // 3 hours from now
        affectedServices: ['booking', 'payment'],
        message: 'We will be performing scheduled maintenance. Booking services may be temporarily unavailable.',
        severity: 'info',
      };

      adminSocket.on('connect', () => {
        adminSocket.on('system_maintenance', (data: any) => {
          expect(data.affectedServices).toContain('booking');
          expect(data.severity).toBe('info');
          done();
        });

        setTimeout(() => {
          wsService.broadcast('system_maintenance', maintenanceNotice);
        }, 100);
      });
    });
  });

  describe('Error Handling and Resilience', () => {
    it('should handle connection drops gracefully', (done) => {
      const userToken = new ApiTestHelper(null as any).generateAuthToken('user-1');
      userSocket = Client('http://localhost:3001', {
        auth: { token: userToken },
      });

      let reconnectCount = 0;

      userSocket.on('connect', () => {
        if (reconnectCount === 0) {
          // Simulate connection drop
          userSocket.disconnect();
        } else {
          // Successful reconnection
          expect(reconnectCount).toBe(1);
          done();
        }
      });

      userSocket.on('disconnect', () => {
        reconnectCount++;
        // Attempt to reconnect
        setTimeout(() => {
          userSocket.connect();
        }, 100);
      });
    });

    it('should handle invalid event subscriptions', (done) => {
      const userToken = new ApiTestHelper(null as any).generateAuthToken('user-1');
      userSocket = Client('http://localhost:3001', {
        auth: { token: userToken },
      });

      userSocket.on('connect', () => {
        // Try to subscribe to non-existent booking
        userSocket.emit('subscribe_booking', { bookingId: 'non-existent' });

        userSocket.on('subscription_error', (data: any) => {
          expect(data.error).toContain('Booking not found');
          expect(data.bookingId).toBe('non-existent');
          done();
        });
      });
    });

    it('should rate limit event emissions', (done) => {
      const userToken = new ApiTestHelper(null as any).generateAuthToken('user-1');
      userSocket = Client('http://localhost:3001', {
        auth: { token: userToken },
      });

      let eventCount = 0;

      userSocket.on('connect', () => {
        // Send many events rapidly
        for (let i = 0; i < 100; i++) {
          userSocket.emit('subscribe_flight', { flightId: `flight-${i}` });
        }

        userSocket.on('rate_limit_exceeded', (data: any) => {
          expect(data.message).toContain('Too many requests');
          done();
        });
      });
    });

    it('should handle malformed event data', (done) => {
      const userToken = new ApiTestHelper(null as any).generateAuthToken('user-1');
      userSocket = Client('http://localhost:3001', {
        auth: { token: userToken },
      });

      userSocket.on('connect', () => {
        // Send malformed subscription data
        userSocket.emit('subscribe_booking', { invalidField: 'test' });

        userSocket.on('validation_error', (data: any) => {
          expect(data.error).toContain('Invalid subscription data');
          done();
        });
      });
    });
  });

  describe('Performance and Scalability', () => {
    it('should handle multiple concurrent connections efficiently', async () => {
      const connections: any[] = [];
      const connectionPromises = [];

      // Create 50 concurrent connections
      for (let i = 0; i < 50; i++) {
        const token = new ApiTestHelper(null as any).generateAuthToken(`user-${i}`);
        const promise = new Promise<void>((resolve) => {
          const socket = Client('http://localhost:3001', {
            auth: { token },
          });

          socket.on('connect', () => {
            connections.push(socket);
            resolve();
          });
        });
        connectionPromises.push(promise);
      }

      await Promise.all(connectionPromises);

      expect(connections).toHaveLength(50);

      // Broadcast to all connections
      const startTime = Date.now();
      wsService.broadcast('test_message', { message: 'Hello everyone!' });

      // Wait for all connections to receive the message
      const messagePromises = connections.map((socket) => 
        new Promise<void>((resolve) => {
          socket.on('test_message', () => resolve());
        })
      );

      await Promise.all(messagePromises);
      const endTime = Date.now();

      // Should handle broadcast in reasonable time
      expect(endTime - startTime).toBeLessThan(1000);

      // Cleanup
      connections.forEach(socket => socket.disconnect());
    });

    it('should efficiently manage room subscriptions', (done) => {
      const userToken = new ApiTestHelper(null as any).generateAuthToken('user-1');
      userSocket = Client('http://localhost:3001', {
        auth: { token: userToken },
      });

      userSocket.on('connect', () => {
        const flightIds = Array.from({ length: 20 }, (_, i) => `flight-${i}`);
        
        // Subscribe to multiple flights
        flightIds.forEach(flightId => {
          userSocket.emit('subscribe_flight', { flightId });
        });

        // Verify subscription confirmations
        let confirmationCount = 0;
        userSocket.on('subscription_confirmed', (data: any) => {
          confirmationCount++;
          if (confirmationCount === 20) {
            // All subscriptions confirmed
            expect(confirmationCount).toBe(20);
            done();
          }
        });
      });
    });

    it('should handle memory efficiently with large user bases', async () => {
      const startMemory = process.memoryUsage().heapUsed;

      // Simulate large number of user sessions
      for (let i = 0; i < 1000; i++) {
        wsService.addUserToRoom(`user-${i}`, `user-user-${i}`);
      }

      const endMemory = process.memoryUsage().heapUsed;
      const memoryIncrease = (endMemory - startMemory) / 1024 / 1024; // MB

      // Memory increase should be reasonable (less than 50MB for 1000 users)
      expect(memoryIncrease).toBeLessThan(50);
    });
  });

  describe('Security and Authorization', () => {
    it('should prevent unauthorized access to private booking updates', (done) => {
      const userToken = new ApiTestHelper(null as any).generateAuthToken('user-1');
      const otherUserToken = new ApiTestHelper(null as any).generateAuthToken('user-2');

      userSocket = Client('http://localhost:3001', {
        auth: { token: userToken },
      });

      const otherSocket = Client('http://localhost:3001', {
        auth: { token: otherUserToken },
      });

      userSocket.on('connect', () => {
        // user-2 tries to subscribe to user-1's booking
        otherSocket.emit('subscribe_booking', { bookingId: 'user-1-booking' });

        otherSocket.on('authorization_error', (data: any) => {
          expect(data.error).toContain('Unauthorized access');
          otherSocket.disconnect();
          done();
        });
      });
    });

    it('should validate and sanitize incoming event data', (done) => {
      const userToken = new ApiTestHelper(null as any).generateAuthToken('user-1');
      userSocket = Client('http://localhost:3001', {
        auth: { token: userToken },
      });

      userSocket.on('connect', () => {
        // Send potentially dangerous data
        userSocket.emit('subscribe_booking', {
          bookingId: '<script>alert("xss")</script>',
          maliciousField: '../../etc/passwd',
        });

        userSocket.on('validation_error', (data: any) => {
          expect(data.sanitized).toBe(true);
          expect(data.error).toContain('Invalid characters');
          done();
        });
      });
    });

    it('should prevent event injection attacks', (done) => {
      const userToken = new ApiTestHelper(null as any).generateAuthToken('user-1');
      userSocket = Client('http://localhost:3001', {
        auth: { token: userToken },
      });

      userSocket.on('connect', () => {
        // Attempt to inject malicious events
        userSocket.emit('admin_override', { 
          command: 'grant_admin_access',
          targetUser: 'user-1',
        });

        userSocket.on('security_violation', (data: any) => {
          expect(data.violation).toBe('unauthorized_event');
          expect(data.blocked).toBe(true);
          done();
        });
      });
    });
  });

  describe('Message Queuing and Delivery Guarantees', () => {
    it('should queue messages for offline users', async () => {
      const userId = 'user-offline';
      const message = {
        type: 'booking_confirmed',
        bookingId: 'booking-1',
        message: 'Your booking has been confirmed!',
      };

      // Send message to offline user
      wsService.emitToUser(userId, 'booking_confirmed', message);

      // User comes online
      const userToken = new ApiTestHelper(null as any).generateAuthToken(userId);
      userSocket = Client('http://localhost:3001', {
        auth: { token: userToken },
      });

      await new Promise<void>((resolve) => {
        userSocket.on('connect', () => {
          userSocket.on('queued_message', (data: any) => {
            expect(data.type).toBe('booking_confirmed');
            expect(data.message).toContain('confirmed');
            resolve();
          });
        });
      });
    });

    it('should handle message delivery acknowledgments', (done) => {
      const userToken = new ApiTestHelper(null as any).generateAuthToken('user-1');
      userSocket = Client('http://localhost:3001', {
        auth: { token: userToken },
      });

      userSocket.on('connect', () => {
        userSocket.on('critical_notification', (data: any, ack: Function) => {
          expect(data.requiresAck).toBe(true);
          
          // Acknowledge message receipt
          ack({ 
            received: true, 
            timestamp: new Date(),
            messageId: data.messageId,
          });
          
          done();
        });

        // Send critical message that requires acknowledgment
        setTimeout(() => {
          wsService.emitToUser('user-1', 'critical_notification', {
            messageId: 'msg-123',
            message: 'Your flight has been cancelled',
            requiresAck: true,
          });
        }, 100);
      });
    });

    it('should retry failed message deliveries', async () => {
      const userId = 'user-unreliable';
      let attemptCount = 0;

      const mockDeliveryAttempt = jest.fn().mockImplementation(() => {
        attemptCount++;
        if (attemptCount < 3) {
          throw new Error('Delivery failed');
        }
        return { delivered: true };
      });

      // Simulate unreliable delivery
      wsService.onDeliveryAttempt = mockDeliveryAttempt;

      await wsService.emitToUserWithRetry(userId, 'important_update', {
        message: 'Important flight update',
      }, { maxRetries: 3, retryDelay: 100 });

      expect(attemptCount).toBe(3);
      expect(mockDeliveryAttempt).toHaveBeenCalledTimes(3);
    });
  });
});