import { PrismaClient, BookingStatus, PaymentStatus, PassengerType } from '@prisma/client';
import { BookingRequest, Booking, PassengerInfo, SeatSelection } from '@flightbooker/shared';
import { logger } from '@/utils/logger';
import { createError } from '@/middleware/error';
import { v4 as uuidv4 } from 'uuid';
import { addMinutes } from 'date-fns';

interface BookingServiceDeps {
  prisma: PrismaClient;
  flightService?: any; // Will be injected
  redis?: any; // Will be injected
}

export class BookingService {
  private prisma: PrismaClient;
  private flightService: any;
  private redis: any;
  private readonly BOOKING_EXPIRY_MINUTES = 15;
  private readonly BOOKING_LOCK_PREFIX = 'booking_process:';

  constructor({ prisma, flightService, redis }: BookingServiceDeps) {
    this.prisma = prisma;
    this.flightService = flightService;
    this.redis = redis;
  }

  async createBooking(userId: string, bookingData: BookingRequest): Promise<Booking> {
    const { flightId, passengers, seatSelections, contactInfo, specialRequests } = bookingData;
    const bookingLockKey = `${this.BOOKING_LOCK_PREFIX}${userId}:${flightId}`;

    try {
      // 1. Acquire booking process lock to prevent double booking
      const lockAcquired = await this.redis?.set(bookingLockKey, userId, 'EX', 300, 'NX');
      if (!lockAcquired) {
        throw createError('Another booking is in progress for this flight', 429, 'BOOKING_IN_PROGRESS');
      }

      // 2. Lock seats if selected (extends our flight service seat locking)
      if (seatSelections && this.flightService) {
        const seatIds = seatSelections.map(s => s.seatId);
        const seatsLocked = await this.flightService.lockSeats(flightId, seatIds, userId, this.BOOKING_EXPIRY_MINUTES * 60);
        
        if (!seatsLocked) {
          await this.redis?.del(bookingLockKey);
          throw createError('Selected seats are no longer available', 400, 'SEATS_NOT_AVAILABLE');
        }
      }

      // Start transaction
      const result = await this.prisma.$transaction(async (tx) => {
        // 3. Verify flight exists and has availability
        const flight = await tx.flight.findUnique({
          where: { id: flightId },
          include: {
            airline: true,
            aircraft: true,
            departureAirport: true,
            arrivalAirport: true,
            flightSeats: {
              where: {
                id: { in: seatSelections?.map(s => s.seatId) || [] },
                isAvailable: true
              }
            }
          }
        });

        if (!flight) {
          throw createError('Flight not found', 404, 'FLIGHT_NOT_FOUND');
        }

        if (flight.status !== 'SCHEDULED') {
          throw createError('Flight is not available for booking', 400, 'FLIGHT_NOT_AVAILABLE');
        }

        // 4. Double-check seat availability
        if (seatSelections && seatSelections.length > 0) {
          if (flight.flightSeats.length !== seatSelections.length) {
            throw createError('Some selected seats are no longer available', 400, 'SEATS_NOT_AVAILABLE');
          }
        }

        // 5. Calculate total amount with dynamic pricing
        let totalAmount = Number(flight.price) * passengers.length;
        
        // Apply dynamic pricing based on availability
        const availabilityRatio = flight.availableSeats / flight.totalSeats;
        if (availabilityRatio < 0.2) { // Less than 20% seats available
          totalAmount *= 1.15; // 15% surge pricing
        } else if (availabilityRatio < 0.5) { // Less than 50% seats available
          totalAmount *= 1.05; // 5% surge pricing
        }
        
        if (seatSelections) {
          for (const seatSelection of seatSelections) {
            const seat = flight.flightSeats.find(s => s.id === seatSelection.seatId);
            if (seat) {
              totalAmount += Number(seat.price);
            }
          }
        }

        // 6. Generate booking reference
        const bookingReference = await this.generateUniqueBookingReference();

        // 7. Create booking
        const booking = await tx.booking.create({
          data: {
            userId,
            flightId,
            bookingReference,
            status: BookingStatus.PENDING,
            totalAmount,
            currency: 'USD',
            paymentStatus: PaymentStatus.PENDING,
            contactEmail: contactInfo.email,
            contactPhone: contactInfo.phone
          }
        });

        // 8. Create passengers
        const createdPassengers = [];
        for (const passenger of passengers) {
          const createdPassenger = await tx.passenger.create({
            data: {
              bookingId: booking.id,
              type: passenger.type.toUpperCase() as PassengerType,
              title: passenger.title,
              firstName: passenger.firstName,
              lastName: passenger.lastName,
              dateOfBirth: new Date(passenger.dateOfBirth),
              gender: passenger.gender,
              passportNumber: passenger.passportNumber,
              passportExpiry: passenger.passportExpiry ? new Date(passenger.passportExpiry) : null,
              nationality: passenger.nationality,
              specialRequests: passenger.specialRequests
            }
          });
          createdPassengers.push(createdPassenger);
        }

        // 9. Handle seat selections
        if (seatSelections && seatSelections.length > 0) {
          for (let i = 0; i < seatSelections.length; i++) {
            const seatSelection = seatSelections[i];
            const passenger = createdPassengers[i];
            const seat = flight.flightSeats.find(s => s.id === seatSelection.seatId);

            if (seat && passenger) {
              // Create booking seat
              await tx.bookingSeat.create({
                data: {
                  bookingId: booking.id,
                  passengerId: passenger.id,
                  flightSeatId: seat.id,
                  price: seat.price
                }
              });

              // Mark seat as unavailable
              await tx.flightSeat.update({
                where: { id: seat.id },
                data: { isAvailable: false }
              });
            }
          }
        }

        // 10. Update flight available seats
        await tx.flight.update({
          where: { id: flightId },
          data: {
            availableSeats: {
              decrement: passengers.length
            }
          }
        });

        // 11. Set booking expiry (auto-cancel if not paid within time limit)
        this.scheduleBookingExpiry(booking.id);

        return booking;
      });

      // 12. Release booking process lock
      await this.redis?.del(bookingLockKey);

      // 13. Get complete booking data
      const completeBooking = await this.getBookingById(result.id, userId);
      
      logger.info(`Booking created: ${result.bookingReference} for user ${userId}`);
      
      return completeBooking;
    } catch (error) {
      // Release locks on error
      await this.redis?.del(bookingLockKey);
      if (seatSelections && this.flightService) {
        const seatIds = seatSelections.map(s => s.seatId);
        await this.flightService.releaseSeats(seatIds, userId);
      }
      
      if (error.code) throw error;
      logger.error('Create booking error:', error);
      throw createError('Failed to create booking', 500, 'BOOKING_CREATION_ERROR');
    }
  }

