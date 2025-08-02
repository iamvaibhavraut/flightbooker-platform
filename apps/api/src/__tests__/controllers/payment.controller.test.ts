import request from 'supertest';
import express from 'express';
import Stripe from 'stripe';
import { paymentController } from '@/controllers/payment';
import { PaymentService } from '@/services/payment';
import { BookingService } from '@/services/booking';
import { ApiTestHelper, TimeHelper } from '../utils/test-helpers';
import { testBookings, generateBookingData } from '../utils/test-fixtures';

// Mock Stripe
jest.mock('stripe', () => {
  return jest.fn().mockImplementation(() => ({
    paymentIntents: {
      create: jest.fn(),
      retrieve: jest.fn(),
      update: jest.fn(),
      cancel: jest.fn(),
    },
    refunds: {
      create: jest.fn(),
    },
    webhooks: {
      constructEvent: jest.fn(),
    },
    charges: {
      list: jest.fn(),
    },
  }));
});

// Mock services
jest.mock('@/services/payment');
jest.mock('@/services/booking');

const MockedPaymentService = PaymentService as jest.MockedClass<typeof PaymentService>;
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
  requireRole: (role: string) => (req: any, res: any, next: any) => {
    if (req.user?.role === role) {
      next();
    } else {
      res.status(403).json({ success: false, message: 'Insufficient permissions' });
    }
  },
}));

