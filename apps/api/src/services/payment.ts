import { PrismaClient, PaymentStatus } from '@prisma/client';
import Stripe from 'stripe';
import { PaymentIntent, PaymentMethod } from '@flightbooker/shared';
import { logger } from '@/utils/logger';
import { createError } from '@/middleware/error';
import config from '@/config';
import { BookingService } from './booking';

interface PaymentServiceDeps {
  prisma: PrismaClient;
  bookingService: BookingService;
}

export class PaymentService {
  private prisma: PrismaClient;
  private stripe: Stripe;
  private bookingService: BookingService;

  constructor({ prisma, bookingService }: PaymentServiceDeps) {
    this.prisma = prisma;
    this.bookingService = bookingService;
    this.stripe = new Stripe(config.STRIPE_SECRET_KEY, {
      apiVersion: '2023-10-16',
    });
  }

  async createPaymentIntent(bookingId: string, userId: string): Promise<PaymentIntent> {
    try {
      // Get booking details
      const booking = await this.prisma.booking.findFirst({
        where: {
          id: bookingId,
          userId
        },
        include: {
          flight: {
            include: {
              airline: true,
              departureAirport: true,
              arrivalAirport: true
            }
          },
          user: true
        }
      });

      if (!booking) {
        throw createError('Booking not found', 404, 'BOOKING_NOT_FOUND');
      }

      if (booking.paymentStatus === PaymentStatus.COMPLETED) {
        throw createError('Payment already completed for this booking', 400, 'PAYMENT_ALREADY_COMPLETED');
      }

      // Create or update Stripe customer
      let stripeCustomerId = booking.user.stripeCustomerId;
      if (!stripeCustomerId) {
        const customer = await this.stripe.customers.create({
          email: booking.user.email,
          name: `${booking.user.firstName} ${booking.user.lastName}`,
          metadata: {
            userId: booking.user.id
          }
        });
        
        stripeCustomerId = customer.id;
        
        // Save customer ID to user record
        await this.prisma.user.update({
          where: { id: userId },
          data: { stripeCustomerId }
        });
      }

      // Create payment intent
      const paymentIntent = await this.stripe.paymentIntents.create({
        amount: Math.round(Number(booking.totalAmount) * 100), // Convert to cents
        currency: booking.currency.toLowerCase(),
        customer: stripeCustomerId,
        metadata: {
          bookingId: booking.id,
          bookingReference: booking.bookingReference,
          userId: booking.userId,
          flightNumber: booking.flight.flightNumber,
          route: `${booking.flight.departureAirport.code}-${booking.flight.arrivalAirport.code}`
        },
        description: `Flight booking: ${booking.flight.airline.name} ${booking.flight.flightNumber} - ${booking.bookingReference}`,
        automatic_payment_methods: {
          enabled: true,
        },
      });

      // Save payment intent to database
      await this.prisma.payment.create({
        data: {
          bookingId: booking.id,
          amount: booking.totalAmount,
          currency: booking.currency,
          status: PaymentStatus.PENDING,
          paymentIntentId: paymentIntent.id,
          provider: 'stripe',
          metadata: {
            stripeCustomerId,
            paymentIntentClientSecret: paymentIntent.client_secret
          }
        }
      });

      // Update booking with payment intent
      await this.prisma.booking.update({
        where: { id: bookingId },
        data: {
          paymentIntentId: paymentIntent.id
        }
      });

      logger.info(`Payment intent created: ${paymentIntent.id} for booking ${booking.bookingReference}`);

      return {
        id: paymentIntent.id,
        clientSecret: paymentIntent.client_secret!,
        amount: Number(booking.totalAmount),
        currency: booking.currency,
        status: paymentIntent.status
      };
    } catch (error) {
      if (error.code) throw error;
      logger.error('Create payment intent error:', error);
      throw createError('Failed to create payment intent', 500, 'PAYMENT_INTENT_ERROR');
    }
  }