  async getBookingById(bookingId: string, userId: string): Promise<Booking> {
    try {
      const booking = await this.prisma.booking.findFirst({
        where: {
          id: bookingId,
          userId
        },
        include: {
          flight: {
            include: {
              airline: true,
              aircraft: true,
              departureAirport: true,
              arrivalAirport: true
            }
          },
          passengers: true,
          seats: {
            include: {
              flightSeat: true,
              passenger: true
            }
          },
          payments: {
            orderBy: { createdAt: 'desc' }
          }
        }
      });

      if (!booking) {
        throw createError('Booking not found', 404, 'BOOKING_NOT_FOUND');
      }

      return this.transformBookingToApiFormat(booking);
    } catch (error) {
      if (error.code === 'BOOKING_NOT_FOUND') throw error;
      logger.error('Get booking error:', error);
      throw createError('Failed to get booking', 500, 'BOOKING_FETCH_ERROR');
    }
  }

  async getUserBookings(userId: string, page: number = 1, limit: number = 10) {
    try {
      const skip = (page - 1) * limit;
      
      const [bookings, totalCount] = await Promise.all([
        this.prisma.booking.findMany({
          where: { userId },
          include: {
            flight: {
              include: {
                airline: true,
                departureAirport: true,
                arrivalAirport: true
              }
            },
            passengers: true
          },
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit
        }),
        this.prisma.booking.count({ where: { userId } })
      ]);

      const transformedBookings = bookings.map(booking => this.transformBookingToApiFormat(booking));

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
      logger.error('Get user bookings error:', error);
      throw createError('Failed to get bookings', 500, 'BOOKINGS_FETCH_ERROR');
    }
  }

