import { PaymentService } from '@/services/payment';
import { BookingService } from '@/services/booking';
import { createMockPrisma } from '../utils/test-helpers';
import { testBookings, testUsers } from '../utils/test-fixtures';
import { PaymentStatus } from '@prisma/client';
import Stripe from 'stripe';

// Mock Stripe
jest.mock('stripe');
const MockedStripe = Stripe as jest.MockedClass<typeof Stripe>;

// Mock config
jest.mock('@/config', () => ({
  STRIPE_SECRET_KEY: 'sk_test_123',
  STRIPE_WEBHOOK_SECRET: 'whsec_123',
}));

describe('PaymentService', () => {
  let paymentService: PaymentService;
  let mockPrisma: ReturnType<typeof createMockPrisma>;
  let mockBookingService: jest.Mocked<BookingService>;
  let mockStripe: jest.Mocked<Stripe>;

  beforeEach(() => {
    mockPrisma = createMockPrisma();
    mockBookingService = {
      updateBookingStatus: jest.fn(),
    } as any;

    // Mock Stripe instance
    mockStripe = {
      customers: {
        create: jest.fn(),
      },
      paymentIntents: {
        create: jest.fn(),
        retrieve: jest.fn(),
      },
      paymentMethods: {
        retrieve: jest.fn(),
        attach: jest.fn(),
        detach: jest.fn(),
      },
      refunds: {
        create: jest.fn(),
      },
      webhooks: {
        constructEvent: jest.fn(),
      },
    } as any;

    MockedStripe.mockImplementation(() => mockStripe);

    paymentService = new PaymentService({
      prisma: mockPrisma as any,
      bookingService: mockBookingService,
    });

    jest.clearAllMocks();
  });

  describe('createPaymentIntent', () => {
    const bookingId = 'booking-1';
    const userId = 'user-1';

    beforeEach(() => {
      const mockBooking = {
        id: bookingId,
        userId,
        totalAmount: 299.99,
        currency: 'USD',
        bookingReference: 'ABC123',
        paymentStatus: PaymentStatus.PENDING,
        user: {
          id: userId,
          email: 'test@example.com',
          firstName: 'John',
          lastName: 'Doe',
          stripeCustomerId: null,
        },
        flight: {
          flightNumber: 'AA123',
          airline: { name: 'American Airlines' },
          departureAirport: { code: 'JFK' },
          arrivalAirport: { code: 'LAX' },
        },
      };

      mockPrisma.booking.findFirst.mockResolvedValue(mockBooking as any);
    });

    it('should create payment intent successfully', async () => {
      const mockCustomer = { id: 'cus_123' };
      const mockPaymentIntent = {
        id: 'pi_123',
        client_secret: 'pi_123_secret',
        status: 'requires_payment_method',
      };

      mockStripe.customers.create.mockResolvedValue(mockCustomer as any);
      mockStripe.paymentIntents.create.mockResolvedValue(mockPaymentIntent as any);
      mockPrisma.user.update.mockResolvedValue({} as any);
      mockPrisma.payment.create.mockResolvedValue({} as any);
      mockPrisma.booking.update.mockResolvedValue({} as any);

      const result = await paymentService.createPaymentIntent(bookingId, userId);

      expect(result.id).toBe('pi_123');
      expect(result.clientSecret).toBe('pi_123_secret');
      expect(result.amount).toBe(299.99);
      expect(result.currency).toBe('USD');

      expect(mockStripe.customers.create).toHaveBeenCalledWith({
        email: 'test@example.com',
        name: 'John Doe',
        metadata: { userId },
      });

      expect(mockStripe.paymentIntents.create).toHaveBeenCalledWith({
        amount: 29999, // Amount in cents
        currency: 'usd',
        customer: 'cus_123',
        metadata: expect.objectContaining({
          bookingId,
          bookingReference: 'ABC123',
          userId,
          flightNumber: 'AA123',
          route: 'JFK-LAX',
        }),
        description: 'Flight booking: American Airlines AA123 - ABC123',
        automatic_payment_methods: { enabled: true },
      });

      expect(mockPrisma.payment.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          bookingId,
          amount: 299.99,
          currency: 'USD',
          status: PaymentStatus.PENDING,
          paymentIntentId: 'pi_123',
          provider: 'stripe',
        }),
      });
    });

    it('should reuse existing Stripe customer', async () => {
      const mockBookingWithCustomer = {
        id: bookingId,
        userId,
        totalAmount: 299.99,
        currency: 'USD',
        paymentStatus: PaymentStatus.PENDING,
        user: {
          ...testUsers.regularUser,
          stripeCustomerId: 'cus_existing',
        },
        flight: {
          flightNumber: 'AA123',
          airline: { name: 'American Airlines' },
          departureAirport: { code: 'JFK' },
          arrivalAirport: { code: 'LAX' },
        },
      };

      mockPrisma.booking.findFirst.mockResolvedValue(mockBookingWithCustomer as any);
      mockStripe.paymentIntents.create.mockResolvedValue({ id: 'pi_123', client_secret: 'secret' } as any);
      mockPrisma.payment.create.mockResolvedValue({} as any);
      mockPrisma.booking.update.mockResolvedValue({} as any);

      await paymentService.createPaymentIntent(bookingId, userId);

      expect(mockStripe.customers.create).not.toHaveBeenCalled();
      expect(mockStripe.paymentIntents.create).toHaveBeenCalledWith(
        expect.objectContaining({
          customer: 'cus_existing',
        })
      );
    });

    it('should fail if booking not found', async () => {
      mockPrisma.booking.findFirst.mockResolvedValue(null);

      await expect(
        paymentService.createPaymentIntent(bookingId, userId)
      ).rejects.toThrow('Booking not found');
    });

    it('should fail if payment already completed', async () => {
      const mockBooking = {
        paymentStatus: PaymentStatus.COMPLETED,
      };

      mockPrisma.booking.findFirst.mockResolvedValue(mockBooking as any);

      await expect(
        paymentService.createPaymentIntent(bookingId, userId)
      ).rejects.toThrow('Payment already completed for this booking');
    });

    it('should handle Stripe errors gracefully', async () => {
      mockStripe.customers.create.mockResolvedValue({ id: 'cus_123' } as any);
      mockStripe.paymentIntents.create.mockRejectedValue(new Error('Stripe API error'));

      await expect(
        paymentService.createPaymentIntent(bookingId, userId)
      ).rejects.toThrow('Failed to create payment intent');
    });
  });

  describe('confirmPayment', () => {
    const paymentIntentId = 'pi_123';

    it('should confirm successful payment', async () => {
      const mockPaymentIntent = {
        id: paymentIntentId,
        status: 'succeeded',
        latest_charge: 'ch_123',
      };

      const mockPayment = {
        id: 'payment-1',
        bookingId: 'booking-1',
        metadata: {},
        booking: { bookingReference: 'ABC123' },
      };

      mockStripe.paymentIntents.retrieve.mockResolvedValue(mockPaymentIntent as any);
      mockPrisma.payment.findFirst.mockResolvedValue(mockPayment as any);
      mockPrisma.payment.update.mockResolvedValue({} as any);
      mockBookingService.updateBookingStatus.mockResolvedValue({} as any);

      await paymentService.confirmPayment(paymentIntentId);

      expect(mockPrisma.payment.update).toHaveBeenCalledWith({
        where: { id: 'payment-1' },
        data: {
          status: PaymentStatus.COMPLETED,
          transactionId: 'ch_123',
          metadata: expect.objectContaining({
            stripeStatus: 'succeeded',
            confirmedAt: expect.any(String),
          }),
        },
      });

      expect(mockBookingService.updateBookingStatus).toHaveBeenCalledWith(
        'booking-1',
        'CONFIRMED',
        PaymentStatus.COMPLETED
      );
    });

    it('should handle failed payment', async () => {
      const mockPaymentIntent = {
        id: paymentIntentId,
        status: 'payment_failed',
      };

      const mockPayment = {
        id: 'payment-1',
        bookingId: 'booking-1',
        metadata: {},
        booking: { bookingReference: 'ABC123' },
      };

      mockStripe.paymentIntents.retrieve.mockResolvedValue(mockPaymentIntent as any);
      mockPrisma.payment.findFirst.mockResolvedValue(mockPayment as any);
      mockPrisma.payment.update.mockResolvedValue({} as any);

      await paymentService.confirmPayment(paymentIntentId);

      expect(mockPrisma.payment.update).toHaveBeenCalledWith({
        where: { id: 'payment-1' },
        data: {
          status: PaymentStatus.FAILED,
          transactionId: undefined,
          metadata: expect.objectContaining({
            stripeStatus: 'payment_failed',
          }),
        },
      });

      expect(mockBookingService.updateBookingStatus).not.toHaveBeenCalled();
    });

    it('should fail if payment intent not found', async () => {
      mockStripe.paymentIntents.retrieve.mockResolvedValue(null as any);

      await expect(
        paymentService.confirmPayment(paymentIntentId)
      ).rejects.toThrow('Payment intent not found');
    });

    it('should fail if payment record not found', async () => {
      mockStripe.paymentIntents.retrieve.mockResolvedValue({ id: paymentIntentId } as any);
      mockPrisma.payment.findFirst.mockResolvedValue(null);

      await expect(
        paymentService.confirmPayment(paymentIntentId)
      ).rejects.toThrow('Payment record not found');
    });
  });

  describe('processRefund', () => {
    const bookingId = 'booking-1';

    it('should process full refund successfully', async () => {
      const mockBooking = {
        id: bookingId,
        bookingReference: 'ABC123',
        payments: [
          {
            id: 'payment-1',
            amount: 299.99,
            currency: 'USD',
            paymentIntentId: 'pi_123',
            status: PaymentStatus.COMPLETED,
          },
        ],
      };

      const mockRefund = {
        id: 'ref_123',
        amount: 29999,
      };

      mockPrisma.booking.findUnique.mockResolvedValue(mockBooking as any);
      mockStripe.refunds.create.mockResolvedValue(mockRefund as any);
      mockPrisma.payment.create.mockResolvedValue({} as any);
      mockPrisma.booking.update.mockResolvedValue({} as any);

      await paymentService.processRefund(bookingId, undefined, 'Customer request');

      expect(mockStripe.refunds.create).toHaveBeenCalledWith({
        payment_intent: 'pi_123',
        amount: 29999,
        reason: 'requested_by_customer',
        metadata: {
          bookingId,
          bookingReference: 'ABC123',
          refundReason: 'Customer request',
        },
      });

      expect(mockPrisma.payment.create).toHaveBeenCalledWith({
        data: {
          bookingId,
          amount: -299.99, // Negative for refund
          currency: 'USD',
          status: PaymentStatus.COMPLETED,
          transactionId: 'ref_123',
          provider: 'stripe',
          metadata: {
            type: 'refund',
            originalPaymentId: 'payment-1',
            refundReason: 'Customer request',
          },
        },
      });

      expect(mockPrisma.booking.update).toHaveBeenCalledWith({
        where: { id: bookingId },
        data: { paymentStatus: PaymentStatus.REFUNDED },
      });
    });

    it('should process partial refund', async () => {
      const mockBooking = {
        id: bookingId,
        payments: [
          {
            id: 'payment-1',
            amount: 299.99,
            paymentIntentId: 'pi_123',
            status: PaymentStatus.COMPLETED,
          },
        ],
      };

      mockPrisma.booking.findUnique.mockResolvedValue(mockBooking as any);
      mockStripe.refunds.create.mockResolvedValue({ id: 'ref_123' } as any);
      mockPrisma.payment.create.mockResolvedValue({} as any);
      mockPrisma.booking.update.mockResolvedValue({} as any);

      await paymentService.processRefund(bookingId, 150.00, 'Partial refund');

      expect(mockStripe.refunds.create).toHaveBeenCalledWith(
        expect.objectContaining({
          amount: 15000, // $150 in cents
        })
      );
    });

    it('should fail if booking not found', async () => {
      mockPrisma.booking.findUnique.mockResolvedValue(null);

      await expect(
        paymentService.processRefund(bookingId)
      ).rejects.toThrow('Booking not found');
    });

    it('should fail if no completed payment found', async () => {
      const mockBooking = {
        id: bookingId,
        payments: [],
      };

      mockPrisma.booking.findUnique.mockResolvedValue(mockBooking as any);

      await expect(
        paymentService.processRefund(bookingId)
      ).rejects.toThrow('No completed payment found for this booking');
    });
  });

  describe('savePaymentMethod', () => {
    const userId = 'user-1';
    const paymentMethodId = 'pm_123';

    it('should save payment method successfully', async () => {
      const mockPaymentMethod = {
        id: paymentMethodId,
        type: 'card',
        card: {
          last4: '4242',
          brand: 'visa',
          exp_month: 12,
          exp_year: 2025,
        },
      };

      const mockUser = {
        id: userId,
        email: 'test@example.com',
        firstName: 'John',
        lastName: 'Doe',
        stripeCustomerId: null,
      };

      const mockCustomer = { id: 'cus_123' };

      mockStripe.paymentMethods.retrieve.mockResolvedValue(mockPaymentMethod as any);
      mockPrisma.user.findUnique.mockResolvedValue(mockUser as any);
      mockStripe.customers.create.mockResolvedValue(mockCustomer as any);
      mockPrisma.user.update.mockResolvedValue({} as any);
      mockStripe.paymentMethods.attach.mockResolvedValue({} as any);
      mockPrisma.paymentMethod.create.mockResolvedValue({
        id: 'saved-pm-1',
        type: 'card',
        last4: '4242',
        brand: 'visa',
        expiryMonth: 12,
        expiryYear: 2025,
        isDefault: false,
      } as any);

      const result = await paymentService.savePaymentMethod(userId, paymentMethodId);

      expect(result.id).toBe('saved-pm-1');
      expect(result.type).toBe('card');
      expect(result.card).toEqual({
        brand: 'visa',
        last4: '4242',
        expiryMonth: 12,
        expiryYear: 2025,
      });

      expect(mockStripe.paymentMethods.attach).toHaveBeenCalledWith(paymentMethodId, {
        customer: 'cus_123',
      });
    });

    it('should fail if payment method not found', async () => {
      mockStripe.paymentMethods.retrieve.mockResolvedValue(null as any);

      await expect(
        paymentService.savePaymentMethod(userId, paymentMethodId)
      ).rejects.toThrow('Payment method not found');
    });

    it('should fail if user not found', async () => {
      mockStripe.paymentMethods.retrieve.mockResolvedValue({ id: paymentMethodId } as any);
      mockPrisma.user.findUnique.mockResolvedValue(null);

      await expect(
        paymentService.savePaymentMethod(userId, paymentMethodId)
      ).rejects.toThrow('User not found');
    });
  });

  describe('getUserPaymentMethods', () => {
    const userId = 'user-1';

    it('should get user payment methods', async () => {
      const mockPaymentMethods = [
        {
          id: 'pm-1',
          type: 'card',
          last4: '4242',
          brand: 'visa',
          expiryMonth: 12,
          expiryYear: 2025,
          isDefault: true,
        },
        {
          id: 'pm-2',
          type: 'card',
          last4: '1234',
          brand: 'mastercard',
          expiryMonth: 6,
          expiryYear: 2024,
          isDefault: false,
        },
      ];

      mockPrisma.paymentMethod.findMany.mockResolvedValue(mockPaymentMethods as any);

      const result = await paymentService.getUserPaymentMethods(userId);

      expect(result).toHaveLength(2);
      expect(result[0].isDefault).toBe(true);
      expect(result[0].card).toEqual({
        brand: 'visa',
        last4: '4242',
        expiryMonth: 12,
        expiryYear: 2025,
      });

      expect(mockPrisma.paymentMethod.findMany).toHaveBeenCalledWith({
        where: { userId },
        orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }],
      });
    });
  });

  describe('deletePaymentMethod', () => {
    const userId = 'user-1';
    const paymentMethodId = 'pm-1';

    it('should delete payment method successfully', async () => {
      const mockPaymentMethod = {
        id: paymentMethodId,
        userId,
        stripePaymentMethodId: 'pm_stripe_123',
      };

      mockPrisma.paymentMethod.findFirst.mockResolvedValue(mockPaymentMethod as any);
      mockStripe.paymentMethods.detach.mockResolvedValue({} as any);
      mockPrisma.paymentMethod.delete.mockResolvedValue({} as any);

      await paymentService.deletePaymentMethod(userId, paymentMethodId);

      expect(mockStripe.paymentMethods.detach).toHaveBeenCalledWith('pm_stripe_123');
      expect(mockPrisma.paymentMethod.delete).toHaveBeenCalledWith({
        where: { id: paymentMethodId },
      });
    });

    it('should fail if payment method not found', async () => {
      mockPrisma.paymentMethod.findFirst.mockResolvedValue(null);

      await expect(
        paymentService.deletePaymentMethod(userId, paymentMethodId)
      ).rejects.toThrow('Payment method not found');
    });
  });

  describe('handleWebhook', () => {
    const body = 'webhook-body';
    const signature = 'webhook-signature';

    it('should handle payment_intent.succeeded webhook', async () => {
      const mockEvent = {
        type: 'payment_intent.succeeded',
        data: {
          object: { id: 'pi_123' },
        },
      };

      mockStripe.webhooks.constructEvent.mockReturnValue(mockEvent as any);
      jest.spyOn(paymentService, 'confirmPayment').mockResolvedValue();

      await paymentService.handleWebhook(body, signature);

      expect(paymentService.confirmPayment).toHaveBeenCalledWith('pi_123');
    });

    it('should handle payment_intent.payment_failed webhook', async () => {
      const mockEvent = {
        type: 'payment_intent.payment_failed',
        data: {
          object: { id: 'pi_123' },
        },
      };

      mockStripe.webhooks.constructEvent.mockReturnValue(mockEvent as any);
      jest.spyOn(paymentService, 'confirmPayment').mockResolvedValue();

      await paymentService.handleWebhook(body, signature);

      expect(paymentService.confirmPayment).toHaveBeenCalledWith('pi_123');
    });

    it('should ignore unhandled webhook events', async () => {
      const mockEvent = {
        type: 'customer.created',
        data: { object: {} },
      };

      mockStripe.webhooks.constructEvent.mockReturnValue(mockEvent as any);

      await paymentService.handleWebhook(body, signature);

      // Should not throw error for unhandled events
    });

    it('should handle webhook signature verification failure', async () => {
      mockStripe.webhooks.constructEvent.mockImplementation(() => {
        throw new Error('Invalid signature');
      });

      await expect(
        paymentService.handleWebhook(body, signature)
      ).rejects.toThrow('Webhook processing failed');
    });
  });

  describe('error handling', () => {
    it('should handle database connection errors', async () => {
      mockPrisma.booking.findFirst.mockRejectedValue(new Error('Database error'));

      await expect(
        paymentService.createPaymentIntent('booking-1', 'user-1')
      ).rejects.toThrow('Failed to create payment intent');
    });

    it('should handle Stripe API errors', async () => {
      const mockBooking = {
        user: testUsers.regularUser,
        totalAmount: 299.99,
        currency: 'USD',
        paymentStatus: PaymentStatus.PENDING,
      };

      mockPrisma.booking.findFirst.mockResolvedValue(mockBooking as any);
      mockStripe.customers.create.mockRejectedValue(new Error('Stripe error'));

      await expect(
        paymentService.createPaymentIntent('booking-1', 'user-1')
      ).rejects.toThrow('Failed to create payment intent');
    });
  });
});