  async confirmPayment(paymentIntentId: string): Promise<void> {
    try {
      // Get payment intent from Stripe
      const paymentIntent = await this.stripe.paymentIntents.retrieve(paymentIntentId);
      
      if (!paymentIntent) {
        throw createError('Payment intent not found', 404, 'PAYMENT_INTENT_NOT_FOUND');
      }

      // Update payment record
      const payment = await this.prisma.payment.findFirst({
        where: { paymentIntentId },
        include: { booking: true }
      });

      if (!payment) {
        throw createError('Payment record not found', 404, 'PAYMENT_NOT_FOUND');
      }

      const isSuccessful = paymentIntent.status === 'succeeded';
      const newStatus = isSuccessful ? PaymentStatus.COMPLETED : PaymentStatus.FAILED;

      // Update payment status
      await this.prisma.payment.update({
        where: { id: payment.id },
        data: {
          status: newStatus,
          transactionId: paymentIntent.latest_charge?.toString(),
          metadata: {
            ...payment.metadata as any,
            stripeStatus: paymentIntent.status,
            confirmedAt: new Date().toISOString()
          }
        }
      });

      // Update booking status
      if (isSuccessful) {
        await this.bookingService.updateBookingStatus(
          payment.bookingId,
          'CONFIRMED' as any,
          PaymentStatus.COMPLETED
        );
        
        logger.info(`Payment confirmed: ${paymentIntentId} for booking ${payment.booking.bookingReference}`);
        
        // TODO: Send confirmation email
        // TODO: Generate tickets/boarding passes
      } else {
        logger.warn(`Payment failed: ${paymentIntentId} for booking ${payment.booking.bookingReference}`);
      }
    } catch (error) {
      if (error.code) throw error;
      logger.error('Confirm payment error:', error);
      throw createError('Failed to confirm payment', 500, 'PAYMENT_CONFIRMATION_ERROR');
    }
  }

  async processRefund(bookingId: string, amount?: number, reason?: string): Promise<void> {
    try {
      const booking = await this.prisma.booking.findUnique({
        where: { id: bookingId },
        include: {
          payments: {
            where: {
              status: PaymentStatus.COMPLETED
            },
            orderBy: { createdAt: 'desc' }
          }
        }
      });

      if (!booking) {
        throw createError('Booking not found', 404, 'BOOKING_NOT_FOUND');
      }

      const payment = booking.payments[0];
      if (!payment || !payment.paymentIntentId) {
        throw createError('No completed payment found for this booking', 400, 'NO_PAYMENT_FOUND');
      }

      // Calculate refund amount
      const refundAmount = amount || Number(payment.amount);
      const refundAmountCents = Math.round(refundAmount * 100);

      // Create refund with Stripe
      const refund = await this.stripe.refunds.create({
        payment_intent: payment.paymentIntentId,
        amount: refundAmountCents,
        reason: 'requested_by_customer',
        metadata: {
          bookingId: booking.id,
          bookingReference: booking.bookingReference,
          refundReason: reason || 'Booking cancellation'
        }
      });

      // Create refund payment record
      await this.prisma.payment.create({
        data: {
          bookingId: booking.id,
          amount: -refundAmount, // Negative amount for refund
          currency: payment.currency,
          status: PaymentStatus.COMPLETED,
          transactionId: refund.id,
          provider: 'stripe',
          metadata: {
            type: 'refund',
            originalPaymentId: payment.id,
            refundReason: reason
          }
        }
      });

      // Update booking payment status
      await this.prisma.booking.update({
        where: { id: bookingId },
        data: {
          paymentStatus: PaymentStatus.REFUNDED
        }
      });

      logger.info(`Refund processed: ${refund.id} for booking ${booking.bookingReference}, amount: $${refundAmount}`);
    } catch (error) {
      if (error.code) throw error;
      logger.error('Process refund error:', error);
      throw createError('Failed to process refund', 500, 'REFUND_ERROR');
    }
  }

