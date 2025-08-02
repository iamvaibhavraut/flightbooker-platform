import { PrismaClient, FlightStatus, BookingStatus } from '@prisma/client';
import { logger } from '@/utils/logger';
import { createError } from '@/middleware/error';
import { addDays, startOfDay, endOfDay, subDays } from 'date-fns';

interface AdminServiceDeps {
  prisma: PrismaClient;
}

export class AdminService {
  private prisma: PrismaClient;

  constructor({ prisma }: AdminServiceDeps) {
    this.prisma = prisma;
  }

  async getDashboardStats() {
    try {
      const today = new Date();
      const yesterday = subDays(today, 1);
      const lastWeek = subDays(today, 7);
      const lastMonth = subDays(today, 30);

      const [totalUsers, totalBookings, totalRevenue, activeFlights, todayStats, recentBookings] = await Promise.all([
        // Total users
        this.prisma.user.count(),
        
        // Total bookings
        this.prisma.booking.count(),
        
        // Total revenue
        this.prisma.payment.aggregate({
          where: {
            status: 'COMPLETED',
            amount: { gt: 0 }
          },
          _sum: { amount: true }
        }),
        
        // Active flights
        this.prisma.flight.count({
          where: {
            status: { in: ['SCHEDULED', 'BOARDING', 'DELAYED'] },
            departureTime: { gte: today }
          }
        }),
        
        // Today's stats
        Promise.all([
          this.prisma.user.count({
            where: {
              createdAt: {
                gte: startOfDay(today),
                lte: endOfDay(today)
              }
            }
          }),
          this.prisma.booking.count({
            where: {
              createdAt: {
                gte: startOfDay(today),
                lte: endOfDay(today)
              }
            }
          }),
          this.prisma.payment.aggregate({
            where: {
              status: 'COMPLETED',
              amount: { gt: 0 },
              createdAt: {
                gte: startOfDay(today),
                lte: endOfDay(today)
              }
            },
            _sum: { amount: true }
          })
        ]),
        
        // Recent bookings
        this.prisma.booking.findMany({
          take: 10,
          orderBy: { createdAt: 'desc' },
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
            }
          }
        })
      ]);

      const [todayUsers, todayBookings, todayRevenue] = todayStats;

