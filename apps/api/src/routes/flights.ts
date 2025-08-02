import { Router } from 'express';
import { query, body } from 'express-validator';
import { validateRequest } from '@/middleware/validation';
import { optionalAuth, authenticate } from '@/middleware/auth';
import { flightController } from '@/controllers/flight';

const router = Router();

// Search validation
const searchValidation = [
  query('origin').notEmpty().withMessage('Origin is required'),
  query('destination').notEmpty().withMessage('Destination is required'),
  query('departureDate').isISO8601().withMessage('Valid departure date is required'),
  query('returnDate').optional().isISO8601().withMessage('Valid return date is required'),
  query('adults').optional().isInt({ min: 1, max: 9 }).withMessage('Adults must be between 1 and 9'),
  query('children').optional().isInt({ min: 0, max: 9 }).withMessage('Children must be between 0 and 9'),
  query('infants').optional().isInt({ min: 0, max: 9 }).withMessage('Infants must be between 0 and 9'),
  query('class').optional().isIn(['economy', 'premium_economy', 'business', 'first']).withMessage('Invalid class'),
  query('page').optional().isInt({ min: 1 }).withMessage('Page must be a positive integer'),
  query('limit').optional().isInt({ min: 1, max: 100 }).withMessage('Limit must be between 1 and 100'),
];

// Price tracking validation
const priceTrackingValidation = [
  body('targetPrice').isFloat({ min: 0 }).withMessage('Target price must be a positive number'),
  body('email').optional().isEmail().withMessage('Valid email is required for notifications'),
];

// Live search validation
const liveSearchValidation = [
  body('origin').notEmpty().withMessage('Origin is required'),
  body('destination').notEmpty().withMessage('Destination is required'),
  body('departureDate').isISO8601().withMessage('Valid departure date is required'),
  body('passengers.adults').isInt({ min: 1, max: 9 }).withMessage('Adults must be between 1 and 9'),
  body('passengers.children').optional().isInt({ min: 0, max: 9 }).withMessage('Children must be between 0 and 9'),
  body('passengers.infants').optional().isInt({ min: 0, max: 9 }).withMessage('Infants must be between 0 and 9'),
];

// Seat locking validation
const seatLockingValidation = [
  body('seatIds').isArray({ min: 1 }).withMessage('At least one seat ID is required'),
  body('seatIds.*').isString().withMessage('Seat IDs must be strings'),
  body('ttlSeconds').optional().isInt({ min: 60, max: 3600 }).withMessage('TTL must be between 60 and 3600 seconds'),
];

// Advanced search validation
const advancedSearchValidation = [
  body('origin').notEmpty().withMessage('Origin is required'),
  body('destination').notEmpty().withMessage('Destination is required'),
  body('departureDate').isISO8601().withMessage('Valid departure date is required'),
  body('passengers.adults').isInt({ min: 1, max: 9 }).withMessage('Adults must be between 1 and 9'),
  body('departureTimeRange').optional().isObject().withMessage('Departure time range must be an object'),
  body('arrivalTimeRange').optional().isObject().withMessage('Arrival time range must be an object'),
  body('durationRange').optional().isObject().withMessage('Duration range must be an object'),
  body('amenities').optional().isArray().withMessage('Amenities must be an array'),
];

// Flight search endpoints
router.get('/search', optionalAuth, searchValidation, validateRequest, flightController.searchFlights);
router.post('/search/advanced', optionalAuth, advancedSearchValidation, validateRequest, flightController.advancedSearch);
router.post('/search/live', optionalAuth, liveSearchValidation, validateRequest, flightController.liveSearch);

// Flight details
router.get('/:flightId', optionalAuth, flightController.getFlightDetails);
router.get('/:flightId/seats', authenticate, flightController.getFlightSeats);
router.get('/:flightId/price-history', flightController.getFlightPriceHistory);
router.get('/:flightId/analytics', flightController.getFlightAnalytics);

// Seat management
router.post('/:flightId/seats/lock', authenticate, seatLockingValidation, validateRequest, flightController.lockSeats);
router.post('/:flightId/seats/release', authenticate, body('seatIds').isArray().withMessage('Seat IDs array is required'), validateRequest, flightController.releaseSeats);

// Price tracking
router.post('/:flightId/track-price', authenticate, priceTrackingValidation, validateRequest, flightController.trackFlightPrice);

// Admin operations (bulk price updates)
router.post('/bulk/update-prices', authenticate, body('updates').isArray().withMessage('Updates array is required'), validateRequest, flightController.bulkUpdatePrices);

// Reference data
router.get('/data/airports', flightController.getAirports);
router.get('/data/airlines', flightController.getAirlines);
router.get('/data/popular-destinations', flightController.getPopularDestinations);

export default router;