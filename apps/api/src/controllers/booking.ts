import { Request, Response } from 'express';
import { BookingRequest, ApiResponse, Booking } from '@flightbooker/shared';
import { asyncHandler } from '@/middleware/error';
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

// Initialize booking service
const bookingService = new BookingService({ prisma });

// Create booking
const createBooking = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse<Booking>>) => {
    const bookingData: BookingRequest = req.body;
    const userId = req.user!.id;

    // Validate passenger count matches seat selections if provided
    if (bookingData.seatSelections && bookingData.seatSelections.length !== bookingData.passengers.length) {
      return res.status(400).json({
        success: false,
        message: 'Number of seat selections must match number of passengers',
        errors: [{ message: 'Seat selection count mismatch' }]
      });
    }

    const booking = await bookingService.createBooking(userId, bookingData);

    // Emit real-time booking update
    const io = req.app.get('io');
    if (io) {
      io.to(`user-${userId}`).emit('booking-created', {
        bookingId: booking.id,
        bookingReference: booking.bookingReference,
        status: booking.status
      });
    }

    logger.info(`Booking created: ${booking.bookingReference} for user ${userId}`);

    res.status(201).json({
      success: true,
      data: booking,
      message: `Booking created successfully. Reference: ${booking.bookingReference}`
    });
  }
);

// Get user bookings with search and filters
const getUserBookings = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse<any>>) => {
    const userId = req.user!.id;
    const { page = 1, limit = 10, ...filters } = req.query;

    // Use new searchBookings method if any filters are provided
    if (Object.keys(filters).length > 0) {
      const result = await bookingService.searchBookings(
        userId,
        {
          status: filters.status ? (filters.status as string).split(',') : undefined,
          dateRange: filters.startDate && filters.endDate ? {
            start: filters.startDate as string,
            end: filters.endDate as string
          } : undefined,
          flightNumber: filters.flightNumber as string,
          destination: filters.destination as string,
          minAmount: filters.minAmount ? parseFloat(filters.minAmount as string) : undefined,
          maxAmount: filters.maxAmount ? parseFloat(filters.maxAmount as string) : undefined
        },
        parseInt(page as string, 10),
        parseInt(limit as string, 10)
      );

      return res.json({
        success: true,
        data: result.bookings,
        meta: {
          pagination: result.pagination,
          filters: result.filters
        }
      });
    }

    // Fallback to original method
    const result = await bookingService.getUserBookings(
      userId,
      parseInt(page as string, 10),
      parseInt(limit as string, 10)
    );

    res.json({
      success: true,
      data: result.bookings,
      meta: {
        pagination: result.pagination
      }
    });
  }
);

// Get booking details
const getBookingDetails = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse<Booking>>) => {
    const { bookingId } = req.params;
    const userId = req.user!.id;

    const booking = await bookingService.getBookingById(bookingId, userId);

    res.json({
      success: true,
      data: booking
    });
  }
);

// Get booking by reference (public endpoint for confirmation)
const getBookingByReference = asyncHandler(
  async (req: Request, res: Response<ApiResponse<Booking>>) => {
    const { reference } = req.params;
    const { email } = req.query;

    const booking = await bookingService.getBookingByReference(reference);

    // Verify email matches for security
    if (email && booking.contactInfo.email !== email) {
      return res.status(403).json({
        success: false,
        message: 'Email does not match booking records'
      });
    }

    res.json({
      success: true,
      data: booking
    });
  }
);

// Cancel booking
const cancelBooking = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    const { bookingId } = req.params;
    const { reason } = req.body;
    const userId = req.user!.id;

    await bookingService.cancelBooking(bookingId, userId, reason);

    // Emit real-time booking update
    const io = req.app.get('io');
    if (io) {
      io.to(`user-${userId}`).emit('booking-cancelled', {
        bookingId,
        message: 'Your booking has been cancelled successfully'
      });
    }

    logger.info(`Booking cancelled: ${bookingId} by user ${userId}`);

    res.json({
      success: true,
      message: 'Booking cancelled successfully. Refund will be processed within 3-5 business days.'
    });
  }
);

// Modify booking (placeholder for future enhancement)
const modifyBooking = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    const { bookingId } = req.params;
    const { type, newFlightId, newSeats } = req.body;

    // TODO: Implement booking modification logic
    // This would handle:
    // - Flight changes
    // - Seat changes
    // - Passenger detail updates
    // - Calculate change fees

    logger.info(`Booking modification requested: ${bookingId} by user ${req.user!.id}`);

    res.json({
      success: true,
      message: 'Booking modification request received. This feature will be available soon.'
    });
  }
);