  async cancelBooking(bookingId: string, userId: string, reason?: string): Promise<void> {
    try {
      await this.prisma.$transaction(async (tx) => {
        // 1. Get booking
        const booking = await tx.booking.findFirst({
          where: {
            id: bookingId,
            userId
          },
          include: {
            flight: true,
            seats: {
              include: {
                flightSeat: true
              }
            },
            passengers: true
          }
        });

        if (!booking) {
          throw createError('Booking not found', 404, 'BOOKING_NOT_FOUND');
        }

        if (booking.status === BookingStatus.CANCELLED) {
          throw createError('Booking is already cancelled', 400, 'BOOKING_ALREADY_CANCELLED');
        }

        if (booking.status === BookingStatus.COMPLETED) {
          // Check if flight is in the past
          const now = new Date();
          const flightTime = new Date(booking.flight.departureTime);
          
          if (flightTime <= now) {
            throw createError('Cannot cancel completed flights that have already departed', 400, 'FLIGHT_ALREADY_DEPARTED');
          }
        }

        // 2. Update booking status
        await tx.booking.update({
          where: { id: bookingId },
          data: {
            status: BookingStatus.CANCELLED,
            paymentStatus: PaymentStatus.REFUNDED // Assuming automatic refund
          }
        });

        // 3. Release seats
        for (const seat of booking.seats) {
          await tx.flightSeat.update({
            where: { id: seat.flightSeatId },
            data: { isAvailable: true }
          });
        }

        // 4. Update flight available seats
        await tx.flight.update({
          where: { id: booking.flightId },
          data: {
            availableSeats: {
              increment: booking.passengers.length
            }
          }
        });

        // 5. Create modification record
        await tx.bookingModification.create({
          data: {
            bookingId,
            type: 'cancellation',
            reason: reason || 'User cancellation',
            oldValues: { status: booking.status },
            newValues: { status: 'CANCELLED' },
            status: 'completed',
            processedAt: new Date()
          }
        });
      });

      logger.info(`Booking cancelled: ${bookingId} by user ${userId}`);
    } catch (error) {
      if (error.code) throw error;
      logger.error('Cancel booking error:', error);
      throw createError('Failed to cancel booking', 500, 'BOOKING_CANCELLATION_ERROR');
    }
  }

  async updateBookingStatus(bookingId: string, status: BookingStatus, paymentStatus?: PaymentStatus) {
    try {
      const updateData: any = { status };
      if (paymentStatus) {
        updateData.paymentStatus = paymentStatus;
      }

      const booking = await this.prisma.booking.update({
        where: { id: bookingId },
        data: updateData
      });

      // Cancel expiry if payment completed
      if (paymentStatus === PaymentStatus.COMPLETED) {
        await this.cancelBookingExpiry(bookingId);
      }

      logger.info(`Booking status updated: ${bookingId} -> ${status}`);
      return booking;
    } catch (error) {
      logger.error('Update booking status error:', error);
      throw createError('Failed to update booking status', 500, 'BOOKING_UPDATE_ERROR');
    }
  }

