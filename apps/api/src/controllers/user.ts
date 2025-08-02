import { Request, Response } from 'express';
import { User, UserProfile, UserPreferences, ApiResponse } from '@flightbooker/shared';
import { asyncHandler } from '@/middleware/error';
import { UserService } from '@/services/user';
import { logger } from '@/utils/logger';
import { prisma } from '@/server';
import multer from 'multer';
import sharp from 'sharp';
import path from 'path';
import { v4 as uuidv4 } from 'uuid';

interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: string;
  };
}

// Initialize user service
const userService = new UserService({ prisma });

// Configure multer for file uploads
const storage = multer.memoryStorage();
const upload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/jpg'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Only JPEG, PNG and JPG are allowed.'));
    }
  },
});

// Get user profile
const getUserProfile = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse<User>>) => {
    const userId = req.user!.id;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        profile: true,
        preferences: true
      }
    });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Remove sensitive data
    const { password, stripeCustomerId, ...userWithoutPassword } = user;
    
    const transformedUser: User = {
      ...userWithoutPassword,
      role: user.role.toLowerCase() as any,
      dateOfBirth: user.dateOfBirth?.toISOString().split('T')[0],
      createdAt: user.createdAt.toISOString(),
      updatedAt: user.updatedAt.toISOString(),
      profile: user.profile ? {
        ...user.profile,
        passportExpiry: user.profile.passportExpiry?.toISOString().split('T')[0]
      } : undefined
    };

    res.json({
      success: true,
      data: transformedUser
    });
  }
);

// Update user profile
const updateProfile = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse<User>>) => {
    const userId = req.user!.id;
    const profileData = req.body;

    const user = await userService.updateProfile(userId, profileData);

    logger.info(`Profile updated for user: ${userId}`);

    res.json({
      success: true,
      data: user,
      message: 'Profile updated successfully'
    });
  }
);

// Update user preferences
const updatePreferences = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse<User>>) => {
    const userId = req.user!.id;
    const preferences = req.body;

    const user = await userService.updatePreferences(userId, preferences);

    logger.info(`Preferences updated for user: ${userId}`);

    res.json({
      success: true,
      data: user,
      message: 'Preferences updated successfully'
    });
  }
);

// Upload avatar
const uploadAvatar = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse<User>>) => {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'No file uploaded'
      });
    }

    const userId = req.user!.id;
    
    try {
      // Process image with Sharp
      const processedImage = await sharp(req.file.buffer)
        .resize(200, 200, {
          fit: 'cover',
          position: 'center'
        })
        .jpeg({ quality: 90 })
        .toBuffer();

      // In a real application, you would upload to S3, Cloudinary, etc.
      // For now, we'll simulate saving the file and return a mock URL
      const filename = `avatar_${userId}_${uuidv4()}.jpg`;
      const avatarUrl = `/uploads/avatars/${filename}`;
      
      // TODO: Implement actual file storage
      // await uploadToStorage(processedImage, filename);
      
      const user = await userService.uploadAvatar(userId, avatarUrl);

      logger.info(`Avatar uploaded for user: ${userId}`);

      res.json({
        success: true,
        data: user,
        message: 'Avatar uploaded successfully'
      });
    } catch (error) {
      logger.error('Avatar upload error:', error);
      res.status(500).json({
        success: false,
        message: 'Failed to process avatar image'
      });
    }
  }
);

// Delete account
const deleteAccount = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    const userId = req.user!.id;
    const { password } = req.body;

    await userService.deleteAccount(userId, password);

    logger.info(`Account deleted for user: ${userId}`);

    res.json({
      success: true,
      message: 'Account deleted successfully. We\'re sorry to see you go!'
    });
  }
);

// Get user statistics
const getUserStats = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse<any>>) => {
    const userId = req.user!.id;

    const stats = await userService.getUserStats(userId);

    res.json({
      success: true,
      data: stats
    });
  }
);

// Get travel history
const getTravelHistory = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse<any>>) => {
    const userId = req.user!.id;
    const { page = 1, limit = 10 } = req.query;

    const result = await userService.getTravelHistory(
      userId,
      parseInt(page as string, 10),
      parseInt(limit as string, 10)
    );

    res.json({
      success: true,
      data: result.travelHistory,
      meta: {
        pagination: result.pagination
      }
    });
  }
);

// Get search history
const getSearchHistory = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse<any[]>>) => {
    const userId = req.user!.id;
    const { limit = 20 } = req.query;

    const searches = await userService.getSearchHistory(
      userId,
      parseInt(limit as string, 10)
    );

    res.json({
      success: true,
      data: searches
    });
  }
);

// Clear search history
const clearSearchHistory = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    const userId = req.user!.id;

    await userService.clearSearchHistory(userId);

    logger.info(`Search history cleared for user: ${userId}`);

    res.json({
      success: true,
      message: 'Search history cleared successfully'
    });
  }
);

// Get user notifications
const getNotifications = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse<any[]>>) => {
    const userId = req.user!.id;
    const { page = 1, limit = 20, unreadOnly } = req.query;

    // TODO: Implement notifications system
    // This would typically fetch from a notifications table
    const mockNotifications = [
      {
        id: '1',
        type: 'booking_confirmed',
        title: 'Booking Confirmed',
        message: 'Your flight booking has been confirmed.',
        isRead: false,
        createdAt: new Date().toISOString()
      },
      {
        id: '2',
        type: 'price_alert',
        title: 'Price Drop Alert',
        message: 'Price dropped for your tracked flight NYC to LAX.',
        isRead: true,
        createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
      }
    ];

    const filteredNotifications = unreadOnly === 'true' 
      ? mockNotifications.filter(n => !n.isRead)
      : mockNotifications;

    res.json({
      success: true,
      data: filteredNotifications,
      message: 'Notifications system will be implemented in future updates'
    });
  }
);

// Mark notification as read
const markNotificationRead = asyncHandler(
  async (req: AuthenticatedRequest, res: Response<ApiResponse>) => {
    const { notificationId } = req.params;
    const userId = req.user!.id;

    // TODO: Implement notification read marking
    logger.info(`Notification ${notificationId} marked as read for user ${userId}`);

    res.json({
      success: true,
      message: 'Notification marked as read'
    });
  }
);

// Export data (GDPR compliance)
const exportUserData = asyncHandler(
  async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.user!.id;

    // Get all user data
    const userData = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        profile: true,
        preferences: true,
        bookings: {
          include: {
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
        },
        paymentMethods: true,
        sessions: true
      }
    });

    if (!userData) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Remove sensitive data from export
    const { password, stripeCustomerId, ...exportData } = userData;
    
    // Set response headers for download
    res.setHeader('Content-Type', 'application/json');
    res.setHeader('Content-Disposition', `attachment; filename="flightbooker_data_${userId}.json"`);
    
    logger.info(`Data export requested for user: ${userId}`);
    
    res.json({
      exportedAt: new Date().toISOString(),
      user: exportData
    });
  }
);

export const userController = {
  getUserProfile,
  updateProfile,
  updatePreferences,
  uploadAvatar: [upload.single('avatar'), uploadAvatar],
  deleteAccount,
  getUserStats,
  getTravelHistory,
  getSearchHistory,
  clearSearchHistory,
  getNotifications,
  markNotificationRead,
  exportUserData
};