describe('PaymentController', () => {
  let app: express.Application;
  let apiHelper: ApiTestHelper;
  let mockPaymentService: jest.Mocked<PaymentService>;
  let mockBookingService: jest.Mocked<BookingService>;
  let mockStripe: jest.Mocked<Stripe>;

  beforeEach(() => {
    // Create Express app for testing
    app = express();
    app.use(express.json());
    app.use(express.raw({ type: 'application/json' })); // For webhooks

    // Set up routes
    app.post('/payments/:bookingId/intent', paymentController.createPaymentIntent);
    app.post('/payments/:bookingId/confirm', paymentController.confirmPayment);
    app.get('/payments/:paymentId', paymentController.getPaymentDetails);
    app.post('/payments/:paymentId/refund', paymentController.createRefund);
    app.get('/payments/user/history', paymentController.getPaymentHistory);
    app.post('/payments/validate-card', paymentController.validatePaymentMethod);
    app.post('/payments/save-card', paymentController.savePaymentMethod);
    app.get('/payments/user/methods', paymentController.getSavedPaymentMethods);
    app.delete('/payments/methods/:methodId', paymentController.deletePaymentMethod);
    
    // Webhook endpoint
    app.post('/webhooks/stripe', paymentController.handleStripeWebhook);
    
    // Admin endpoints
    app.get('/admin/payments', paymentController.getPaymentsAdmin);
    app.post('/admin/payments/:paymentId/refund', paymentController.adminRefund);
    app.get('/admin/payments/analytics', paymentController.getPaymentAnalytics);

    apiHelper = new ApiTestHelper(app);

    // Mock services
    mockPaymentService = {
      createPaymentIntent: jest.fn(),
      confirmPayment: jest.fn(),
      getPaymentById: jest.fn(),
      createRefund: jest.fn(),
      getPaymentHistory: jest.fn(),
      validatePaymentMethod: jest.fn(),
      savePaymentMethod: jest.fn(),
      getSavedPaymentMethods: jest.fn(),
      deletePaymentMethod: jest.fn(),
      processWebhookEvent: jest.fn(),
      getPaymentsAdmin: jest.fn(),
      adminRefund: jest.fn(),
      getPaymentAnalytics: jest.fn(),
      calculateFees: jest.fn(),
      processFailedPayment: jest.fn(),
    } as any;

    mockBookingService = {
      getBookingById: jest.fn(),
      updateBookingStatus: jest.fn(),
      updatePaymentStatus: jest.fn(),
    } as any;

    mockStripe = new (Stripe as any)() as jest.Mocked<Stripe>;

    MockedPaymentService.mockImplementation(() => mockPaymentService);
    MockedBookingService.mockImplementation(() => mockBookingService);
  });

  afterEach(() => {
    jest.clearAllMocks();
    TimeHelper.restoreSystemTime();
  });

  describe('POST /payments/:bookingId/intent', () => {
    const bookingId = 'booking-1';
    const token = 'valid-token';

    beforeEach(() => {
      app.use((req: any, res, next) => {
        req.user = { id: 'user-1', email: 'test@example.com' };
        next();
      });
    });

    it('should create payment intent successfully', async () => {
      const mockBooking = {
        ...testBookings.pendingBooking,
        totalAmount: 299.99,
        currency: 'USD',
        userId: 'user-1',
      };

      const mockPaymentIntent = {
        id: 'pi_test_123',
        clientSecret: 'pi_test_123_secret',
        amount: 29999, // Stripe uses cents
        currency: 'usd',
        status: 'requires_payment_method',
        metadata: {
          bookingId,
          userId: 'user-1',
        },
        fees: {
          stripeFee: 8.97,
          applicationFee: 5.00,
          totalFees: 13.97,
        },
      };

      mockBookingService.getBookingById.mockResolvedValue(mockBooking as any);
      mockPaymentService.createPaymentIntent.mockResolvedValue(mockPaymentIntent as any);

      const response = await request(app)
        .post(`/payments/${bookingId}/intent`)
        .set('Authorization', `Bearer ${token}`)
        .send({ paymentMethodId: 'pm_test_123' });

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.clientSecret).toBe('pi_test_123_secret');
      expect(response.body.data.amount).toBe(299.99);
      expect(response.body.data.fees).toBeDefined();

      expect(mockPaymentService.createPaymentIntent).toHaveBeenCalledWith({
        bookingId,
        amount: 299.99,
        currency: 'USD',
        userId: 'user-1',
        paymentMethodId: 'pm_test_123',
      });
    });

    it('should require booking ownership', async () => {
      const mockBooking = {
        ...testBookings.pendingBooking,
        userId: 'different-user',
      };

      mockBookingService.getBookingById.mockResolvedValue(mockBooking as any);

      const response = await request(app)
        .post(`/payments/${bookingId}/intent`)
        .set('Authorization', `Bearer ${token}`)
        .send({});

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('access this booking');
    });

    it('should handle already paid bookings', async () => {
      const mockBooking = {
        ...testBookings.confirmedBooking,
        paymentStatus: 'COMPLETED',
        userId: 'user-1',
      };

      mockBookingService.getBookingById.mockResolvedValue(mockBooking as any);

      const response = await request(app)
        .post(`/payments/${bookingId}/intent`)
        .set('Authorization', `Bearer ${token}`)
        .send({});

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('already been paid');
    });

    it('should validate booking expiry', async () => {
      const expiredBooking = {
        ...testBookings.pendingBooking,
        userId: 'user-1',
        createdAt: new Date(Date.now() - 20 * 60 * 1000), // 20 minutes ago
        expiresAt: new Date(Date.now() - 5 * 60 * 1000), // 5 minutes ago
      };

      mockBookingService.getBookingById.mockResolvedValue(expiredBooking as any);

      const response = await request(app)
        .post(`/payments/${bookingId}/intent`)
        .set('Authorization', `Bearer ${token}`)
        .send({});

      expect(response.status).toBe(410);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('expired');
    });

    it('should calculate fees correctly', async () => {
      const mockBooking = {
        ...testBookings.pendingBooking,
        totalAmount: 1000.00,
        userId: 'user-1',
      };

      const mockPaymentIntent = {
        id: 'pi_test_123',
        clientSecret: 'pi_test_123_secret',
        amount: 103000, // $1000 + fees
        currency: 'usd',
        fees: {
          stripeFee: 29.30, // 2.9% + $0.30
          applicationFee: 0,
          totalFees: 29.30,
        },
      };

      mockBookingService.getBookingById.mockResolvedValue(mockBooking as any);
      mockPaymentService.createPaymentIntent.mockResolvedValue(mockPaymentIntent as any);

      const response = await request(app)
        .post(`/payments/${bookingId}/intent`)
        .set('Authorization', `Bearer ${token}`)
        .send({});

      expect(response.body.data.fees.stripeFee).toBe(29.30);
      expect(response.body.data.totalAmount).toBe(1029.30);
    });

    it('should handle payment method validation', async () => {
      const mockBooking = {
        ...testBookings.pendingBooking,
        userId: 'user-1',
      };

      const error = new Error('Invalid payment method');
      (error as any).code = 'INVALID_PAYMENT_METHOD';

      mockBookingService.getBookingById.mockResolvedValue(mockBooking as any);
      mockPaymentService.createPaymentIntent.mockRejectedValue(error);

      const response = await request(app)
        .post(`/payments/${bookingId}/intent`)
        .set('Authorization', `Bearer ${token}`)
        .send({ paymentMethodId: 'pm_invalid' });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('Invalid payment method');
    });

    it('should support 3D Secure authentication', async () => {
      const mockBooking = {
        ...testBookings.pendingBooking,
        userId: 'user-1',
      };

      const mockPaymentIntent = {
        id: 'pi_test_123',
        clientSecret: 'pi_test_123_secret',
        status: 'requires_action',
        nextAction: {
          type: 'use_stripe_sdk',
          useStripeSdk: {
            type: 'three_d_secure_redirect',
            redirectUrl: 'https://hooks.stripe.com/3d_secure_2',
          },
        },
      };

      mockBookingService.getBookingById.mockResolvedValue(mockBooking as any);
      mockPaymentService.createPaymentIntent.mockResolvedValue(mockPaymentIntent as any);

      const response = await request(app)
        .post(`/payments/${bookingId}/intent`)
        .set('Authorization', `Bearer ${token}`)
        .send({ requiresAuthentication: true });

      expect(response.status).toBe(201);
      expect(response.body.data.requiresAction).toBe(true);
      expect(response.body.data.nextAction).toBeDefined();
    });
  });

  describe('POST /payments/:bookingId/confirm', () => {
    const bookingId = 'booking-1';
    const token = 'valid-token';

    beforeEach(() => {
      app.use((req: any, res, next) => {
        req.user = { id: 'user-1', email: 'test@example.com' };
        next();
      });
    });

    it('should confirm payment successfully', async () => {
      const confirmationData = {
        paymentIntentId: 'pi_test_123',
        paymentMethodId: 'pm_test_456',
      };

      const mockConfirmation = {
        paymentId: 'payment-1',
        status: 'succeeded',
        amount: 299.99,
        currency: 'USD',
        receiptUrl: 'https://stripe.com/receipt',
        booking: {
          ...testBookings.confirmedBooking,
          status: 'CONFIRMED',
          paymentStatus: 'COMPLETED',
        },
      };

      mockPaymentService.confirmPayment.mockResolvedValue(mockConfirmation as any);

      const response = await request(app)
        .post(`/payments/${bookingId}/confirm`)
        .set('Authorization', `Bearer ${token}`)
        .send(confirmationData);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data.status).toBe('succeeded');
      expect(response.body.data.booking.status).toBe('CONFIRMED');
      expect(response.body.message).toContain('Payment confirmed');

      expect(mockPaymentService.confirmPayment).toHaveBeenCalledWith(
        bookingId,
        'user-1',
        confirmationData
      );
    });

    it('should handle payment failure', async () => {
      const confirmationData = {
        paymentIntentId: 'pi_test_123',
        paymentMethodId: 'pm_test_456',
      };

      const error = new Error('Your card was declined');
      (error as any).code = 'CARD_DECLINED';
      (error as any).declineCode = 'generic_decline';

      mockPaymentService.confirmPayment.mockRejectedValue(error);

      const response = await request(app)
        .post(`/payments/${bookingId}/confirm`)
        .set('Authorization', `Bearer ${token}`)
        .send(confirmationData);

      expect(response.status).toBe(402);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('card was declined');
      expect(response.body.data.declineCode).toBe('generic_decline');
    });

    it('should handle insufficient funds', async () => {
      const error = new Error('Insufficient funds');
      (error as any).code = 'INSUFFICIENT_FUNDS';

      mockPaymentService.confirmPayment.mockRejectedValue(error);

      const response = await request(app)
        .post(`/payments/${bookingId}/confirm`)
        .set('Authorization', `Bearer ${token}`)
        .send({ paymentIntentId: 'pi_test_123' });

      expect(response.status).toBe(402);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('Insufficient funds');
    });

    it('should handle authentication required', async () => {
      const mockConfirmation = {
        status: 'requires_action',
        nextAction: {
          type: 'use_stripe_sdk',
          useStripeSdk: {
            type: 'three_d_secure_redirect',
          },
        },
      };

      mockPaymentService.confirmPayment.mockResolvedValue(mockConfirmation as any);

      const response = await request(app)
        .post(`/payments/${bookingId}/confirm`)
        .set('Authorization', `Bearer ${token}`)
        .send({ paymentIntentId: 'pi_test_123' });

      expect(response.status).toBe(200);
      expect(response.body.data.status).toBe('requires_action');
      expect(response.body.data.nextAction).toBeDefined();
    });
  });

  describe('GET /payments/:paymentId', () => {
    const paymentId = 'payment-1';
    const token = 'valid-token';

    beforeEach(() => {
      app.use((req: any, res, next) => {
        req.user = { id: 'user-1', email: 'test@example.com' };
        next();
      });
    });

    it('should get payment details successfully', async () => {
      const mockPayment = {
        id: paymentId,
        bookingId: 'booking-1',
        userId: 'user-1',
        amount: 299.99,
        currency: 'USD',
        status: 'COMPLETED',
        paymentIntentId: 'pi_test_123',
        paymentMethodId: 'pm_test_456',
        receiptUrl: 'https://stripe.com/receipt',
        fees: {
          stripeFee: 8.97,
          applicationFee: 0,
          totalFees: 8.97,
        },
        timeline: [
          { status: 'PENDING', timestamp: new Date('2024-03-15T10:00:00Z') },
          { status: 'PROCESSING', timestamp: new Date('2024-03-15T10:01:00Z') },
          { status: 'COMPLETED', timestamp: new Date('2024-03-15T10:02:00Z') },
        ],
        createdAt: new Date(),
        updatedAt: new Date(),
      };

      mockPaymentService.getPaymentById.mockResolvedValue(mockPayment as any);

      const response = await request(app)
        .get(`/payments/${paymentId}`)
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toEqual(mockPayment);

      expect(mockPaymentService.getPaymentById).toHaveBeenCalledWith(paymentId, 'user-1');
    });

    it('should return 404 for non-existent payment', async () => {
      const error = new Error('Payment not found');
      (error as any).code = 'PAYMENT_NOT_FOUND';
      mockPaymentService.getPaymentById.mockRejectedValue(error);

      const response = await request(app)
        .get('/payments/non-existent')
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(404);
      expect(response.body.success).toBe(false);
    });

    it('should require payment ownership', async () => {
      const mockPayment = {
        id: paymentId,
        userId: 'different-user',
      };

      mockPaymentService.getPaymentById.mockResolvedValue(mockPayment as any);

      const response = await request(app)
        .get(`/payments/${paymentId}`)
        .set('Authorization', `Bearer ${token}`);

      expect(response.status).toBe(403);
      expect(response.body.success).toBe(false);
    });
  });

  describe('POST /payments/:paymentId/refund', () => {
    const paymentId = 'payment-1';
    const token = 'valid-token';

    beforeEach(() => {
      app.use((req: any, res, next) => {
        req.user = { id: 'user-1', email: 'test@example.com' };
        next();
      });
    });

    it('should create refund successfully', async () => {
      const refundData = {
        amount: 299.99,
        reason: 'requested_by_customer',
        description: 'Flight cancelled by passenger',
      };

      const mockRefund = {
        id: 'refund-1',
        paymentId,
        amount: 299.99,
        currency: 'USD',
        status: 'succeeded',
        reason: 'requested_by_customer',
        receiptNumber: 'REF123456',
        timeline: [
          { status: 'PENDING', timestamp: new Date() },
          { status: 'COMPLETED', timestamp: new Date() },
        ],
        estimatedArrival: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000), // 5 days
      };

      mockPaymentService.createRefund.mockResolvedValue(mockRefund as any);

      const response = await request(app)
        .post(`/payments/${paymentId}/refund`)
        .set('Authorization', `Bearer ${token}`)
        .send(refundData);

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data.status).toBe('succeeded');
      expect(response.body.data.receiptNumber).toBe('REF123456');
      expect(response.body.message).toContain('Refund initiated');

      expect(mockPaymentService.createRefund).toHaveBeenCalledWith(
        paymentId,
        'user-1',
        refundData
      );
    });

    it('should handle partial refunds', async () => {
      const partialRefundData = {
        amount: 150.00, // Partial refund
        reason: 'requested_by_customer',
      };

      const mockRefund = {
        id: 'refund-partial',
        amount: 150.00,
        status: 'succeeded',
        isPartial: true,
        remainingAmount: 149.99,
      };

      mockPaymentService.createRefund.mockResolvedValue(mockRefund as any);

      const response = await request(app)
        .post(`/payments/${paymentId}/refund`)
        .set('Authorization', `Bearer ${token}`)
        .send(partialRefundData);

      expect(response.status).toBe(201);
      expect(response.body.data.isPartial).toBe(true);
      expect(response.body.data.remainingAmount).toBe(149.99);
    });

    it('should handle refund failures', async () => {
      const error = new Error('Refund failed');
      (error as any).code = 'REFUND_FAILED';
      (error as any).failureReason = 'charge_already_refunded';

      mockPaymentService.createRefund.mockRejectedValue(error);

      const response = await request(app)
        .post(`/payments/${paymentId}/refund`)
        .set('Authorization', `Bearer ${token}`)
        .send({ amount: 299.99, reason: 'duplicate' });

      expect(response.status).toBe(400);
      expect(response.body.success).toBe(false);
      expect(response.body.message).toContain('already refunded');
    });

    it('should validate refund amount', async () => {
      const invalidRefundData = [
        { amount: 0, reason: 'duplicate' },
        { amount: -100, reason: 'duplicate' },
        { amount: 1000, reason: 'duplicate' }, // Exceeds original payment
      ];

      for (const data of invalidRefundData) {
        const response = await request(app)
          .post(`/payments/${paymentId}/refund`)
          .set('Authorization', `Bearer ${token}`)
          .send(data);

        expect(response.status).toBe(400);
        expect(response.body.errors).toBeDefined();
      }
    });
  });

  describe('POST /webhooks/stripe', () => {
    it('should handle payment intent succeeded webhook', async () => {
      const webhookEvent = {
        id: 'evt_test_123',
        type: 'payment_intent.succeeded',
        data: {
          object: {
            id: 'pi_test_123',
            status: 'succeeded',
            amount: 29999,
            currency: 'usd',
            metadata: {
              bookingId: 'booking-1',
              userId: 'user-1',
            },
          },
        },
        created: Math.floor(Date.now() / 1000),
      };

      const mockProcessedEvent = {
        processed: true,
        bookingId: 'booking-1',
        status: 'CONFIRMED',
        message: 'Payment successful',
      };

      mockPaymentService.processWebhookEvent.mockResolvedValue(mockProcessedEvent as any);

      // Mock Stripe webhook verification
      mockStripe.webhooks.constructEvent.mockReturnValue(webhookEvent as any);

      const response = await request(app)
        .post('/webhooks/stripe')
        .set('stripe-signature', 'test-signature')
        .send(JSON.stringify(webhookEvent));

      expect(response.status).toBe(200);
      expect(response.body.received).toBe(true);

      expect(mockPaymentService.processWebhookEvent).toHaveBeenCalledWith(webhookEvent);
    });

    it('should handle payment intent failed webhook', async () => {
      const webhookEvent = {
        id: 'evt_test_456',
        type: 'payment_intent.payment_failed',
        data: {
          object: {
            id: 'pi_test_456',
            status: 'failed',
            last_payment_error: {
              type: 'card_error',
              code: 'card_declined',
              decline_code: 'insufficient_funds',
              message: 'Your card has insufficient funds.',
            },
            metadata: {
              bookingId: 'booking-1',
            },
          },
        },
      };

      mockStripe.webhooks.constructEvent.mockReturnValue(webhookEvent as any);
      mockPaymentService.processWebhookEvent.mockResolvedValue({ processed: true } as any);

      const response = await request(app)
        .post('/webhooks/stripe')
        .set('stripe-signature', 'test-signature')
        .send(JSON.stringify(webhookEvent));

      expect(response.status).toBe(200);
    });

    it('should handle invalid webhook signatures', async () => {
      mockStripe.webhooks.constructEvent.mockImplementation(() => {
        throw new Error('Invalid signature');
      });

      const response = await request(app)
        .post('/webhooks/stripe')
        .set('stripe-signature', 'invalid-signature')
        .send('{}');

      expect(response.status).toBe(400);
      expect(response.body.message).toContain('Invalid signature');
    });

    it('should handle duplicate webhook events', async () => {
      const webhookEvent = {
        id: 'evt_duplicate_123',
        type: 'payment_intent.succeeded',
        data: { object: {} },
      };

      const duplicateError = new Error('Event already processed');
      (duplicateError as any).code = 'DUPLICATE_EVENT';

      mockStripe.webhooks.constructEvent.mockReturnValue(webhookEvent as any);
      mockPaymentService.processWebhookEvent.mockRejectedValue(duplicateError);

      const response = await request(app)
        .post('/webhooks/stripe')
        .set('stripe-signature', 'test-signature')
        .send(JSON.stringify(webhookEvent));

      expect(response.status).toBe(200); // Still return 200 for duplicates
      expect(response.body.message).toContain('already processed');
    });
  });

  describe('Payment method management', () => {
    const token = 'valid-token';

    beforeEach(() => {
      app.use((req: any, res, next) => {
        req.user = { id: 'user-1', email: 'test@example.com' };
        next();
      });
    });

    describe('POST /payments/save-card', () => {
      it('should save payment method successfully', async () => {
        const paymentMethodData = {
          paymentMethodId: 'pm_test_123',
          nickname: 'My Visa Card',
          setAsDefault: true,
        };

        const mockSavedMethod = {
          id: 'pm_saved_123',
          userId: 'user-1',
          last4: '4242',
          brand: 'visa',
          expiryMonth: 12,
          expiryYear: 2025,
          nickname: 'My Visa Card',
          isDefault: true,
          createdAt: new Date(),
        };

        mockPaymentService.savePaymentMethod.mockResolvedValue(mockSavedMethod as any);

        const response = await request(app)
          .post('/payments/save-card')
          .set('Authorization', `Bearer ${token}`)
          .send(paymentMethodData);

        expect(response.status).toBe(201);
        expect(response.body.success).toBe(true);
        expect(response.body.data.last4).toBe('4242');
        expect(response.body.data.isDefault).toBe(true);
      });

      it('should validate payment method before saving', async () => {
        const error = new Error('Invalid payment method');
        (error as any).code = 'INVALID_PAYMENT_METHOD';

        mockPaymentService.savePaymentMethod.mockRejectedValue(error);

        const response = await request(app)
          .post('/payments/save-card')
          .set('Authorization', `Bearer ${token}`)
          .send({ paymentMethodId: 'pm_invalid' });

        expect(response.status).toBe(400);
        expect(response.body.success).toBe(false);
      });
    });

    describe('GET /payments/user/methods', () => {
      it('should get saved payment methods', async () => {
        const mockPaymentMethods = [
          {
            id: 'pm_saved_1',
            last4: '4242',
            brand: 'visa',
            expiryMonth: 12,
            expiryYear: 2025,
            nickname: 'Primary Card',
            isDefault: true,
          },
          {
            id: 'pm_saved_2',
            last4: '0005',
            brand: 'mastercard',
            expiryMonth: 6,
            expiryYear: 2024,
            nickname: 'Backup Card',
            isDefault: false,
          },
        ];

        mockPaymentService.getSavedPaymentMethods.mockResolvedValue(mockPaymentMethods as any);

        const response = await request(app)
          .get('/payments/user/methods')
          .set('Authorization', `Bearer ${token}`);

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.data).toHaveLength(2);
        expect(response.body.data[0].isDefault).toBe(true);
      });
    });

    describe('DELETE /payments/methods/:methodId', () => {
      it('should delete payment method successfully', async () => {
        const methodId = 'pm_saved_123';

        mockPaymentService.deletePaymentMethod.mockResolvedValue({
          success: true,
          message: 'Payment method deleted',
        } as any);

        const response = await request(app)
          .delete(`/payments/methods/${methodId}`)
          .set('Authorization', `Bearer ${token}`);

        expect(response.status).toBe(200);
        expect(response.body.success).toBe(true);
        expect(response.body.message).toContain('deleted');

        expect(mockPaymentService.deletePaymentMethod).toHaveBeenCalledWith(
          methodId,
          'user-1'
        );
      });

      it('should handle deletion of default payment method', async () => {
        const error = new Error('Cannot delete default payment method');
        (error as any).code = 'DEFAULT_METHOD_DELETION';

        mockPaymentService.deletePaymentMethod.mockRejectedValue(error);

        const response = await request(app)
          .delete('/payments/methods/pm_default')
          .set('Authorization', `Bearer ${token}`);

        expect(response.status).toBe(400);
        expect(response.body.message).toContain('default payment method');
      });
    });
  });

  describe('Admin endpoints', () => {
    const adminToken = 'admin-token';

    beforeEach(() => {
      app.use((req: any, res, next) => {
        req.user = { id: 'admin-1', email: 'admin@example.com', role: 'ADMIN' };
        next();
      });
    });

    describe('GET /admin/payments', () => {
      it('should get payments for admin', async () => {
        const mockPayments = {
          payments: [
            {
              id: 'payment-1',
              bookingId: 'booking-1',
              amount: 299.99,
              status: 'COMPLETED',
              user: { email: 'user@example.com' },
              createdAt: new Date(),
            },
          ],
          pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
        };

        mockPaymentService.getPaymentsAdmin.mockResolvedValue(mockPayments as any);

        const response = await request(app)
          .get('/admin/payments')
          .set('Authorization', `Bearer ${adminToken}`)
          .query({ page: 1, limit: 20 });

        expect(response.status).toBe(200);
        expect(response.body.data.payments).toBeDefined();
        expect(response.body.data.pagination).toBeDefined();
      });

      it('should require admin role', async () => {
        app.use((req: any, res, next) => {
          req.user = { id: 'user-1', role: 'USER' };
          next();
        });

        const response = await request(app)
          .get('/admin/payments')
          .set('Authorization', `Bearer ${adminToken}`);

        expect(response.status).toBe(403);
      });
    });

    describe('GET /admin/payments/analytics', () => {
      it('should get payment analytics', async () => {
        const mockAnalytics = {
          totalRevenue: 50000.00,
          totalTransactions: 167,
          averageTransactionAmount: 299.40,
          successRate: 0.945,
          refundRate: 0.032,
          topPaymentMethods: [
            { method: 'card', count: 145, percentage: 86.8 },
            { method: 'paypal', count: 22, percentage: 13.2 },
          ],
          dailyRevenue: [
            { date: '2024-03-15', revenue: 2997.50, transactions: 10 },
            { date: '2024-03-16', revenue: 3598.20, transactions: 12 },
          ],
          failureReasons: [
            { reason: 'card_declined', count: 8 },
            { reason: 'insufficient_funds', count: 3 },
          ],
        };

        mockPaymentService.getPaymentAnalytics.mockResolvedValue(mockAnalytics as any);

        const response = await request(app)
          .get('/admin/payments/analytics')
          .set('Authorization', `Bearer ${adminToken}`)
          .query({ period: '30d' });

        expect(response.status).toBe(200);
        expect(response.body.data.totalRevenue).toBe(50000.00);
        expect(response.body.data.successRate).toBe(0.945);
      });
    });
  });

  describe('Error handling and edge cases', () => {
    it('should handle Stripe service outages', async () => {
      const error = new Error('Stripe service unavailable');
      (error as any).code = 'SERVICE_UNAVAILABLE';

      mockPaymentService.createPaymentIntent.mockRejectedValue(error);

      const response = await request(app)
        .post('/payments/booking-1/intent')
        .set('Authorization', 'Bearer token')
        .send({});

      expect(response.status).toBe(503);
      expect(response.body.message).toContain('service unavailable');
    });

    it('should handle network timeouts', async () => {
      mockPaymentService.confirmPayment.mockImplementation(() => {
        return new Promise((_, reject) => {
          setTimeout(() => reject(new Error('Request timeout')), 30000);
        });
      });

      // Note: In a real test, you'd mock timers to avoid waiting
      const response = await request(app)
        .post('/payments/booking-1/confirm')
        .set('Authorization', 'Bearer token')
        .send({ paymentIntentId: 'pi_test' })
        .timeout(1000);

      expect(response.status).toBe(504);
    });

    it('should handle malformed webhook payloads', async () => {
      const response = await request(app)
        .post('/webhooks/stripe')
        .set('stripe-signature', 'test-signature')
        .send('invalid json');

      expect(response.status).toBe(400);
      expect(response.body.message).toContain('Invalid payload');
    });

    it('should handle concurrent payment attempts', async () => {
      const bookingId = 'booking-concurrent';
      
      const error = new Error('Payment already in progress');
      (error as any).code = 'PAYMENT_IN_PROGRESS';

      mockPaymentService.createPaymentIntent.mockRejectedValue(error);

      const response = await request(app)
        .post(`/payments/${bookingId}/intent`)
        .set('Authorization', 'Bearer token')
        .send({});

      expect(response.status).toBe(409);
      expect(response.body.message).toContain('already in progress');
    });

    it('should handle currency conversion edge cases', async () => {
      const mockBooking = {
        ...testBookings.pendingBooking,
        currency: 'EUR',
        totalAmount: 249.99,
        userId: 'user-1',
      };

      const mockPaymentIntent = {
        amount: 24999, // EUR cents
        currency: 'eur',
        exchangeRate: 1.08, // EUR to USD
        amountUsd: 269.99,
      };

      mockBookingService.getBookingById.mockResolvedValue(mockBooking as any);
      mockPaymentService.createPaymentIntent.mockResolvedValue(mockPaymentIntent as any);

      const response = await request(app)
        .post('/payments/booking-1/intent')
        .set('Authorization', 'Bearer token')
        .send({});

      expect(response.status).toBe(201);
      expect(response.body.data.currency).toBe('eur');
      expect(response.body.data.exchangeRate).toBe(1.08);
    });
  });

  describe('Security tests', () => {
    it('should sanitize payment data in responses', async () => {
      const mockPayment = {
        id: 'payment-1',
        cardNumber: '4242424242424242', // Should not be returned
        cvv: '123', // Should not be returned
        last4: '4242',
        amount: 299.99,
      };

      mockPaymentService.getPaymentById.mockResolvedValue(mockPayment as any);

      const response = await request(app)
        .get('/payments/payment-1')
        .set('Authorization', 'Bearer token');

      expect(response.body.data.cardNumber).toBeUndefined();
      expect(response.body.data.cvv).toBeUndefined();
      expect(response.body.data.last4).toBe('4242');
    });

    it('should validate CSRF tokens for state-changing operations', async () => {
      const response = await request(app)
        .post('/payments/booking-1/intent')
        .set('Authorization', 'Bearer token')
        .set('Origin', 'https://malicious-site.com')
        .send({});

      expect(response.status).toBeGreaterThanOrEqual(400);
    });

    it('should log suspicious payment activities', async () => {
      const consoleSpy = jest.spyOn(console, 'warn').mockImplementation();

      // Attempt multiple failed payments
      for (let i = 0; i < 5; i++) {
        await request(app)
          .post('/payments/booking-1/confirm')
          .set('Authorization', 'Bearer token')
          .send({ paymentIntentId: 'pi_invalid' });
      }

      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining('Multiple failed payment attempts detected')
      );

      consoleSpy.mockRestore();
    });
  });
});