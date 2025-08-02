import { Router } from 'express';
import { body, query } from 'express-validator';
import { authenticate, optionalAuth } from '@/middleware/auth';
import { validateRequest } from '@/middleware/validation';
import { bookingController } from '@/controllers/booking';

const router = Router();

// Create booking validation
const createBookingValidation = [
  body('flightId').notEmpty().withMessage('Flight ID is required'),
  body('passengers').isArray({ min: 1, max: 9 }).withMessage('1-9 passengers required'),
  body('passengers.*.type').isIn(['adult', 'child', 'infant']).withMessage('Valid passenger type required'),
  body('passengers.*.title').notEmpty().withMessage('Passenger title is required'),
  body('passengers.*.firstName').notEmpty().withMessage('Passenger first name is required'),
  body('passengers.*.lastName').notEmpty().withMessage('Passenger last name is required'),
  body('passengers.*.dateOfBirth').isISO8601().withMessage('Valid date of birth is required'),
  body('passengers.*.gender').isIn(['male', 'female', 'other']).withMessage('Valid gender is required'),
  body('passengers.*.nationality').notEmpty().withMessage('Passenger nationality is required'),
  body('contactInfo.email').isEmail().withMessage('Valid email is required'),
  body('contactInfo.phone').notEmpty().withMessage('Phone number is required'),
  body('seatSelections').optional().isArray().withMessage('Seat selections must be an array'),
  body('seatSelections.*.seatId').optional().notEmpty().withMessage('Seat ID is required'),
  body('seatSelections.*.passengerId').optional().notEmpty().withMessage('Passenger ID is required for seat selection'),
];

// Booking modification validation
const modifyBookingValidation = [
  body('type').isIn(['flight_change', 'seat_change', 'passenger_update']).withMessage('Valid modification type required'),
];

// Booking reference lookup validation
const bookingReferenceValidation = [
  query('email').optional().isEmail().withMessage('Valid email required for verification'),
];

// Booking search/filter validation
const bookingSearchValidation = [
  query('status').optional().isString().withMessage('Status must be a string'),
  query('startDate').optional().isISO8601().withMessage('Valid start date required'),
  query('endDate').optional().isISO8601().withMessage('Valid end date required'),
  query('flightNumber').optional().isString().withMessage('Flight number must be a string'),
  query('destination').optional().isString().withMessage('Destination must be a string'),
  query('minAmount').optional().isFloat({ min: 0 }).withMessage('Min amount must be positive'),
  query('maxAmount').optional().isFloat({ min: 0 }).withMessage('Max amount must be positive'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be positive'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be 1-100'),
];

// Booking validation
const bookingValidationCheck = [
  body('flightId').notEmpty().withMessage('Flight ID is required'),
  body('passengers').isArray({ min: 1 }).withMessage('Passengers array is required'),
  body('seatSelections').optional().isArray().withMessage('Seat selections must be an array'),
];

// Create booking
router.post('/', authenticate, createBookingValidation, validateRequest, bookingController.createBooking);

// Validate booking before creation
router.post('/validate', authenticate, bookingValidationCheck, validateRequest, bookingController.validateBooking);

// Get user bookings with search and filters
router.get('/', authenticate, bookingSearchValidation, validateRequest, bookingController.getUserBookings);

// Subscribe to real-time booking updates
router.get('/updates/stream', authenticate, bookingController.subscribeToBookingUpdates);

// Get booking statistics with analytics
router.get('/stats', authenticate, query('days').optional().isInt({ min: 1, max: 365 }).withMessage('Days must be 1-365'), validateRequest, bookingController.getBookingStats);

// Get booking by reference (public endpoint)
router.get('/reference/:reference', bookingReferenceValidation, validateRequest, bookingController.getBookingByReference);

// Get booking details
router.get('/:bookingId', authenticate, bookingController.getBookingDetails);

// Cancel booking
router.patch('/:bookingId/cancel', authenticate, bookingController.cancelBooking);

// Modify booking
router.patch('/:bookingId/modify', authenticate, modifyBookingValidation, validateRequest, bookingController.modifyBooking);

// Check-in
router.post('/:bookingId/checkin', authenticate, bookingController.checkIn);

// Get boarding pass
router.get('/:bookingId/boarding-pass', authenticate, bookingController.getBoardingPass);

export default router;