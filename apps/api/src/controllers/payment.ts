import { Request, Response } from 'express';
import { PaymentIntent, PaymentMethod, ApiResponse } from '@flightbooker/shared';
import { asyncHandler } from '@/middleware/error';
import { PaymentService } from '@/services/payment';
import { BookingService } from '@/services/booking';
import { logger } from '@/utils/logger';
import { prisma } from '@/server';

interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: string;
  };
}

// Initialize services
const bookingService = new BookingService({ prisma });
const paymentService = new PaymentService({ prisma, bookingService });

// Create payment intent
const createPaymentIntent = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse<PaymentIntent>>) => {
    const { bookingId } = req.body;
    const userId = req.user!.id;

    const paymentIntent = await paymentService.createPaymentIntent(bookingId, userId);

    logger.info(`Payment intent created: ${paymentIntent.id} for user ${userId}`);

    res.json({
      success: true,
      data: paymentIntent,
      message: 'Payment intent created successfully'
    });
  }
);

// Confirm payment
const confirmPayment = asyncHandler(
  async (req: Request, res: Response<ApiResponse>) => {
    const { paymentIntentId } = req.body;

    await paymentService.confirmPayment(paymentIntentId);

    // Emit real-time payment update
    const io = req.app.get('io');
    if (io) {
      // Get booking info to emit to correct user
      const payment = await prisma.payment.findFirst({
        where: { paymentIntentId },
        include: { booking: true }
      });
      
      if (payment) {
        io.to(`user-${payment.booking.userId}`).emit('payment-confirmed', {
          bookingId: payment.bookingId,
          paymentIntentId,
          message: 'Payment confirmed successfully'
        });
      }
    }

    res.json({
      success: true,
      message: 'Payment confirmed successfully'
    });
  }
);

// Process refund
const processRefund = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    const { bookingId } = req.params;
    const { amount, reason } = req.body;
    const userId = req.user!.id;

    // Verify booking belongs to user or user is admin
    const booking = await prisma.booking.findFirst({
      where: {
        id: bookingId,
        ...(req.user!.role !== 'admin' ? { userId } : {})
      }
    });

    if (!booking) {
      return res.status(404).json({
        success: false,
        message: 'Booking not found'
      });
    }

    await paymentService.processRefund(bookingId, amount, reason);

    // Emit real-time refund update
    const io = req.app.get('io');
    if (io) {
      io.to(`user-${booking.userId}`).emit('refund-processed', {
        bookingId,
        amount: amount || booking.totalAmount,
        message: 'Refund has been processed'
      });
    }

    logger.info(`Refund processed for booking: ${bookingId} by user ${userId}`);

    res.json({
      success: true,
      message: 'Refund processed successfully. Amount will appear in your account within 3-5 business days.'
    });
  }
);

// Save payment method
const savePaymentMethod = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse<PaymentMethod>>) => {
    const { paymentMethodId, setAsDefault } = req.body;
    const userId = req.user!.id;

    const paymentMethod = await paymentService.savePaymentMethod(userId, paymentMethodId);

    // If setting as default, update other payment methods
    if (setAsDefault) {
      await prisma.paymentMethod.updateMany({
        where: {
          userId,
          id: { not: paymentMethod.id }
        },
        data: { isDefault: false }
      });

      await prisma.paymentMethod.update({
        where: { id: paymentMethod.id },
        data: { isDefault: true }
      });
    }

    logger.info(`Payment method saved: ${paymentMethodId} for user ${userId}`);

    res.json({
      success: true,
      data: paymentMethod,
      message: 'Payment method saved successfully'
    });
  }
);

// Get user payment methods
const getUserPaymentMethods = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse<PaymentMethod[]>>) => {
    const userId = req.user!.id;

    const paymentMethods = await paymentService.getUserPaymentMethods(userId);

    res.json({
      success: true,
      data: paymentMethods
    });
  }
);

// Delete payment method
const deletePaymentMethod = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    const { paymentMethodId } = req.params;
    const userId = req.user!.id;

    await paymentService.deletePaymentMethod(userId, paymentMethodId);

    logger.info(`Payment method deleted: ${paymentMethodId} for user ${userId}`);

    res.json({
      success: true,
      message: 'Payment method deleted successfully'
    });
  }
);

// Set default payment method
const setDefaultPaymentMethod = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    const { paymentMethodId } = req.params;
    const userId = req.user!.id;

    // Verify payment method belongs to user
    const paymentMethod = await prisma.paymentMethod.findFirst({
      where: {
        id: paymentMethodId,
        userId
      }
    });

    if (!paymentMethod) {
      return res.status(404).json({
        success: false,
        message: 'Payment method not found'
      });
    }

    // Update all payment methods to not default
    await prisma.paymentMethod.updateMany({
      where: { userId },
      data: { isDefault: false }
    });

    // Set the selected one as default
    await prisma.paymentMethod.update({
      where: { id: paymentMethodId },
      data: { isDefault: true }
    });

    res.json({
      success: true,
      message: 'Default payment method updated successfully'
    });
  }
);