  async getBookingByReference(bookingReference: string) {
    try {
      const booking = await this.prisma.booking.findUnique({
        where: { bookingReference },
        include: {
          flight: {
            include: {
              airline: true,
              aircraft: true,
              departureAirport: true,
              arrivalAirport: true
            }
          },
          passengers: true,
          seats: {
            include: {
              flightSeat: true,
              passenger: true
            }
          },
          user: {
            select: {
              firstName: true,
              lastName: true,
              email: true
            }
          }
        }
      });

      if (!booking) {
        throw createError('Booking not found', 404, 'BOOKING_NOT_FOUND');
      }

      return this.transformBookingToApiFormat(booking);
    } catch (error) {
      if (error.code === 'BOOKING_NOT_FOUND') throw error;
      logger.error('Get booking by reference error:', error);
      throw createError('Failed to get booking', 500, 'BOOKING_FETCH_ERROR');
    }
  }

  private async generateUniqueBookingReference(): Promise<string> {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    let attempts = 0;
    const maxAttempts = 10;
    
    while (attempts < maxAttempts) {
      let result = '';
      for (let i = 0; i < 6; i++) {
        result += chars.charAt(Math.floor(Math.random() * chars.length));
      }
      
      // Check if reference already exists
      const existing = await this.prisma.booking.findUnique({
        where: { bookingReference: result }
      });
      
      if (!existing) {
        return result;
      }
      
      attempts++;
    }
    
    // Fallback with timestamp if all attempts failed
    const timestamp = Date.now().toString(36).toUpperCase();
    return timestamp.slice(-6);
  }

  private scheduleBookingExpiry(bookingId: string) {
    // In a real application, you would use a job queue like Bull or Agenda
    // For now, we'll use a simple timeout with Redis-based job tracking
    const expiryKey = `booking_expiry:${bookingId}`;
    
    // Store expiry job in Redis for tracking
    this.redis?.setex(expiryKey, this.BOOKING_EXPIRY_MINUTES * 60, JSON.stringify({
      bookingId,
      scheduledAt: new Date().toISOString(),
      action: 'auto_cancel'
    }));
    
    setTimeout(async () => {
      try {
        // Check if expiry job still exists (might be cancelled if payment completed)
        const expiryJob = await this.redis?.get(expiryKey);
        if (!expiryJob) {
          logger.info(`Booking expiry cancelled (payment completed): ${bookingId}`);
          return;
        }
        
        const booking = await this.prisma.booking.findUnique({
          where: { id: bookingId }
        });

        if (booking && booking.status === BookingStatus.PENDING && booking.paymentStatus === PaymentStatus.PENDING) {
          await this.cancelBooking(bookingId, booking.userId, 'Booking expired - payment not completed');
          logger.info(`Booking expired and cancelled: ${bookingId}`);
        }
        
        await this.redis?.del(expiryKey);
      } catch (error) {
        logger.error(`Failed to expire booking ${bookingId}:`, error);
      }
    }, this.BOOKING_EXPIRY_MINUTES * 60 * 1000);
  }

  // Cancel booking expiry (called when payment is completed)
  async cancelBookingExpiry(bookingId: string): Promise<void> {
    const expiryKey = `booking_expiry:${bookingId}`;
    await this.redis?.del(expiryKey);
    logger.info(`Booking expiry cancelled: ${bookingId}`);
  }