  async savePaymentMethod(userId: string, paymentMethodId: string): Promise<PaymentMethod> {
    try {
      // Get payment method from Stripe
      const stripePaymentMethod = await this.stripe.paymentMethods.retrieve(paymentMethodId);
      
      if (!stripePaymentMethod) {
        throw createError('Payment method not found', 404, 'PAYMENT_METHOD_NOT_FOUND');
      }

      // Get or create Stripe customer
      const user = await this.prisma.user.findUnique({ where: { id: userId } });
      if (!user) {
        throw createError('User not found', 404, 'USER_NOT_FOUND');
      }

      let stripeCustomerId = user.stripeCustomerId;
      if (!stripeCustomerId) {
        const customer = await this.stripe.customers.create({
          email: user.email,
          name: `${user.firstName} ${user.lastName}`,
          metadata: { userId }
        });
        
        stripeCustomerId = customer.id;
        
        await this.prisma.user.update({
          where: { id: userId },
          data: { stripeCustomerId }
        });
      }

      // Attach payment method to customer
      await this.stripe.paymentMethods.attach(paymentMethodId, {
        customer: stripeCustomerId,
      });

      // Save to database
      const paymentMethod = await this.prisma.paymentMethod.create({
        data: {
          userId,
          stripePaymentMethodId: paymentMethodId,
          type: stripePaymentMethod.type,
          last4: stripePaymentMethod.card?.last4,
          brand: stripePaymentMethod.card?.brand,
          expiryMonth: stripePaymentMethod.card?.exp_month,
          expiryYear: stripePaymentMethod.card?.exp_year,
          isDefault: false
        }
      });

      logger.info(`Payment method saved: ${paymentMethodId} for user ${userId}`);

      return {
        id: paymentMethod.id,
        type: paymentMethod.type,
        card: paymentMethod.last4 ? {
          brand: paymentMethod.brand!,
          last4: paymentMethod.last4,
          expiryMonth: paymentMethod.expiryMonth!,
          expiryYear: paymentMethod.expiryYear!
        } : undefined,
        isDefault: paymentMethod.isDefault
      };
    } catch (error) {
      if (error.code) throw error;
      logger.error('Save payment method error:', error);
      throw createError('Failed to save payment method', 500, 'PAYMENT_METHOD_SAVE_ERROR');
    }
  }

  async getUserPaymentMethods(userId: string): Promise<PaymentMethod[]> {
    try {
      const paymentMethods = await this.prisma.paymentMethod.findMany({
        where: { userId },
        orderBy: [{ isDefault: 'desc' }, { createdAt: 'desc' }]
      });

      return paymentMethods.map(pm => ({
        id: pm.id,
        type: pm.type,
        card: pm.last4 ? {
          brand: pm.brand!,
          last4: pm.last4,
          expiryMonth: pm.expiryMonth!,
          expiryYear: pm.expiryYear!
        } : undefined,
        isDefault: pm.isDefault
      }));
    } catch (error) {
      logger.error('Get user payment methods error:', error);
      throw createError('Failed to get payment methods', 500, 'PAYMENT_METHODS_FETCH_ERROR');
    }
  }

  async deletePaymentMethod(userId: string, paymentMethodId: string): Promise<void> {
    try {
      const paymentMethod = await this.prisma.paymentMethod.findFirst({
        where: {
          id: paymentMethodId,
          userId
        }
      });

      if (!paymentMethod) {
        throw createError('Payment method not found', 404, 'PAYMENT_METHOD_NOT_FOUND');
      }

      // Detach from Stripe
      await this.stripe.paymentMethods.detach(paymentMethod.stripePaymentMethodId);

      // Delete from database
      await this.prisma.paymentMethod.delete({
        where: { id: paymentMethodId }
      });

      logger.info(`Payment method deleted: ${paymentMethodId} for user ${userId}`);
    } catch (error) {
      if (error.code) throw error;
      logger.error('Delete payment method error:', error);
      throw createError('Failed to delete payment method', 500, 'PAYMENT_METHOD_DELETE_ERROR');
    }
  }

  async handleWebhook(body: string, signature: string): Promise<void> {
    try {
      if (!config.STRIPE_WEBHOOK_SECRET) {
        logger.warn('Stripe webhook secret not configured');
        return;
      }

      const event = this.stripe.webhooks.constructEvent(
        body,
        signature,
        config.STRIPE_WEBHOOK_SECRET
      );

      logger.info(`Stripe webhook received: ${event.type}`);

      switch (event.type) {
        case 'payment_intent.succeeded':
          await this.confirmPayment(event.data.object.id);
          break;
        
        case 'payment_intent.payment_failed':
          await this.confirmPayment(event.data.object.id);
          break;
        
        case 'charge.dispute.created':
          // Handle chargeback/dispute
          logger.warn(`Chargeback created for payment: ${event.data.object.payment_intent}`);
          break;
          
        default:
          logger.info(`Unhandled webhook event: ${event.type}`);
      }
    } catch (error) {
      logger.error('Webhook handling error:', error);
      throw createError('Webhook processing failed', 400, 'WEBHOOK_ERROR');
    }
  }
}

export default PaymentService;