import { PrismaClient } from '@prisma/client';
import { User, UserProfile, UserPreferences } from '@flightbooker/shared';
import { logger } from '@/utils/logger';
import { createError } from '@/middleware/error';
import bcrypt from 'bcryptjs';

interface UserServiceDeps {
  prisma: PrismaClient;
}

export class UserService {
  private prisma: PrismaClient;

  constructor({ prisma }: UserServiceDeps) {
    this.prisma = prisma;
  }

  async updateProfile(userId: string, profileData: Partial<UserProfile>): Promise<User> {
    try {
      const user = await this.prisma.user.update({
        where: { id: userId },
        data: {
          profile: {
            upsert: {
              create: profileData,
              update: profileData
            }
          }
        },
        include: {
          profile: true,
          preferences: true
        }
      });

      logger.info(`User profile updated: ${userId}`);
      return this.transformUserToApiFormat(user);
    } catch (error) {
      logger.error('Update profile error:', error);
      throw createError('Failed to update profile', 500, 'PROFILE_UPDATE_ERROR');
    }
  }

  async updatePreferences(userId: string, preferences: Partial<UserPreferences>): Promise<User> {
    try {
      const user = await this.prisma.user.update({
        where: { id: userId },
        data: {
          preferences: {
            upsert: {
              create: preferences,
              update: preferences
            }
          }
        },
        include: {
          profile: true,
          preferences: true
        }
      });

      logger.info(`User preferences updated: ${userId}`);
      return this.transformUserToApiFormat(user);
    } catch (error) {
      logger.error('Update preferences error:', error);
      throw createError('Failed to update preferences', 500, 'PREFERENCES_UPDATE_ERROR');
    }
  }

  async uploadAvatar(userId: string, avatarUrl: string): Promise<User> {
    try {
      const user = await this.prisma.user.update({
        where: { id: userId },
        data: {
          profile: {
            upsert: {
              create: { avatar: avatarUrl },
              update: { avatar: avatarUrl }
            }
          }
        },
        include: {
          profile: true,
          preferences: true
        }
      });

      logger.info(`Avatar updated for user: ${userId}`);
      return this.transformUserToApiFormat(user);
    } catch (error) {
      logger.error('Upload avatar error:', error);
      throw createError('Failed to upload avatar', 500, 'AVATAR_UPLOAD_ERROR');
    }
  }

  async deleteAccount(userId: string, password: string): Promise<void> {
    try {
      // Verify password
      const user = await this.prisma.user.findUnique({
        where: { id: userId }
      });

      if (!user) {
        throw createError('User not found', 404, 'USER_NOT_FOUND');
      }

      const isPasswordValid = await bcrypt.compare(password, user.password);
      if (!isPasswordValid) {
        throw createError('Invalid password', 400, 'INVALID_PASSWORD');
      }

      // Check for active bookings
      const activeBookings = await this.prisma.booking.count({
        where: {
          userId,
          status: 'CONFIRMED',
          flight: {
            departureTime: {
              gte: new Date()
            }
          }
        }
      });

      if (activeBookings > 0) {
        throw createError(
          'Cannot delete account with active bookings. Please cancel or complete your trips first.',
          400,
          'ACTIVE_BOOKINGS_EXIST'
        );
      }

      // Soft delete or anonymize user data
      await this.prisma.user.update({
        where: { id: userId },
        data: {
          email: `deleted_${userId}@deleted.local`,
          firstName: 'Deleted',
          lastName: 'User',
          phone: null,
          isVerified: false,
          profile: {
            update: {
              avatar: null,
              passportNumber: null,
              passportExpiry: null,
              nationality: null,
              frequentFlyerNumber: null,
              emergencyContact: null,
              travelPreferences: null
            }
          }
        }
      });

      // Delete sensitive data
      await this.prisma.session.deleteMany({ where: { userId } });
      await this.prisma.paymentMethod.deleteMany({ where: { userId } });

      logger.info(`Account deleted for user: ${userId}`);
    } catch (error) {
      if (error.code) throw error;
      logger.error('Delete account error:', error);
      throw createError('Failed to delete account', 500, 'ACCOUNT_DELETE_ERROR');
    }
  }