  // Enhanced booking search and filtering
  async searchBookings(userId: string, filters: {
    status?: string[];
    dateRange?: { start: string; end: string };
    flightNumber?: string;
    destination?: string;
    minAmount?: number;
    maxAmount?: number;
  }, page: number = 1, limit: number = 10) {
    try {
      const where: any = { userId };
      
      if (filters.status?.length) {
        where.status = { in: filters.status.map(s => s.toUpperCase()) };
      }
      
      if (filters.dateRange) {
        where.createdAt = {
          gte: new Date(filters.dateRange.start),
          lte: new Date(filters.dateRange.end)
        };
      }
      
      if (filters.flightNumber) {
        where.flight = {
          flightNumber: { contains: filters.flightNumber, mode: 'insensitive' }
        };
      }
      
      if (filters.destination) {
        where.flight = {
          ...where.flight,
          arrivalAirport: {
            OR: [
              { code: { contains: filters.destination, mode: 'insensitive' } },
              { city: { contains: filters.destination, mode: 'insensitive' } },
              { name: { contains: filters.destination, mode: 'insensitive' } }
            ]
          }
        };
      }
      
      if (filters.minAmount !== undefined || filters.maxAmount !== undefined) {
        where.totalAmount = {};
        if (filters.minAmount !== undefined) where.totalAmount.gte = filters.minAmount;
        if (filters.maxAmount !== undefined) where.totalAmount.lte = filters.maxAmount;
      }
      
      const skip = (page - 1) * limit;
      
      const [bookings, totalCount] = await Promise.all([
        this.prisma.booking.findMany({
          where,
          include: {
            flight: {
              include: {
                airline: true,
                departureAirport: true,
                arrivalAirport: true
              }
            },
            passengers: true
          },
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit
        }),
        this.prisma.booking.count({ where })
      ]);

      const transformedBookings = bookings.map(booking => this.transformBookingToApiFormat(booking));

      return {
        bookings: transformedBookings,
        pagination: {
          page,
          limit,
          total: totalCount,
          totalPages: Math.ceil(totalCount / limit)
        },
        filters: {
          applied: filters,
          available: await this.getAvailableFilters(userId)
        }
      };
    } catch (error) {
      logger.error('Search bookings error:', error);
      throw createError('Failed to search bookings', 500, 'BOOKING_SEARCH_ERROR');
    }
  }

  // Get available filter options for user's bookings
  private async getAvailableFilters(userId: string) {
    try {
      const [statusStats, destinations, airlines, priceRange] = await Promise.all([
        this.prisma.booking.groupBy({
          by: ['status'],
          where: { userId },
          _count: { status: true }
        }),
        this.prisma.booking.findMany({
          where: { userId },
          select: {
            flight: {
              select: {
                arrivalAirport: {
                  select: { code: true, city: true, name: true }
                }
              }
            }
          },
          distinct: ['flightId']
        }),
        this.prisma.booking.findMany({
          where: { userId },
          select: {
            flight: {
              select: {
                airline: {
                  select: { code: true, name: true }
                }
              }
            }
          },
          distinct: ['flightId']
        }),
        this.prisma.booking.aggregate({
          where: { userId },
          _min: { totalAmount: true },
          _max: { totalAmount: true }
        })
      ]);

      return {
        statuses: statusStats.map(s => ({
          status: s.status.toLowerCase(),
          count: s._count.status
        })),
        destinations: [...new Set(destinations.map(b => b.flight.arrivalAirport))],
        airlines: [...new Set(airlines.map(b => b.flight.airline))],
        priceRange: {
          min: Number(priceRange._min.totalAmount || 0),
          max: Number(priceRange._max.totalAmount || 0)
        }
      };
    } catch (error) {
      logger.error('Get available filters error:', error);
      return {};
    }
  }

