import { Request, Response } from 'express';
import { ApiResponse } from '@flightbooker/shared';
import { asyncHandler, createError } from '@/middleware/error';
import { AdminService } from '@/services/admin';
import { logger } from '@/utils/logger';
import { prisma } from '@/server';
import { FlightStatus, BookingStatus } from '@prisma/client';

interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: string;
  };
}

// Initialize admin service with dependencies
const adminService = new AdminService({ 
  prisma,
  // redis, flightService, bookingService would be injected in production
});

// Middleware to check admin access
const requireAdmin = (req: AuthenticatedRequest, res: Response, next: Function) => {
  if (!req.user || (req.user.role !== 'admin' && req.user.role !== 'super_admin')) {
    return res.status(403).json({
      success: false,
      message: 'Access denied. Admin privileges required.'
    });
  }
  next();
};

// Get dashboard statistics
const getDashboardStats = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse<any>>) => {
    const stats = await adminService.getDashboardStats();

    res.json({
      success: true,
      data: stats
    });
  }
);

// User management
const getUserManagement = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse<any>>) => {
    const { page = 1, limit = 20, search } = req.query;

    const result = await adminService.getUserManagement(
      parseInt(page as string, 10),
      parseInt(limit as string, 10),
      search as string
    );

    res.json({
      success: true,
      data: result.users,
      meta: {
        pagination: result.pagination
      }
    });
  }
);

// Booking management
const getBookingManagement = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse<any>>) => {
    const { page = 1, limit = 20, status, search } = req.query;

    const result = await adminService.getBookingManagement(
      parseInt(page as string, 10),
      parseInt(limit as string, 10),
      status as string,
      search as string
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

// Flight management
const getFlightManagement = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse<any>>) => {
    const { page = 1, limit = 20, status } = req.query;

    const result = await adminService.getFlightManagement(
      parseInt(page as string, 10),
      parseInt(limit as string, 10),
      status as string
    );

    res.json({
      success: true,
      data: result.flights,
      meta: {
        pagination: result.pagination
      }
    });
  }
);

// Update flight status
const updateFlightStatus = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse<any>>) => {
    const { flightId } = req.params;
    const { status, gate, delay } = req.body;

    if (!Object.values(FlightStatus).includes(status)) {
      throw createError('Invalid flight status', 400, 'INVALID_STATUS');
    }

    const updatedFlight = await adminService.updateFlightStatus(
      flightId,
      status as FlightStatus,
      gate,
      delay
    );

    // Emit real-time update to all connected clients
    const io = req.app.get('io');
    if (io) {
      io.emit('flight-status-update', {
        flightId: updatedFlight.id,
        flightNumber: updatedFlight.flightNumber,
        status: status.toLowerCase(),
        gate,
        delay
      });
    }

    logger.info(`Flight status updated by admin ${req.user!.id}: ${updatedFlight.flightNumber} -> ${status}`);

    res.json({
      success: true,
      data: {
        id: updatedFlight.id,
        flightNumber: updatedFlight.flightNumber,
        status: status.toLowerCase(),
        gate: updatedFlight.gate,
        departureTime: updatedFlight.departureTime.toISOString()
      },
      message: 'Flight status updated successfully'
    });
  }
);

// Update booking status
const updateBookingStatus = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse<any>>) => {
    const { bookingId } = req.params;
    const { status } = req.body;

    if (!Object.values(BookingStatus).includes(status)) {
      throw createError('Invalid booking status', 400, 'INVALID_STATUS');
    }

    const updatedBooking = await adminService.updateBookingStatus(
      bookingId,
      status as BookingStatus
    );

    // Emit real-time update to user
    const io = req.app.get('io');
    if (io) {
      io.to(`user-${updatedBooking.userId}`).emit('booking-status-update', {
        bookingId: updatedBooking.id,
        bookingReference: updatedBooking.bookingReference,
        status: status.toLowerCase(),
        message: `Your booking status has been updated to ${status.toLowerCase()}`
      });
    }

    logger.info(`Booking status updated by admin ${req.user!.id}: ${updatedBooking.bookingReference} -> ${status}`);

    res.json({
      success: true,
      data: {
        id: updatedBooking.id,
        bookingReference: updatedBooking.bookingReference,
        status: status.toLowerCase()
      },
      message: 'Booking status updated successfully'
    });
  }
);

// Get analytics
const getAnalytics = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse<any>>) => {
    const { startDate, endDate } = req.query;
    
    const start = startDate ? new Date(startDate as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate as string) : new Date();

    const analytics = await adminService.getAnalytics(start, end);

    res.json({
      success: true,
      data: analytics,
      meta: {
        dateRange: {
          start: start.toISOString(),
          end: end.toISOString()
        }
      }
    });
  }
);

// Suspend user
const suspendUser = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    const { userId } = req.params;
    const { reason } = req.body;
    const adminId = req.user!.id;

    if (userId === adminId) {
      throw createError('Cannot suspend your own account', 400, 'CANNOT_SUSPEND_SELF');
    }

    await adminService.suspendUser(userId, reason, adminId);

    logger.info(`User suspended by admin ${adminId}: ${userId}, reason: ${reason}`);

    res.json({
      success: true,
      message: 'User suspended successfully'
    });
  }
);

