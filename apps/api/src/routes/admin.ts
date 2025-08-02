import { Router } from 'express';
import { body, query } from 'express-validator';
import { authenticate } from '@/middleware/auth';
import { validateRequest } from '@/middleware/validation';
import { adminController } from '@/controllers/admin';

const router = Router();

// Apply admin middleware to all routes
router.use(authenticate, adminController.requireAdmin);

// Flight status update validation
const updateFlightStatusValidation = [
  body('status').isIn(['SCHEDULED', 'DELAYED', 'CANCELLED', 'BOARDING', 'DEPARTED', 'ARRIVED']).withMessage('Invalid flight status'),
  body('gate').optional().isString().withMessage('Gate must be a string'),
  body('delay').optional().isInt({ min: 0 }).withMessage('Delay must be a positive number'),
];

// Booking status update validation
const updateBookingStatusValidation = [
  body('status').isIn(['PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED']).withMessage('Invalid booking status'),
];

// User suspension validation
const suspendUserValidation = [
  body('reason').notEmpty().withMessage('Suspension reason is required'),
];

// Pagination validation
const paginationValidation = [
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
];

// Analytics validation
const analyticsValidation = [
  query('startDate').optional().isISO8601().withMessage('Valid start date required'),
  query('endDate').optional().isISO8601().withMessage('Valid end date required'),
];

// Bulk flight creation validation
const createFlightsValidation = [
  body('flights').isArray({ min: 1 }).withMessage('Flights array is required'),
  body('flights.*.flightNumber').notEmpty().withMessage('Flight number is required'),
  body('flights.*.airlineId').notEmpty().withMessage('Airline ID is required'),
  body('flights.*.aircraftId').notEmpty().withMessage('Aircraft ID is required'),
  body('flights.*.departureAirportId').notEmpty().withMessage('Departure airport ID is required'),
  body('flights.*.arrivalAirportId').notEmpty().withMessage('Arrival airport ID is required'),
  body('flights.*.departureTime').isISO8601().withMessage('Valid departure time required'),
  body('flights.*.arrivalTime').isISO8601().withMessage('Valid arrival time required'),
  body('flights.*.duration').isInt({ min: 1 }).withMessage('Duration must be a positive integer'),
  body('flights.*.price').isFloat({ min: 0 }).withMessage('Price must be a positive number'),
  body('flights.*.availableSeats').isInt({ min: 0 }).withMessage('Available seats must be a non-negative integer'),
  body('flights.*.totalSeats').isInt({ min: 1 }).withMessage('Total seats must be a positive integer'),
];

// Export validation
const exportValidation = [
  query('type').isIn(['bookings', 'users', 'payments', 'analytics']).withMessage('Invalid export type'),
  query('format').optional().isIn(['json', 'csv']).withMessage('Format must be json or csv'),
  query('startDate').optional().isISO8601().withMessage('Valid start date required'),
  query('endDate').optional().isISO8601().withMessage('Valid end date required'),
];

// Bulk operations validation
const bulkPriceUpdateValidation = [
  body('updates').isArray({ min: 1 }).withMessage('Updates array is required'),
  body('updates.*.flightId').notEmpty().withMessage('Flight ID is required'),
  body('updates.*.price').isFloat({ min: 0 }).withMessage('Price must be a positive number'),
];

const bulkStatusUpdateValidation = [
  body('updates').isArray({ min: 1 }).withMessage('Updates array is required'),
  body('updates.*.flightId').notEmpty().withMessage('Flight ID is required'),
  body('updates.*.status').isIn(['SCHEDULED', 'DELAYED', 'CANCELLED', 'BOARDING', 'DEPARTED', 'ARRIVED']).withMessage('Invalid flight status'),
  body('updates.*.gate').optional().isString().withMessage('Gate must be a string'),
];

// Performance metrics validation
const performanceMetricsValidation = [
  query('hours').optional().isInt({ min: 1, max: 168 }).withMessage('Hours must be between 1 and 168'),
];

// Revenue analytics validation
const revenueAnalyticsValidation = [
  query('days').optional().isInt({ min: 1, max: 365 }).withMessage('Days must be between 1 and 365'),
];

// Dashboard and overview
router.get('/dashboard', adminController.getDashboardStats);
router.get('/dashboard/stream', adminController.streamDashboard);
router.get('/analytics', analyticsValidation, validateRequest, adminController.getAnalytics);
router.get('/analytics/performance', performanceMetricsValidation, validateRequest, adminController.getPerformanceMetrics);
router.get('/analytics/revenue', revenueAnalyticsValidation, validateRequest, adminController.getRevenueAnalytics);
router.get('/metrics/realtime', adminController.getRealtimeMetrics);
router.get('/system/health', adminController.getSystemHealth);

// User management
router.get('/users', paginationValidation, validateRequest, adminController.getUserManagement);
router.patch('/users/:userId/suspend', suspendUserValidation, validateRequest, adminController.suspendUser);

// Booking management
router.get('/bookings', paginationValidation, validateRequest, adminController.getBookingManagement);
router.patch('/bookings/:bookingId/status', updateBookingStatusValidation, validateRequest, adminController.updateBookingStatus);

// Flight management
router.get('/flights', paginationValidation, validateRequest, adminController.getFlightManagement);
router.patch('/flights/:flightId/status', updateFlightStatusValidation, validateRequest, adminController.updateFlightStatus);
router.post('/flights/bulk', createFlightsValidation, validateRequest, adminController.createFlights);
router.post('/flights/bulk/update-prices', bulkPriceUpdateValidation, validateRequest, adminController.bulkUpdateFlightPrices);
router.post('/flights/bulk/update-statuses', bulkStatusUpdateValidation, validateRequest, adminController.bulkUpdateFlightStatuses);

// Data export
router.get('/export', exportValidation, validateRequest, adminController.exportData);

export default router;