  // Booking analytics for user dashboard
  async getBookingAnalytics(userId: string, days: number = 90) {
    try {
      const since = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
      
      const [bookingTrends, spendingByMonth, destinationStats, statusDistribution] = await Promise.all([
        this.prisma.booking.groupBy({
          by: ['createdAt'],
          where: {
            userId,
            createdAt: { gte: since }
          },
          _count: { id: true },
          _sum: { totalAmount: true }
        }),
        this.prisma.$queryRaw`
          SELECT 
            DATE_TRUNC('month', "createdAt") as month,
            COUNT(*) as bookings,
            SUM("totalAmount") as total_spent
          FROM bookings 
          WHERE "userId" = ${userId} AND "createdAt" >= ${since}
          GROUP BY DATE_TRUNC('month', "createdAt")
          ORDER BY month DESC
        `,
        this.prisma.booking.groupBy({
          by: ['flightId'],
          where: {
            userId,
            createdAt: { gte: since }
          },
          _count: { flightId: true }
        }),
        this.prisma.booking.groupBy({
          by: ['status'],
          where: {
            userId,
            createdAt: { gte: since }
          },
          _count: { status: true }
        })
      ]);

      return {
        bookingTrends: bookingTrends.map(trend => ({
          date: trend.createdAt,
          bookings: trend._count.id,
          amount: Number(trend._sum.totalAmount || 0)
        })),
        monthlySpending: spendingByMonth,
        topDestinations: destinationStats.slice(0, 5),
        statusDistribution: statusDistribution.reduce((acc, stat) => {
          acc[stat.status.toLowerCase()] = stat._count.status;
          return acc;
        }, {} as Record<string, number>),
        period: `${days} days`
      };
    } catch (error) {
      logger.error('Get booking analytics error:', error);
      throw createError('Failed to get booking analytics', 500, 'ANALYTICS_ERROR');
    }
  }

  private transformBookingToApiFormat(booking: any): Booking {
    return {
      id: booking.id,
      bookingReference: booking.bookingReference,
      status: booking.status.toLowerCase(),
      flight: {
        id: booking.flight.id,
        flightNumber: booking.flight.flightNumber,
        airline: {
          code: booking.flight.airline.code,
          name: booking.flight.airline.name,
          logo: booking.flight.airline.logo
        },
        aircraft: {
          model: booking.flight.aircraft.model,
          manufacturer: booking.flight.aircraft.manufacturer
        },
        departure: {
          airport: {
            code: booking.flight.departureAirport.code,
            name: booking.flight.departureAirport.name,
            city: booking.flight.departureAirport.city,
            country: booking.flight.departureAirport.country,
            timezone: booking.flight.departureAirport.timezone
          },
          time: booking.flight.departureTime.toISOString(),
          terminal: booking.flight.terminal,
          gate: booking.flight.gate
        },
        arrival: {
          airport: {
            code: booking.flight.arrivalAirport.code,
            name: booking.flight.arrivalAirport.name,
            city: booking.flight.arrivalAirport.city,
            country: booking.flight.arrivalAirport.country,
            timezone: booking.flight.arrivalAirport.timezone
          },
          time: booking.flight.arrivalTime.toISOString()
        },
        duration: booking.flight.duration,
        stops: 0,
        price: {
          amount: Number(booking.flight.price),
          currency: 'USD',
          breakdown: []
        },
        availableSeats: booking.flight.availableSeats,
        seatClasses: [],
        amenities: [],
        baggage: {
          carryOn: { included: true },
          checked: { included: 1 }
        },
        status: booking.flight.status.toLowerCase() as any
      },
      passengers: booking.passengers.map((p: any) => ({
        type: p.type.toLowerCase(),
        title: p.title,
        firstName: p.firstName,
        lastName: p.lastName,
        dateOfBirth: p.dateOfBirth.toISOString().split('T')[0],
        gender: p.gender,
        passportNumber: p.passportNumber,
        passportExpiry: p.passportExpiry?.toISOString().split('T')[0],
        nationality: p.nationality,
        specialRequests: p.specialRequests
      })),
      seats: booking.seats?.map((s: any) => ({
        passengerId: s.passengerId,
        seatNumber: s.flightSeat.seatNumber,
        class: s.flightSeat.class.toLowerCase().replace('_', '_'),
        price: Number(s.price)
      })) || [],
      totalAmount: Number(booking.totalAmount),
      currency: booking.currency,
      paymentStatus: booking.paymentStatus.toLowerCase(),
      contactInfo: {
        email: booking.contactEmail,
        phone: booking.contactPhone
      },
      createdAt: booking.createdAt.toISOString(),
      updatedAt: booking.updatedAt.toISOString()
    };
  }
}

export default BookingService;