// Get system health
const getSystemHealth = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse<any>>) => {
    const health = await adminService.getSystemHealth();

    res.json({
      success: true,
      data: health
    });
  }
);

// Create flight (bulk import)
const createFlights = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse<any>>) => {
    const { flights } = req.body;

    if (!Array.isArray(flights) || flights.length === 0) {
      throw createError('Flights array is required', 400, 'INVALID_FLIGHTS_DATA');
    }

    const createdFlights = [];
    
    for (const flightData of flights) {
      try {
        const flight = await prisma.flight.create({
          data: {
            flightNumber: flightData.flightNumber,
            airlineId: flightData.airlineId,
            aircraftId: flightData.aircraftId,
            departureAirportId: flightData.departureAirportId,
            arrivalAirportId: flightData.arrivalAirportId,
            departureTime: new Date(flightData.departureTime),
            arrivalTime: new Date(flightData.arrivalTime),
            duration: flightData.duration,
            price: flightData.price,
            availableSeats: flightData.availableSeats,
            totalSeats: flightData.totalSeats,
            status: flightData.status || 'SCHEDULED'
          }
        });
        createdFlights.push(flight);
      } catch (error) {
        logger.error(`Failed to create flight ${flightData.flightNumber}:`, error);
      }
    }

    logger.info(`Bulk flight creation by admin ${req.user!.id}: ${createdFlights.length} flights created`);

    res.json({
      success: true,
      data: {
        created: createdFlights.length,
        total: flights.length,
        flights: createdFlights.map(f => ({
          id: f.id,
          flightNumber: f.flightNumber
        }))
      },
      message: `Successfully created ${createdFlights.length} out of ${flights.length} flights`
    });
  }
);

// Get performance metrics
const getPerformanceMetrics = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse<any>>) => {
    const { hours = 24 } = req.query;
    
    const metrics = await adminService.getPerformanceMetrics(parseInt(hours as string, 10));
    
    res.json({
      success: true,
      data: metrics
    });
  }
);

// Get revenue analytics
const getRevenueAnalytics = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse<any>>) => {
    const { days = 30 } = req.query;
    
    const analytics = await adminService.getRevenueAnalytics(parseInt(days as string, 10));
    
    res.json({
      success: true,
      data: analytics
    });
  }
);

// Bulk update flight prices
const bulkUpdateFlightPrices = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    const { updates } = req.body; // Array of { flightId, price }
    
    if (!Array.isArray(updates) || updates.length === 0) {
      throw createError('Updates array is required', 400, 'INVALID_UPDATES_DATA');
    }
    
    await adminService.bulkUpdateFlightPrices(updates);
    
    // Emit real-time price updates
    const io = req.app.get('io');
    if (io) {
      updates.forEach((update: any) => {
        io.emit('flight-price-update', {
          flightId: update.flightId,
          newPrice: update.price,
          updatedAt: new Date().toISOString()
        });
      });
    }
    
    logger.info(`Bulk price update by admin ${req.user!.id}: ${updates.length} flights updated`);
    
    res.json({
      success: true,
      message: `Successfully updated ${updates.length} flight prices`
    });
  }
);

// Bulk update flight statuses
const bulkUpdateFlightStatuses = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    const { updates } = req.body; // Array of { flightId, status, gate? }
    
    if (!Array.isArray(updates) || updates.length === 0) {
      throw createError('Updates array is required', 400, 'INVALID_UPDATES_DATA');
    }
    
    await adminService.bulkUpdateFlightStatuses(updates);
    
    // Emit real-time status updates
    const io = req.app.get('io');
    if (io) {
      updates.forEach((update: any) => {
        io.emit('flight-status-update', {
          flightId: update.flightId,
          status: update.status.toLowerCase(),
          gate: update.gate,
          updatedAt: new Date().toISOString()
        });
      });
    }
    
    logger.info(`Bulk status update by admin ${req.user!.id}: ${updates.length} flights updated`);
    
    res.json({
      success: true,
      message: `Successfully updated ${updates.length} flight statuses`
    });
  }
);

// Get real-time metrics
const getRealtimeMetrics = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse<any>>) => {
    const metrics = await adminService.getRealtimeMetrics();
    
    res.json({
      success: true,
      data: metrics
    });
  }
);

// Real-time dashboard streaming
const streamDashboard = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    // Set up Server-Sent Events for real-time dashboard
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
      timestamp: new Date().toISOString()
    });

    // Send initial metrics
    try {
      const initialMetrics = await adminService.getRealtimeMetrics();
      sendEvent({
        type: 'metrics_update',
        data: initialMetrics
      });
    } catch (error) {
      sendEvent({
        type: 'error',
        message: 'Failed to fetch initial metrics'
      });
    }

    // Set up periodic updates
    const interval = setInterval(async () => {
      try {
        const metrics = await adminService.getRealtimeMetrics();
        sendEvent({
          type: 'metrics_update',
          data: metrics
        });
      } catch (error) {
        sendEvent({
          type: 'error',
          message: 'Failed to fetch metrics update'
        });
      }
    }, 30000); // Every 30 seconds

    // Cleanup on client disconnect
    req.on('close', () => {
      clearInterval(interval);
    });
  }
);