// Get payment history
const getPaymentHistory = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse<any[]>>) => {
    const userId = req.user!.id;
    const { page = 1, limit = 20 } = req.query;

    const skip = (parseInt(page as string, 10) - 1) * parseInt(limit as string, 10);

    const [payments, totalCount] = await Promise.all([
      prisma.payment.findMany({
        where: {
          booking: { userId }
        },
        include: {
          booking: {
            include: {
              flight: {
                include: {
                  airline: true,
                  departureAirport: true,
                  arrivalAirport: true
                }
              }
            }
          }
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: parseInt(limit as string, 10)
      }),
      prisma.payment.count({
        where: {
          booking: { userId }
        }
      })
    ]);

    const transformedPayments = payments.map(payment => ({
      id: payment.id,
      amount: Number(payment.amount),
      currency: payment.currency,
      status: payment.status.toLowerCase(),
      provider: payment.provider,
      transactionId: payment.transactionId,
      createdAt: payment.createdAt.toISOString(),
      booking: {
        id: payment.booking.id,
        bookingReference: payment.booking.bookingReference,
        flight: {
          flightNumber: payment.booking.flight.flightNumber,
          airline: payment.booking.flight.airline.name,
          route: `${payment.booking.flight.departureAirport.code} → ${payment.booking.flight.arrivalAirport.code}`,
          departureTime: payment.booking.flight.departureTime.toISOString()
        }
      }
    }));

    res.json({
      success: true,
      data: transformedPayments,
      meta: {
        pagination: {
          page: parseInt(page as string, 10),
          limit: parseInt(limit as string, 10),
          total: totalCount,
          totalPages: Math.ceil(totalCount / parseInt(limit as string, 10))
        }
      }
    });
  }
);

// Stripe webhook handler
const handleStripeWebhook = asyncHandler(
  async (req: Request, res: Response) => {
    const signature = req.headers['stripe-signature'] as string;
    const body = req.body;

    await paymentService.handleWebhook(body, signature);

    res.json({ received: true });
  }
);

// Get payment analytics (for admin)
const getPaymentAnalytics = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse<any>>) => {
    // Verify admin access
    if (req.user!.role !== 'admin' && req.user!.role !== 'super_admin') {
      return res.status(403).json({
        success: false,
        message: 'Access denied'
      });
    }

    const { startDate, endDate } = req.query;
    const start = startDate ? new Date(startDate as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate as string) : new Date();

    const [totalRevenue, paymentsByStatus, dailyRevenue] = await Promise.all([
      // Total revenue
      prisma.payment.aggregate({
        where: {
          status: 'COMPLETED',
          createdAt: { gte: start, lte: end },
          amount: { gt: 0 } // Exclude refunds
        },
        _sum: { amount: true },
        _count: true
      }),
      
      // Payments by status
      prisma.payment.groupBy({
        by: ['status'],
        where: {
          createdAt: { gte: start, lte: end }
        },
        _count: { status: true },
        _sum: { amount: true }
      }),
      
      // Daily revenue trend
      prisma.$queryRaw`
        SELECT 
          DATE(created_at) as date,
          SUM(CASE WHEN amount > 0 THEN amount ELSE 0 END) as revenue,
          COUNT(CASE WHEN status = 'COMPLETED' AND amount > 0 THEN 1 END) as transactions
        FROM payments 
        WHERE created_at >= ${start} AND created_at <= ${end}
        GROUP BY DATE(created_at)
        ORDER BY date DESC
        LIMIT 30
      `
    ]);

    const analytics = {
      totalRevenue: Number(totalRevenue._sum.amount || 0),
      totalTransactions: totalRevenue._count,
      paymentsByStatus: paymentsByStatus.reduce((acc, item) => {
        acc[item.status.toLowerCase()] = {
          count: item._count.status,
          amount: Number(item._sum.amount || 0)
        };
        return acc;
      }, {} as Record<string, any>),
      dailyRevenue: dailyRevenue || []
    };

    res.json({
      success: true,
      data: analytics
    });
  }
);

export const paymentController = {
  createPaymentIntent,
  confirmPayment,
  processRefund,
  savePaymentMethod,
  getUserPaymentMethods,
  deletePaymentMethod,
  setDefaultPaymentMethod,
  getPaymentHistory,
  handleStripeWebhook,
  getPaymentAnalytics
};