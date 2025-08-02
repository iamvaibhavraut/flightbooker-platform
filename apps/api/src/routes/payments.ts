import { Router } from 'express';
import { body, query } from 'express-validator';
import { authenticate } from '@/middleware/auth';
import { validateRequest } from '@/middleware/validation';
import { paymentController } from '@/controllers/payment';
import express from 'express';

const router = Router();

// Payment intent validation
const createPaymentIntentValidation = [
  body('bookingId').notEmpty().withMessage('Booking ID is required'),
];

// Payment confirmation validation
const confirmPaymentValidation = [
  body('paymentIntentId').notEmpty().withMessage('Payment intent ID is required'),
];

// Payment method validation
const savePaymentMethodValidation = [
  body('paymentMethodId').notEmpty().withMessage('Payment method ID is required'),
  body('setAsDefault').optional().isBoolean().withMessage('Set as default must be boolean'),
];

// Refund validation
const refundValidation = [
  body('amount').optional().isFloat({ min: 0 }).withMessage('Amount must be a positive number'),
  body('reason').optional().isString().withMessage('Reason must be a string'),
];

// Analytics date validation
const analyticsValidation = [
  query('startDate').optional().isISO8601().withMessage('Valid start date required'),
  query('endDate').optional().isISO8601().withMessage('Valid end date required'),
];

// Payment intent endpoints
router.post('/intent', authenticate, createPaymentIntentValidation, validateRequest, paymentController.createPaymentIntent);
router.post('/confirm', confirmPaymentValidation, validateRequest, paymentController.confirmPayment);

// Payment methods
router.get('/methods', authenticate, paymentController.getUserPaymentMethods);
router.post('/methods', authenticate, savePaymentMethodValidation, validateRequest, paymentController.savePaymentMethod);
router.delete('/methods/:paymentMethodId', authenticate, paymentController.deletePaymentMethod);
router.patch('/methods/:paymentMethodId/default', authenticate, paymentController.setDefaultPaymentMethod);

// Payment history
router.get('/history', authenticate, paymentController.getPaymentHistory);

// Refunds
router.post('/bookings/:bookingId/refund', authenticate, refundValidation, validateRequest, paymentController.processRefund);

// Stripe webhook (no auth required, raw body needed)
router.post('/webhook/stripe', express.raw({ type: 'application/json' }), paymentController.handleStripeWebhook);

// Analytics (admin only)
router.get('/analytics', authenticate, analyticsValidation, validateRequest, paymentController.getPaymentAnalytics);

export default router;