// Export data
const exportData = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const { type, startDate, endDate, format = 'json' } = req.query;
    
    const start = startDate ? new Date(startDate as string) : new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
    const end = endDate ? new Date(endDate as string) : new Date();

    let data: any[] = [];
    let filename = 'export.json';
    let contentType = 'application/json';

    switch (type) {
      case 'bookings':
        data = await prisma.booking.findMany({
          where: {
            createdAt: { gte: start, lte: end }
          },
          include: {
            user: {
              select: {
                firstName: true,
                lastName: true,
                email: true
              }
            },
            flight: {
              include: {
                airline: true,
                departureAirport: true,
                arrivalAirport: true
              }
            },
            passengers: true,
            payments: true
          }
        });
        filename = `bookings_${start.toISOString().split('T')[0]}_${end.toISOString().split('T')[0]}.json`;
        break;
        
      case 'users':
        data = await prisma.user.findMany({
          where: {
            createdAt: { gte: start, lte: end }
          },
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            phone: true,
            role: true,
            isVerified: true,
            createdAt: true
          }
        });
        filename = `users_${start.toISOString().split('T')[0]}_${end.toISOString().split('T')[0]}.json`;
        break;
        
      case 'payments':
        data = await prisma.payment.findMany({
          where: {
            createdAt: { gte: start, lte: end }
          },
          include: {
            booking: {
              select: {
                bookingReference: true,
                user: {
                  select: {
                    email: true
                  }
                }
              }
            }
          }
        });
        filename = `payments_${start.toISOString().split('T')[0]}_${end.toISOString().split('T')[0]}.json`;
        break;
        
      case 'analytics':
        data = [await adminService.getRevenueAnalytics(30)];
        filename = `analytics_${new Date().toISOString().split('T')[0]}.json`;
        break;
        
      default:
        throw createError('Invalid export type', 400, 'INVALID_EXPORT_TYPE');
    }

    // Handle CSV export
    if (format === 'csv' && type !== 'analytics') {
      contentType = 'text/csv';
      filename = filename.replace('.json', '.csv');
      
      const csvData = convertToCSV(data, type as string);
      res.setHeader('Content-Type', contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      
      logger.info(`CSV export by admin ${req.user!.id}: ${type}, ${data.length} records`);
      return res.send(csvData);
    }

    res.setHeader('Content-Type', contentType);
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    
    logger.info(`Data export by admin ${req.user!.id}: ${type}, ${data.length} records`);
    
    res.json({
      exportedAt: new Date().toISOString(),
      type,
      format,
      dateRange: { start, end },
      count: data.length,
      data
    });
  }
);

// Helper function to convert data to CSV
function convertToCSV(data: any[], type: string): string {
  if (data.length === 0) return '';
  
  let headers: string[] = [];
  let rows: string[] = [];
  
  switch (type) {
    case 'bookings':
      headers = ['Booking Reference', 'User Email', 'Flight Number', 'Route', 'Amount', 'Status', 'Created At'];
      rows = data.map(booking => [
        booking.bookingReference,
        booking.user.email,
        booking.flight.flightNumber,
        `${booking.flight.departureAirport.code}-${booking.flight.arrivalAirport.code}`,
        booking.totalAmount,
        booking.status,
        booking.createdAt
      ].join(','));
      break;
      
    case 'users':
      headers = ['ID', 'Name', 'Email', 'Phone', 'Role', 'Verified', 'Created At'];
      rows = data.map(user => [
        user.id,
        `${user.firstName} ${user.lastName}`,
        user.email,
        user.phone || '',
        user.role,
        user.isVerified,
        user.createdAt
      ].join(','));
      break;
      
    case 'payments':
      headers = ['ID', 'Booking Reference', 'User Email', 'Amount', 'Currency', 'Status', 'Created At'];
      rows = data.map(payment => [
        payment.id,
        payment.booking.bookingReference,
        payment.booking.user.email,
        payment.amount,
        payment.currency,
        payment.status,
        payment.createdAt
      ].join(','));
      break;
  }
  
  return [headers.join(','), ...rows].join('\n');
}

export const adminController = {
  requireAdmin,
  getDashboardStats,
  getUserManagement,
  getBookingManagement,
  getFlightManagement,
  updateFlightStatus,
  updateBookingStatus,
  getAnalytics,
  getPerformanceMetrics,
  getRevenueAnalytics,
  getRealtimeMetrics,
  suspendUser,
  getSystemHealth,
  createFlights,
  bulkUpdateFlightPrices,
  bulkUpdateFlightStatuses,
  streamDashboard,
  exportData
};