      return {
        overview: {
          totalUsers,
          totalBookings,
          totalRevenue: Number(totalRevenue._sum.amount || 0),
          activeFlights
        },
        today: {
          newUsers: todayUsers,
          newBookings: todayBookings,
          revenue: Number(todayRevenue._sum.amount || 0)
        },
        recentBookings: recentBookings.map(booking => ({
          id: booking.id,
          bookingReference: booking.bookingReference,
          user: `${booking.user.firstName} ${booking.user.lastName}`,
          userEmail: booking.user.email,
          flight: `${booking.flight.airline.name} ${booking.flight.flightNumber}`,
          route: `${booking.flight.departureAirport.code} → ${booking.flight.arrivalAirport.code}`,
          amount: Number(booking.totalAmount),
          status: booking.status.toLowerCase(),
          createdAt: booking.createdAt.toISOString()
        }))
      };
    } catch (error) {
      logger.error('Get dashboard stats error:', error);
      throw createError('Failed to get dashboard statistics', 500, 'DASHBOARD_STATS_ERROR');
    }
  }

  async getUserManagement(page: number = 1, limit: number = 20, search?: string) {
    try {
      const skip = (page - 1) * limit;
      const where: any = {};

      if (search) {
        where.OR = [
          { firstName: { contains: search, mode: 'insensitive' } },
          { lastName: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } }
        ];
      }

      const [users, totalCount] = await Promise.all([
        this.prisma.user.findMany({
          where,
          skip,
          take: limit,
          orderBy: { createdAt: 'desc' },
          include: {
            profile: true,
            _count: {
              select: {
                bookings: true
              }
            }
          }
        }),
        this.prisma.user.count({ where })
      ]);

      const transformedUsers = users.map(user => ({
        id: user.id,
        name: `${user.firstName} ${user.lastName}`,
        email: user.email,
        phone: user.phone,
        role: user.role.toLowerCase(),
        isVerified: user.isVerified,
        totalBookings: user._count.bookings,
        joinedAt: user.createdAt.toISOString(),
        lastActive: user.updatedAt.toISOString()
      }));

      return {
        users: transformedUsers,
        pagination: {
          page,
          limit,
          total: totalCount,
          totalPages: Math.ceil(totalCount / limit)
        }
      };
    } catch (error) {
      logger.error('Get user management error:', error);
      throw createError('Failed to get user management data', 500, 'USER_MANAGEMENT_ERROR');
    }
  }

  async getBookingManagement(page: number = 1, limit: number = 20, status?: string, search?: string) {
    try {
      const skip = (page - 1) * limit;
      const where: any = {};

      if (status) {
        where.status = status.toUpperCase();
      }

      if (search) {
        where.OR = [
          { bookingReference: { contains: search, mode: 'insensitive' } },
          { user: { email: { contains: search, mode: 'insensitive' } } },
          { flight: { flightNumber: { contains: search, mode: 'insensitive' } } }
        ];
      }

      const [bookings, totalCount] = await Promise.all([
        this.prisma.booking.findMany({
          where,
          skip,
          take: limit,
          orderBy: { createdAt: 'desc' },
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
            payments: {
              where: { status: 'COMPLETED' },
              orderBy: { createdAt: 'desc' },
              take: 1
            }
          }
        }),
        this.prisma.booking.count({ where })
      ]);

      const transformedBookings = bookings.map(booking => ({
        id: booking.id,
        bookingReference: booking.bookingReference,
        user: {
          name: `${booking.user.firstName} ${booking.user.lastName}`,
          email: booking.user.email
        },
        flight: {
          number: booking.flight.flightNumber,
          airline: booking.flight.airline.name,
          route: `${booking.flight.departureAirport.code} → ${booking.flight.arrivalAirport.code}`,
          departureTime: booking.flight.departureTime.toISOString()
        },
        passengers: booking.passengers.length,
        totalAmount: Number(booking.totalAmount),
        status: booking.status.toLowerCase(),
        paymentStatus: booking.paymentStatus.toLowerCase(),
        createdAt: booking.createdAt.toISOString()
      }));

      return {
        bookings: transformedBookings,
        pagination: {
          page,
          limit,
          total: totalCount,
          totalPages: Math.ceil(totalCount / limit)
        }
      };
    } catch (error) {
      logger.error('Get booking management error:', error);
      throw createError('Failed to get booking management data', 500, 'BOOKING_MANAGEMENT_ERROR');
    }
  }

  async getFlightManagement(page: number = 1, limit: number = 20, status?: string) {
    try {
      const skip = (page - 1) * limit;
      const where: any = {};

      if (status) {
        where.status = status.toUpperCase();
      }

      const [flights, totalCount] = await Promise.all([
        this.prisma.flight.findMany({
          where,
          skip,
          take: limit,
          orderBy: { departureTime: 'asc' },
          include: {
            airline: true,
            aircraft: true,
            departureAirport: true,
            arrivalAirport: true,
            _count: {
              select: {
                bookings: true
              }
            }
          }
        }),
        this.prisma.flight.count({ where })
      ]);

      const transformedFlights = flights.map(flight => ({
        id: flight.id,
        flightNumber: flight.flightNumber,
        airline: {
          name: flight.airline.name,
          code: flight.airline.code
        },
        route: {
          from: {
            code: flight.departureAirport.code,
            name: flight.departureAirport.name,
            city: flight.departureAirport.city
          },
          to: {
            code: flight.arrivalAirport.code,
            name: flight.arrivalAirport.name,
            city: flight.arrivalAirport.city
          }
        },
        schedule: {
          departure: flight.departureTime.toISOString(),
          arrival: flight.arrivalTime.toISOString(),
          duration: flight.duration
        },
        aircraft: {
          model: flight.aircraft.model,
          manufacturer: flight.aircraft.manufacturer
        },
        capacity: {
          total: flight.totalSeats,
          available: flight.availableSeats,
          booked: flight.totalSeats - flight.availableSeats
        },
        pricing: {
          basePrice: Number(flight.price)
        },
        status: flight.status.toLowerCase(),
        totalBookings: flight._count.bookings,
        gate: flight.gate,
        terminal: flight.terminal
      }));

      return {
        flights: transformedFlights,
        pagination: {
          page,
          limit,
          total: totalCount,
          totalPages: Math.ceil(totalCount / limit)
        }
      };
    } catch (error) {
      logger.error('Get flight management error:', error);
      throw createError('Failed to get flight management data', 500, 'FLIGHT_MANAGEMENT_ERROR');
    }
  }

  async updateFlightStatus(flightId: string, status: FlightStatus, gate?: string, delay?: number) {
    try {
      const updateData: any = { status };
      
      if (gate) updateData.gate = gate;
      if (delay) {
        // Calculate new departure time with delay
        const flight = await this.prisma.flight.findUnique({ where: { id: flightId } });
        if (flight) {
          updateData.departureTime = addDays(flight.departureTime, delay / (24 * 60)); // delay in minutes
        }
      }

      const updatedFlight = await this.prisma.flight.update({
        where: { id: flightId },
        data: updateData,
        include: {
          airline: true,
          departureAirport: true,
          arrivalAirport: true
        }
      });

      logger.info(`Flight status updated: ${updatedFlight.flightNumber} -> ${status}`);
      return updatedFlight;
    } catch (error) {
      logger.error('Update flight status error:', error);
      throw createError('Failed to update flight status', 500, 'FLIGHT_STATUS_UPDATE_ERROR');
    }
  }

  async updateBookingStatus(bookingId: string, status: BookingStatus) {
    try {
      const updatedBooking = await this.prisma.booking.update({
        where: { id: bookingId },
        data: { status },
        include: {
          user: true,
          flight: {
            include: {
              airline: true
            }
          }
        }
      });

      logger.info(`Booking status updated: ${updatedBooking.bookingReference} -> ${status}`);
      return updatedBooking;
    } catch (error) {
      logger.error('Update booking status error:', error);
      throw createError('Failed to update booking status', 500, 'BOOKING_STATUS_UPDATE_ERROR');
    }
  }

  async getAnalytics(startDate: Date, endDate: Date) {
    try {
      const [revenueData, bookingStats, userStats, flightStats] = await Promise.all([
        // Revenue analytics
        this.prisma.payment.groupBy({
          by: ['createdAt'],
          where: {
            status: 'COMPLETED',
            createdAt: { gte: startDate, lte: endDate },
            amount: { gt: 0 }
          },
          _sum: { amount: true },
          _count: true
        }),
        
        // Booking statistics
        this.prisma.booking.groupBy({
          by: ['status'],
          where: {
            createdAt: { gte: startDate, lte: endDate }
          },
          _count: { status: true }
        }),
        
        // User growth
        this.prisma.user.groupBy({
          by: ['createdAt'],
          where: {
            createdAt: { gte: startDate, lte: endDate }
          },
          _count: true
        }),
        
        // Popular routes
        this.prisma.$queryRaw`
          SELECT 
            CONCAT(da.code, ' → ', aa.code) as route,
            CONCAT(da.city, ' → ', aa.city) as route_cities,
            COUNT(b.id) as bookings,
            SUM(b.total_amount) as revenue
          FROM bookings b
          JOIN flights f ON b.flight_id = f.id
          JOIN airports da ON f.departure_airport_id = da.id
          JOIN airports aa ON f.arrival_airport_id = aa.id
          WHERE b.created_at >= ${startDate} AND b.created_at <= ${endDate}
            AND b.status = 'CONFIRMED'
          GROUP BY da.code, aa.code, da.city, aa.city
          ORDER BY bookings DESC
          LIMIT 10
        `
      ]);

      return {
        revenue: {
          daily: revenueData.map(day => ({
            date: day.createdAt,
            amount: Number(day._sum.amount || 0),
            transactions: day._count
          })),
          total: revenueData.reduce((sum, day) => sum + Number(day._sum.amount || 0), 0)
        },
        bookings: {
          byStatus: bookingStats.reduce((acc, stat) => {
            acc[stat.status.toLowerCase()] = stat._count.status;
            return acc;
          }, {} as Record<string, number>),
          total: bookingStats.reduce((sum, stat) => sum + stat._count.status, 0)
        },
        users: {
          growth: userStats.map(stat => ({
            date: stat.createdAt,
            count: stat._count
          })),
          total: userStats.reduce((sum, stat) => sum + stat._count, 0)
        },
        popularRoutes: flightStats || []
      };
    } catch (error) {
      logger.error('Get analytics error:', error);
      throw createError('Failed to get analytics data', 500, 'ANALYTICS_ERROR');
    }
  }

  async suspendUser(userId: string, reason: string, adminId: string) {
    try {
      // In a real app, you might have a separate suspensions table
      // For now, we'll use the user record
      await this.prisma.user.update({
        where: { id: userId },
        data: {
          // You might add a suspended field to the schema
          updatedAt: new Date()
        }
      });

      // Cancel active sessions
      await this.prisma.session.deleteMany({
        where: { userId }
      });

      logger.info(`User suspended: ${userId} by admin ${adminId}, reason: ${reason}`);
    } catch (error) {
      logger.error('Suspend user error:', error);
      throw createError('Failed to suspend user', 500, 'USER_SUSPENSION_ERROR');
    }
  }

  async getSystemHealth() {
    try {
      const [dbHealth, cacheHealth] = await Promise.all([
        // Database health check
        this.prisma.$queryRaw`SELECT 1 as status`,
        
        // You would check Redis health here
        Promise.resolve({ status: 'ok' })
      ]);

      return {
        database: dbHealth ? 'healthy' : 'unhealthy',
        cache: cacheHealth.status === 'ok' ? 'healthy' : 'unhealthy',
        uptime: process.uptime(),
        memory: process.memoryUsage(),
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      logger.error('Get system health error:', error);
      throw createError('Failed to get system health', 500, 'SYSTEM_HEALTH_ERROR');
    }
  }
}

export default AdminService;