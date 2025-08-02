import { Router } from 'express';
import { body, query } from 'express-validator';
import { authenticate } from '@/middleware/auth';
import { validateRequest } from '@/middleware/validation';
import { userController } from '@/controllers/user';

const router = Router();

// Profile update validation
const updateProfileValidation = [
  body('passportNumber').optional().isString().withMessage('Passport number must be a string'),
  body('passportExpiry').optional().isISO8601().withMessage('Valid passport expiry date required'),
  body('nationality').optional().isString().withMessage('Nationality must be a string'),
  body('frequentFlyerNumber').optional().isString().withMessage('Frequent flyer number must be a string'),
];

// Preferences update validation
const updatePreferencesValidation = [
  body('seatPreference').optional().isIn(['window', 'aisle', 'middle']).withMessage('Invalid seat preference'),
  body('mealPreference').optional().isString().withMessage('Meal preference must be a string'),
  body('classPreference').optional().isIn(['economy', 'premium_economy', 'business', 'first']).withMessage('Invalid class preference'),
  body('emailNotifications').optional().isBoolean().withMessage('Email notifications must be boolean'),
  body('smsNotifications').optional().isBoolean().withMessage('SMS notifications must be boolean'),
];

// Delete account validation
const deleteAccountValidation = [
  body('password').notEmpty().withMessage('Password is required to delete account'),
];

// Pagination validation
const paginationValidation = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
];

// User profile endpoints
router.get('/profile', authenticate, userController.getUserProfile);
router.patch('/profile', authenticate, updateProfileValidation, validateRequest, userController.updateProfile);
router.patch('/preferences', authenticate, updatePreferencesValidation, validateRequest, userController.updatePreferences);

// Avatar upload
router.post('/avatar', authenticate, ...userController.uploadAvatar);

// User statistics and history
router.get('/stats', authenticate, userController.getUserStats);
router.get('/travel-history', authenticate, paginationValidation, validateRequest, userController.getTravelHistory);
router.get('/search-history', authenticate, userController.getSearchHistory);
router.delete('/search-history', authenticate, userController.clearSearchHistory);

// Notifications
router.get('/notifications', authenticate, paginationValidation, validateRequest, userController.getNotifications);
router.patch('/notifications/:notificationId/read', authenticate, userController.markNotificationRead);

// Account management
router.delete('/account', authenticate, deleteAccountValidation, validateRequest, userController.deleteAccount);
router.get('/export', authenticate, userController.exportUserData);

export default router;