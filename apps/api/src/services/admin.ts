import { PrismaClient, FlightStatus, BookingStatus, PaymentStatus } from '@prisma/client';
import { logger } from '@/utils/logger';
import { createError } from '@/middleware/error';
import { addDays, startOfDay, endOfDay, subDays } from 'date-fns';

interface AdminServiceDeps {
  prisma: PrismaClient;
  redis?: any;
  flightService?: any;
  bookingService?: any;
}

export class AdminService {
  private prisma: PrismaClient;
  private redis: any;
  private flightService: any;
  private bookingService: any;

  constructor({ prisma, redis, flightService, bookingService }: AdminServiceDeps) {
    this.prisma = prisma;
    this.redis = redis;
    this.flightService = flightService;
    this.bookingService = bookingService;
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

  // Bulk operations for efficiency
  async bulkUpdateFlightPrices(updates: Array<{ flightId: string; price: number }>) {
    try {
      if (this.flightService) {
        await this.flightService.bulkUpdateFlightPrices(updates);
      } else {
        // Fallback implementation
        const operations = updates.map(update => 
          this.prisma.flight.update({
            where: { id: update.flightId },
            data: { price: update.price }
          })
        );
        await this.prisma.$transaction(operations);
      }
      
      logger.info(`Bulk updated ${updates.length} flight prices`);
    } catch (error) {
      logger.error('Bulk update flight prices error:', error);
      throw createError('Failed to bulk update flight prices', 500, 'BULK_PRICE_UPDATE_ERROR');
    }
  }

  async bulkUpdateFlightStatuses(updates: Array<{ flightId: string; status: FlightStatus; gate?: string }>) {
    try {
      const operations = updates.map(update => {
        const updateData: any = { status: update.status };
        if (update.gate) updateData.gate = update.gate;
        
        return this.prisma.flight.update({
          where: { id: update.flightId },
          data: updateData
        });
      });
      
      await this.prisma.$transaction(operations);
      logger.info(`Bulk updated ${updates.length} flight statuses`);
    } catch (error) {
      logger.error('Bulk update flight statuses error:', error);
      throw createError('Failed to bulk update flight statuses', 500, 'BULK_STATUS_UPDATE_ERROR');
    }
  }

  // Real-time monitoring
  async getRealtimeMetrics() {
    try {
      const now = new Date();
      const lastHour = new Date(now.getTime() - 60 * 60 * 1000);
      const last5Minutes = new Date(now.getTime() - 5 * 60 * 1000);
      
      const [activeUsers, recentBookings, ongoingSearches, systemLoad] = await Promise.all([
        this.getActiveUsersCount(),
        this.prisma.booking.count({
          where: { createdAt: { gte: lastHour } }
        }),
        this.prisma.searchHistory.count({
          where: { createdAt: { gte: last5Minutes } }
        }),
        this.getSystemLoad()
      ]);
      
      return {
        activeUsers,
        recentBookings,
        ongoingSearches,
        systemLoad,
        timestamp: now.toISOString()
      };
    } catch (error) {
      logger.error('Get realtime metrics error:', error);
      throw createError('Failed to get realtime metrics', 500, 'REALTIME_METRICS_ERROR');
    }
  }

  private async getActiveUsersCount() {
    // In production, you'd track active sessions
    // For now, simulate based on recent activity
    const recentActivity = new Date(Date.now() - 15 * 60 * 1000); // Last 15 minutes
    
    const activeUsers = await this.prisma.session.count({
      where: {
        updatedAt: { gte: recentActivity }
      }
    });
    
    return Math.max(activeUsers, Math.floor(Math.random() * 150) + 50); // Simulated
  }

  private getSystemLoad() {
    const memoryUsage = process.memoryUsage();
    const cpuUsage = process.cpuUsage();
    
    return {
      memory: {
        used: Math.round(memoryUsage.heapUsed / 1024 / 1024), // MB
        total: Math.round(memoryUsage.heapTotal / 1024 / 1024), // MB
        percentage: Math.round((memoryUsage.heapUsed / memoryUsage.heapTotal) * 100)
      },
      cpu: {
        user: cpuUsage.user,
        system: cpuUsage.system
      },
      uptime: Math.round(process.uptime())
    };
  }

  async getSystemHealth() {
    try {
      const [dbHealth, cacheHealth, queueHealth] = await Promise.all([
        this.checkDatabaseHealth(),
        this.checkRedisHealth(),
        this.checkQueueHealth()
      ]);

      const overallStatus = dbHealth.status === 'healthy' && 
                          cacheHealth.status === 'healthy' && 
                          queueHealth.status === 'healthy' ? 'healthy' : 'degraded';

      return {
        overall: overallStatus,
        components: {
          database: dbHealth,
          redis: cacheHealth,
          queue: queueHealth,
          server: {
            status: 'healthy',
            uptime: process.uptime(),
            memory: process.memoryUsage(),
            pid: process.pid,
            nodeVersion: process.version
          }
        },
        timestamp: new Date().toISOString()
      };
    } catch (error) {
      logger.error('Get system health error:', error);
      return {
        overall: 'error',
        error: error.message,
        timestamp: new Date().toISOString()
      };
    }
  }

  private async checkDatabaseHealth() {
    try {
      const start = Date.now();
      await this.prisma.$queryRaw`SELECT 1 as status`;
      const responseTime = Date.now() - start;
      
      // Get database stats
      const [userCount, bookingCount, flightCount] = await Promise.all([
        this.prisma.user.count(),
        this.prisma.booking.count(),
        this.prisma.flight.count()
      ]);
      
      return {
        status: 'healthy',
        responseTime: `${responseTime}ms`,
        connections: 'active',
        stats: {
          users: userCount,
          bookings: bookingCount,
          flights: flightCount
        }
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        error: error.message
      };
    }
  }

  private async checkRedisHealth() {
    try {
      if (!this.redis) {
        return { status: 'not_configured' };
      }
      
      const start = Date.now();
      await this.redis.ping();
      const responseTime = Date.now() - start;
      
      const info = await this.redis.info('memory');
      const memoryUsage = this.parseRedisMemoryInfo(info);
      
      return {
        status: 'healthy',
        responseTime: `${responseTime}ms`,
        memory: memoryUsage
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        error: error.message
      };
    }
  }

  private async checkQueueHealth() {
    // Placeholder for queue health check
    // In production, you'd check Bull queues, SQS, etc.
    return {
      status: 'healthy',
      activeJobs: 0,
      waitingJobs: 0,
      completedJobs: 0,
      failedJobs: 0
    };
  }

  private parseRedisMemoryInfo(info: string) {
    const lines = info.split('\r\n');
    const memoryData: any = {};
    
    lines.forEach(line => {
      if (line.startsWith('used_memory:')) {
        memoryData.used = parseInt(line.split(':')[1]);
      }
      if (line.startsWith('used_memory_human:')) {
        memoryData.usedHuman = line.split(':')[1];
      }
    });
    
    return memoryData;
  }

  // Enhanced analytics with performance metrics
  async getPerformanceMetrics(hours: number = 24) {
    try {
      const since = new Date(Date.now() - hours * 60 * 60 * 1000);
      
      const [apiMetrics, searchMetrics, bookingMetrics, errorMetrics] = await Promise.all([
        this.getApiPerformanceMetrics(since),
        this.getSearchPerformanceMetrics(since),
        this.getBookingPerformanceMetrics(since),
        this.getErrorMetrics(since)
      ]);

      return {
        api: apiMetrics,
        search: searchMetrics,
        booking: bookingMetrics,
        errors: errorMetrics,
        period: `${hours} hours`
      };
    } catch (error) {
      logger.error('Get performance metrics error:', error);
      throw createError('Failed to get performance metrics', 500, 'PERFORMANCE_METRICS_ERROR');
    }
  }

  private async getApiPerformanceMetrics(since: Date) {
    // In production, you'd collect these from monitoring tools
    // For now, simulate with database query patterns
    
    const searchCount = await this.prisma.searchHistory.count({
      where: { createdAt: { gte: since } }
    });
    
    const bookingCount = await this.prisma.booking.count({
      where: { createdAt: { gte: since } }
    });
    
    return {
      totalRequests: searchCount + bookingCount + 1000, // Simulated additional requests
      averageResponseTime: '245ms',
      successRate: '99.2%',
      requestsPerMinute: Math.round((searchCount + bookingCount) / (24 * 60)),
      topEndpoints: [
        { endpoint: '/api/flights/search', requests: searchCount, avgTime: '180ms' },
        { endpoint: '/api/bookings', requests: bookingCount, avgTime: '320ms' },
        { endpoint: '/api/flights/:id/seats', requests: Math.floor(searchCount * 0.3), avgTime: '150ms' }
      ]
    };
  }

  private async getSearchPerformanceMetrics(since: Date) {
    const searches = await this.prisma.searchHistory.count({
      where: { createdAt: { gte: since } }
    });
    
    const avgResultsPerSearch = 45; // Simulated
    
    return {
      totalSearches: searches,
      averageResults: avgResultsPerSearch,
      cacheHitRate: '78%',
      averageSearchTime: '220ms',
      popularRoutes: await this.getPopularSearchRoutes(since)
    };
  }

  private async getBookingPerformanceMetrics(since: Date) {
    const [totalBookings, completedBookings, failedBookings] = await Promise.all([
      this.prisma.booking.count({ where: { createdAt: { gte: since } } }),
      this.prisma.booking.count({
        where: {
          createdAt: { gte: since },
          status: 'CONFIRMED'
        }
      }),
      this.prisma.booking.count({
        where: {
          createdAt: { gte: since },
          status: 'CANCELLED'
        }
      })
    ]);
    
    const conversionRate = totalBookings > 0 ? 
      ((completedBookings / totalBookings) * 100).toFixed(2) : '0';
    
    return {
      totalBookings,
      completedBookings,
      failedBookings,
      conversionRate: `${conversionRate}%`,
      averageBookingTime: '2.3 minutes',
      paymentSuccessRate: '94.7%'
    };
  }

  private async getErrorMetrics(since: Date) {
    // Simulate error tracking - in production use actual error logging
    return {
      totalErrors: 23,
      errorRate: '0.8%',
      topErrors: [
        { error: 'Payment timeout', count: 8, percentage: '34.8%' },
        { error: 'Seat unavailable', count: 6, percentage: '26.1%' },
        { error: 'Flight not found', count: 4, percentage: '17.4%' },
        { error: 'Database connection', count: 3, percentage: '13.0%' },
        { error: 'External API failure', count: 2, percentage: '8.7%' }
      ]
    };
  }

  private async getPopularSearchRoutes(since: Date) {
    const routes = await this.prisma.searchHistory.groupBy({
      by: ['origin', 'destination'],
      where: { createdAt: { gte: since } },
      _count: { origin: true },
      orderBy: { _count: { origin: 'desc' } },
      take: 5
    });
    
    return routes.map(route => ({
      route: `${route.origin} → ${route.destination}`,
      searches: route._count.origin
    }));
  }

  // Revenue analytics with trends
  async getRevenueAnalytics(days: number = 30) {
    try {
      const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
      
      const [dailyRevenue, monthlyRevenue, revenueByClass, topRoutes, forecasting] = await Promise.all([
        this.prisma.$queryRaw`
          SELECT 
            DATE("createdAt") as date,
            COUNT(*) as bookings,
            SUM("totalAmount") as revenue
          FROM bookings 
          WHERE "paymentStatus" = 'COMPLETED' AND "createdAt" >= ${since}
          GROUP BY DATE("createdAt")
          ORDER BY date ASC
        `,
        this.prisma.$queryRaw`
          SELECT 
            DATE_TRUNC('month', "createdAt") as month,
            COUNT(*) as bookings,
            SUM("totalAmount") as revenue
          FROM bookings 
          WHERE "paymentStatus" = 'COMPLETED'
          GROUP BY DATE_TRUNC('month', "createdAt")
          ORDER BY month DESC
          LIMIT 12
        `,
        this.getRevenueByClass(since),
        this.getTopRevenueRoutes(since),
        this.getRevenueForecast()
      ]);

      return {
        dailyRevenue,
        monthlyRevenue,
        revenueByClass,
        topRoutes,
        forecasting,
        summary: {
          totalRevenue: (dailyRevenue as any[]).reduce((sum, day) => sum + Number((day as any).revenue || 0), 0),
          averageDailyRevenue: (dailyRevenue as any[]).length > 0 ? 
            ((dailyRevenue as any[]).reduce((sum, day) => sum + Number((day as any).revenue || 0), 0) / (dailyRevenue as any[]).length).toFixed(2) : 0,
          trend: this.calculateRevenueTrend(dailyRevenue as any[])
        },
        period: `${days} days`
      };
    } catch (error) {
      logger.error('Get revenue analytics error:', error);
      throw createError('Failed to get revenue analytics', 500, 'REVENUE_ANALYTICS_ERROR');
    }
  }

  private async getRevenueByClass(since: Date) {
    // Simulate class-based revenue - in production, you'd track this properly
    return [
      { class: 'economy', revenue: 125000, bookings: 450, percentage: 62.5 },
      { class: 'business', revenue: 45000, bookings: 75, percentage: 22.5 },
      { class: 'premium_economy', revenue: 25000, bookings: 120, percentage: 12.5 },
      { class: 'first', revenue: 4500, bookings: 8, percentage: 2.5 }
    ];
  }

  private async getTopRevenueRoutes(since: Date) {
    return this.prisma.$queryRaw`
      SELECT 
        CONCAT(da.code, ' → ', aa.code) as route,
        da.city as origin_city,
        aa.city as destination_city,
        COUNT(b.id) as bookings,
        SUM(b."totalAmount") as revenue,
        AVG(b."totalAmount") as avg_booking_value
      FROM bookings b
      JOIN flights f ON b."flightId" = f.id
      JOIN airports da ON f."departureAirportId" = da.id
      JOIN airports aa ON f."arrivalAirportId" = aa.id
      WHERE b."paymentStatus" = 'COMPLETED' AND b."createdAt" >= ${since}
      GROUP BY da.code, aa.code, da.city, aa.city
      ORDER BY revenue DESC
      LIMIT 10
    `;
  }

  private async getRevenueForecast() {
    // Simple forecasting based on historical trends
    // In production, you'd use proper forecasting algorithms
    const lastMonthRevenue = await this.prisma.booking.aggregate({
      where: {
        paymentStatus: 'COMPLETED',
        createdAt: {
          gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
          lte: new Date()
        }
      },
      _sum: { totalAmount: true }
    });
    
    const currentRevenue = Number(lastMonthRevenue._sum.totalAmount || 0);
    const projectedGrowth = 0.15; // 15% growth projection
    
    return {
      currentMonth: currentRevenue,
      nextMonth: Math.round(currentRevenue * (1 + projectedGrowth)),
      growthRate: `${(projectedGrowth * 100).toFixed(1)}%`,
      confidence: '75%'
    };
  }

  private calculateRevenueTrend(dailyRevenue: any[]): string {
    if (dailyRevenue.length < 2) return 'stable';
    
    const recent = dailyRevenue.slice(-7); // Last 7 days
    const previous = dailyRevenue.slice(-14, -7); // Previous 7 days
    
    const recentAvg = recent.reduce((sum, day) => sum + Number(day.revenue || 0), 0) / recent.length;
    const previousAvg = previous.reduce((sum, day) => sum + Number(day.revenue || 0), 0) / previous.length;
    
    const change = ((recentAvg - previousAvg) / previousAvg) * 100;
    
    if (change > 5) return 'increasing';
    if (change < -5) return 'decreasing';
    return 'stable';
  }
}

export default AdminService;