  async getUserStats(userId: string) {
    try {
      const [totalBookings, totalSpent, milesFlown, favoriteDestination] = await Promise.all([
        // Total bookings
        this.prisma.booking.count({ where: { userId } }),
        
        // Total spent
        this.prisma.booking.aggregate({
          where: {
            userId,
            paymentStatus: 'COMPLETED'
          },
          _sum: { totalAmount: true }
        }),
        
        // Approximate miles flown (simplified calculation)
        this.prisma.booking.aggregate({
          where: {
            userId,
            status: 'COMPLETED'
          },
          _sum: {
            flight: {
              duration: true // Using duration as proxy for distance
            }
          }
        }),
        
        // Most frequent destination
        this.prisma.booking.groupBy({
          by: ['flightId'],
          where: { userId },
          _count: { flightId: true },
          orderBy: { _count: { flightId: 'desc' } },
          take: 1
        })
      ]);

      // Get destination details
      let favoriteDestinationInfo = null;
      if (favoriteDestination.length > 0) {
        const flight = await this.prisma.flight.findUnique({
          where: { id: favoriteDestination[0].flightId },
          include: { arrivalAirport: true }
        });
        
        if (flight) {
          favoriteDestinationInfo = {
            city: flight.arrivalAirport.city,
            country: flight.arrivalAirport.country,
            visits: favoriteDestination[0]._count.flightId
          };
        }
      }

      return {
        totalBookings,
        totalSpent: Number(totalSpent._sum.totalAmount || 0),
        approximateMilesFlown: Math.round((milesFlown._sum?.flight?.duration || 0) * 8), // Rough estimate
        favoriteDestination: favoriteDestinationInfo,
        memberSince: (await this.prisma.user.findUnique({ where: { id: userId } }))?.createdAt?.toISOString()
      };
    } catch (error) {
      logger.error('Get user stats error:', error);
      throw createError('Failed to get user statistics', 500, 'USER_STATS_ERROR');
    }
  }

  async getTravelHistory(userId: string, page: number = 1, limit: number = 10) {
    try {
      const skip = (page - 1) * limit;
      
      const [bookings, totalCount] = await Promise.all([
        this.prisma.booking.findMany({
          where: {
            userId,
            status: { in: ['CONFIRMED', 'COMPLETED'] }
          },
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
        this.prisma.booking.count({
          where: {
            userId,
            status: { in: ['CONFIRMED', 'COMPLETED'] }
          }
        })
      ]);

      const travelHistory = bookings.map(booking => ({
        bookingReference: booking.bookingReference,
        flightNumber: booking.flight.flightNumber,
        airline: booking.flight.airline.name,
        route: {
          from: {
            code: booking.flight.departureAirport.code,
            city: booking.flight.departureAirport.city,
            country: booking.flight.departureAirport.country
          },
          to: {
            code: booking.flight.arrivalAirport.code,
            city: booking.flight.arrivalAirport.city,
            country: booking.flight.arrivalAirport.country
          }
        },
        departureTime: booking.flight.departureTime.toISOString(),
        arrivalTime: booking.flight.arrivalTime.toISOString(),
        passengers: booking.passengers.length,
        totalAmount: Number(booking.totalAmount),
        status: booking.status.toLowerCase(),
        bookingDate: booking.createdAt.toISOString()
      }));

      return {
        travelHistory,
        pagination: {
          page,
          limit,
          total: totalCount,
          totalPages: Math.ceil(totalCount / limit)
        }
      };
    } catch (error) {
      logger.error('Get travel history error:', error);
      throw createError('Failed to get travel history', 500, 'TRAVEL_HISTORY_ERROR');
    }
  }

  async getSearchHistory(userId: string, limit: number = 20) {
    try {
      const searches = await this.prisma.searchHistory.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: limit
      });

      return searches.map(search => ({
        id: search.id,
        origin: search.origin,
        destination: search.destination,
        departureDate: search.departureDate.toISOString().split('T')[0],
        returnDate: search.returnDate?.toISOString().split('T')[0],
        passengers: search.passengers,
        class: search.class,
        searchDate: search.createdAt.toISOString()
      }));
    } catch (error) {
      logger.error('Get search history error:', error);
      throw createError('Failed to get search history', 500, 'SEARCH_HISTORY_ERROR');
    }
  }

  async clearSearchHistory(userId: string): Promise<void> {
    try {
      await this.prisma.searchHistory.deleteMany({
        where: { userId }
      });
      
      logger.info(`Search history cleared for user: ${userId}`);
    } catch (error) {
      logger.error('Clear search history error:', error);
      throw createError('Failed to clear search history', 500, 'CLEAR_HISTORY_ERROR');
    }
  }

  private transformUserToApiFormat(user: any): User {
    const { password, stripeCustomerId, ...userWithoutSensitiveData } = user;
    
    return {
      ...userWithoutSensitiveData,
      role: user.role.toLowerCase(),
      dateOfBirth: user.dateOfBirth?.toISOString().split('T')[0],
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
      profile: user.profile ? {
        ...user.profile,
        passportExpiry: user.profile.passportExpiry?.toISOString().split('T')[0]
      } : undefined
    };
  }
}

export default UserService;