// Get comprehensive booking analytics
const getBookingStats = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse<any>>) => {
    const userId = req.user!.id;
    const { days = 90 } = req.query;

    // Get enhanced analytics
    const analytics = await bookingService.getBookingAnalytics(
      userId, 
      parseInt(days as string, 10)
    );

    // Get basic stats for backward compatibility
    const [totalBookings, totalSpent, upcomingFlights, statusStats] = await Promise.all([
      prisma.booking.count({ where: { userId } }),
      prisma.booking.aggregate({
        where: {
          userId,
          paymentStatus: 'COMPLETED'
        },
        _sum: { totalAmount: true }
      }),
      prisma.booking.count({
        where: {
          userId,
          status: 'CONFIRMED',
          flight: {
            departureTime: { gte: new Date() }
          }
        }
      }),
      prisma.booking.groupBy({
        by: ['status'],
        where: { userId },
        _count: { status: true }
      })
    ]);

    const result = {
      // Basic stats
      totalBookings,
      totalSpent: Number(totalSpent._sum.totalAmount || 0),
      upcomingFlights,
      statusBreakdown: statusStats.reduce((acc, stat) => {
        acc[stat.status.toLowerCase()] = stat._count.status;
        return acc;
      }, {} as Record<string, number>),
      
      // Enhanced analytics
      analytics: {
        bookingTrends: analytics.bookingTrends,
        monthlySpending: analytics.monthlySpending,
        topDestinations: analytics.topDestinations,
        statusDistribution: analytics.statusDistribution,
        period: analytics.period
      },
      
      // Insights
      insights: {
        averageBookingValue: totalBookings > 0 ? (Number(totalSpent._sum.totalAmount || 0) / totalBookings).toFixed(2) : 0,
        bookingFrequency: `${(totalBookings / (parseInt(days as string, 10) / 30)).toFixed(1)} bookings/month`,
        preferredClass: 'economy', // TODO: Calculate from actual data
        loyaltyStatus: totalBookings >= 10 ? 'gold' : totalBookings >= 5 ? 'silver' : 'bronze'
      }
    };

    res.json({
      success: true,
      data: result
    });
  }
);

// Check-in (placeholder)
const checkIn = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    const { bookingId } = req.params;
    const userId = req.user!.id;

    // TODO: Implement check-in logic
    // This would:
    // - Verify booking is confirmed and paid
    // - Check if check-in window is open (24-2 hours before departure)
    // - Generate boarding passes
    // - Send confirmation emails

    logger.info(`Check-in requested for booking: ${bookingId} by user ${userId}`);

    res.json({
      success: true,
      message: 'Online check-in will be available 24 hours before departure.'
    });
  }
);

// Get boarding pass
const getBoardingPass = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    const { bookingId } = req.params;
    const userId = req.user!.id;

    // TODO: Generate and return boarding pass PDF
    // This would:
    // - Verify check-in is completed
    // - Generate boarding pass with QR code
    // - Return PDF or mobile boarding pass data

    logger.info(`Boarding pass requested for booking: ${bookingId} by user ${userId}`);

    res.json({
      success: true,
      message: 'Boarding pass generation will be available after check-in.'
    });
  }
);

// Real-time booking status updates
const subscribeToBookingUpdates = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.user!.id;
    const { bookingIds } = req.query; // Comma-separated booking IDs
    
    // Set up Server-Sent Events
    res.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive',
      'Access-Control-Allow-Origin': '*'
    });

    const sendEvent = (data: any) => {
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    // Send initial connection event
    sendEvent({
      type: 'connected',
      userId,
      timestamp: new Date().toISOString()
    });

    // Join Socket.IO room for this user
    const io = req.app.get('io');
    if (io) {
      // Simulated real-time updates
      const interval = setInterval(() => {
        // In real implementation, this would be triggered by actual booking changes
        sendEvent({
          type: 'heartbeat',
          timestamp: new Date().toISOString()
        });
      }, 30000); // Every 30 seconds

      req.on('close', () => {
        clearInterval(interval);
      });
    }
  }
);

// Enhanced booking validation before creation
const validateBooking = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse<any>>) => {
    const { flightId, passengers, seatSelections } = req.body;
    const userId = req.user!.id;

    try {
      // Check flight availability
      const flight = await prisma.flight.findUnique({
        where: { id: flightId },
        include: {
          flightSeats: {
            where: {
              id: { in: seatSelections?.map((s: any) => s.seatId) || [] }
            }
          }
        }
      });

      if (!flight) {
        return res.status(404).json({
          success: false,
          message: 'Flight not found'
        });
      }

      const validationResult = {
        flightAvailable: flight.status === 'SCHEDULED',
        seatsAvailable: seatSelections ? 
          flight.flightSeats.every(seat => seat.isAvailable) : true,
        totalPassengers: passengers.length,
        availableCapacity: flight.availableSeats,
        estimatedPrice: Number(flight.price) * passengers.length,
        canProceed: flight.status === 'SCHEDULED' && 
                   flight.availableSeats >= passengers.length
      };

      if (seatSelections && flight.flightSeats.length !== seatSelections.length) {
        validationResult.seatsAvailable = false;
        validationResult.canProceed = false;
      }

      res.json({
        success: true,
        data: validationResult,
        message: validationResult.canProceed ? 
          'Booking validation passed' : 
          'Booking validation failed - check details'
      });
    } catch (error) {
      logger.error('Booking validation error:', error);
      res.status(500).json({
        success: false,
        message: 'Validation failed'
      });
    }
  }
);

export const bookingController = {
  createBooking,
  getUserBookings,
  getBookingDetails,
  getBookingByReference,
  cancelBooking,
  modifyBooking,
  getBookingStats,
  checkIn,
  getBoardingPass,
  subscribeToBookingUpdates,
  validateBooking
};