import request from 'supertest';
import { Application } from 'express';
import { PrismaClient } from '@prisma/client';
import { setupTestEnvironment, cleanupTestEnvironment } from '../utils/test-db';
import { ApiTestHelper, DatabaseTestHelper } from '../utils/test-helpers';
import { testUsers, testBookingRequests, testFlights } from '../utils/test-fixtures';
import { createApp } from '@/server';

describe('Booking Workflow Integration Tests', () => {
  let app: Application;
  let prisma: PrismaClient;
  let apiHelper: ApiTestHelper;
  let dbHelper: DatabaseTestHelper;
  let userToken: string;
  let userId: string;
  let flightId: string;

  beforeAll(async () => {
    prisma = await setupTestEnvironment();
    app = createApp();
    apiHelper = new ApiTestHelper(app);
    dbHelper = new DatabaseTestHelper(prisma);
  });

  afterAll(async () => {
    await cleanupTestEnvironment();
  });

  beforeEach(async () => {
    // Clear database between tests
    await dbHelper.clearAllTables();
    
    // Create test user
    const user = await dbHelper.createTestUser();
    userId = user.id;
    userToken = apiHelper.generateAuthToken(userId);
    
    // Create test flight
    const flight = await dbHelper.createTestFlight();
    flightId = flight.id;
  });

  describe('Complete booking flow', () => {
    it('should complete entire booking process successfully', async () => {
      // Step 1: Search for flights
      const searchResponse = await apiHelper
        .createAuthenticatedRequest('get', `/flights/search?from=JFK&to=LAX&departureDate=2024-03-15&passengers=1`, userToken);
      
      expect(searchResponse.status).toBe(200);
      expect(searchResponse.body.data).toHaveLength(1);
      expect(searchResponse.body.data[0].id).toBe(flightId);

      // Step 2: Validate booking data
      const validationData = {
        flightId,
        passengers: testBookingRequests.validSinglePassenger.passengers,
      };

      const validationResponse = await apiHelper
        .createAuthenticatedRequest('post', '/bookings/validate', userToken)
        .send(validationData);

      expect(validationResponse.status).toBe(200);
      expect(validationResponse.body.data.canProceed).toBe(true);

      // Step 3: Create booking
      const bookingData = {
        ...testBookingRequests.validSinglePassenger,
        flightId,
      };

      const bookingResponse = await apiHelper
        .createAuthenticatedRequest('post', '/bookings', userToken)
        .send(bookingData);

      expect(bookingResponse.status).toBe(201);
      expect(bookingResponse.body.success).toBe(true);
      expect(bookingResponse.body.data.status).toBe('pending');
      expect(bookingResponse.body.data.flight.id).toBe(flightId);

      const bookingId = bookingResponse.body.data.id;

      // Step 4: Create payment intent
      const paymentResponse = await apiHelper
        .createAuthenticatedRequest('post', `/payments/${bookingId}/intent`, userToken);

      expect(paymentResponse.status).toBe(201);
      expect(paymentResponse.body.data.clientSecret).toBeDefined();
      expect(paymentResponse.body.data.amount).toBe(299.99);

      // Step 5: Simulate payment completion (webhook)
      const paymentIntentId = paymentResponse.body.data.id;
      const webhookPayload = {
        type: 'payment_intent.succeeded',
        data: {
          object: {
            id: paymentIntentId,
            status: 'succeeded',
          },
        },
      };

      const webhookResponse = await request(app)
        .post('/webhooks/stripe')
        .send(webhookPayload);

      expect(webhookResponse.status).toBe(200);

      // Step 6: Verify booking is confirmed
      const updatedBookingResponse = await apiHelper
        .createAuthenticatedRequest('get', `/bookings/${bookingId}`, userToken);

      expect(updatedBookingResponse.status).toBe(200);
      expect(updatedBookingResponse.body.data.status).toBe('confirmed');
      expect(updatedBookingResponse.body.data.paymentStatus).toBe('completed');

      // Step 7: Verify flight seats were reduced
      const updatedFlightResponse = await apiHelper
        .createAuthenticatedRequest('get', `/flights/${flightId}`, userToken);

      expect(updatedFlightResponse.status).toBe(200);
      expect(updatedFlightResponse.body.data.availableSeats).toBe(149); // 150 - 1
    });

    it('should handle booking with seat selection', async () => {
      // Create seats for the flight
      await prisma.flightSeat.createMany({
        data: [
          {
            id: 'seat-1A',
            flightId,
            seatNumber: '1A',
            class: 'ECONOMY',
            isAvailable: true,
            price: 0,
          },
          {
            id: 'seat-1B',
            flightId,
            seatNumber: '1B',
            class: 'ECONOMY',
            isAvailable: true,
            price: 0,
          },
        ],
      });

      const bookingData = {
        ...testBookingRequests.validMultiplePassengers,
        flightId,
        seatSelections: [
          { seatId: 'seat-1A' },
          { seatId: 'seat-1B' },
        ],
      };

      const bookingResponse = await apiHelper
        .createAuthenticatedRequest('post', '/bookings', userToken)
        .send(bookingData);

      expect(bookingResponse.status).toBe(201);
      expect(bookingResponse.body.data.seats).toHaveLength(2);

      // Verify seats are marked as unavailable
      const updatedSeats = await prisma.flightSeat.findMany({
        where: { id: { in: ['seat-1A', 'seat-1B'] } },
      });

      expect(updatedSeats.every(seat => !seat.isAvailable)).toBe(true);
    });

    it('should handle booking cancellation with refund', async () => {
      // Create and confirm booking
      const booking = await dbHelper.createTestBooking(userId, flightId, {
        status: 'CONFIRMED',
        paymentStatus: 'COMPLETED',
      });

      // Create payment record
      await prisma.payment.create({
        data: {
          bookingId: booking.id,
          amount: 299.99,
          currency: 'USD',
          status: 'COMPLETED',
          paymentIntentId: 'pi_test_123',
          provider: 'stripe',
          transactionId: 'ch_test_123',
        },
      });

      // Cancel booking
      const cancelResponse = await apiHelper
        .createAuthenticatedRequest('delete', `/bookings/${booking.id}`, userToken)
        .send({ reason: 'Change of plans' });

      expect(cancelResponse.status).toBe(200);
      expect(cancelResponse.body.message).toContain('cancelled successfully');

      // Verify booking status
      const updatedBooking = await prisma.booking.findUnique({
        where: { id: booking.id },
      });

      expect(updatedBooking?.status).toBe('CANCELLED');
      expect(updatedBooking?.paymentStatus).toBe('REFUNDED');

      // Verify flight seats were released
      const updatedFlight = await prisma.flight.findUnique({
        where: { id: flightId },
      });

      expect(updatedFlight?.availableSeats).toBe(151); // 150 + 1 (released)
    });
  });

  describe('Concurrent booking scenarios', () => {
    it('should handle multiple users booking the same flight', async () => {
      // Create second user
      const user2 = await dbHelper.createTestUser({ email: 'user2@test.com' });
      const user2Token = apiHelper.generateAuthToken(user2.id);

      // Both users try to book simultaneously
      const bookingPromises = [
        apiHelper
          .createAuthenticatedRequest('post', '/bookings', userToken)
          .send({ ...testBookingRequests.validSinglePassenger, flightId }),
        apiHelper
          .createAuthenticatedRequest('post', '/bookings', user2Token)
          .send({ ...testBookingRequests.validSinglePassenger, flightId }),
      ];

      const responses = await Promise.all(bookingPromises);

      // Both should succeed since flight has enough seats
      expect(responses[0].status).toBe(201);
      expect(responses[1].status).toBe(201);

      // Verify flight seats were correctly decremented
      const updatedFlight = await prisma.flight.findUnique({
        where: { id: flightId },
      });

      expect(updatedFlight?.availableSeats).toBe(148); // 150 - 2
    });

    it('should prevent double booking by same user', async () => {
      const bookingData = { ...testBookingRequests.validSinglePassenger, flightId };

      // First booking
      const firstResponse = await apiHelper
        .createAuthenticatedRequest('post', '/bookings', userToken)
        .send(bookingData);

      expect(firstResponse.status).toBe(201);

      // Try to book again immediately (should be prevented by lock)
      const secondResponse = await apiHelper
        .createAuthenticatedRequest('post', '/bookings', userToken)
        .send(bookingData);

      expect(secondResponse.status).toBe(429);
      expect(secondResponse.body.message).toContain('booking is in progress');
    });

    it('should handle seat contention correctly', async () => {
      // Create only one available seat
      await prisma.flightSeat.create({
        data: {
          id: 'last-seat',
          flightId,
          seatNumber: '1A',
          class: 'ECONOMY',
          isAvailable: true,
          price: 0,
        },
      });

      // Create second user
      const user2 = await dbHelper.createTestUser({ email: 'user2@test.com' });
      const user2Token = apiHelper.generateAuthToken(user2.id);

      const bookingData = {
        ...testBookingRequests.validSinglePassenger,
        flightId,
        seatSelections: [{ seatId: 'last-seat' }],
      };

      // Both users try to book the same seat
      const bookingPromises = [
        apiHelper
          .createAuthenticatedRequest('post', '/bookings', userToken)
          .send(bookingData),
        apiHelper
          .createAuthenticatedRequest('post', '/bookings', user2Token)
          .send(bookingData),
      ];

      const responses = await Promise.all(bookingPromises);

      // One should succeed, one should fail
      const successfulBookings = responses.filter(r => r.status === 201);
      const failedBookings = responses.filter(r => r.status === 400);

      expect(successfulBookings).toHaveLength(1);
      expect(failedBookings).toHaveLength(1);
      expect(failedBookings[0].body.message).toContain('seats are no longer available');
    });
  });

  describe('Edge cases and error handling', () => {
    it('should handle payment failure', async () => {
      // Create booking
      const booking = await dbHelper.createTestBooking(userId, flightId);
      
      // Create payment intent
      const paymentResponse = await apiHelper
        .createAuthenticatedRequest('post', `/payments/${booking.id}/intent`, userToken);

      const paymentIntentId = paymentResponse.body.data.id;

      // Simulate payment failure
      const webhookPayload = {
        type: 'payment_intent.payment_failed',
        data: {
          object: {
            id: paymentIntentId,
            status: 'payment_failed',
          },
        },
      };

      await request(app)
        .post('/webhooks/stripe')
        .send(webhookPayload);

      // Verify payment status
      const payment = await prisma.payment.findFirst({
        where: { paymentIntentId },
      });

      expect(payment?.status).toBe('FAILED');

      // Verify booking is still pending (not confirmed)
      const updatedBooking = await prisma.booking.findUnique({
        where: { id: booking.id },
      });

      expect(updatedBooking?.status).toBe('PENDING');
    });

    it('should auto-cancel expired bookings', async () => {
      // Create booking
      const booking = await dbHelper.createTestBooking(userId, flightId);

      // Simulate booking expiry (would normally be handled by a job queue)
      await new Promise(resolve => setTimeout(resolve, 100)); // Small delay

      // Manually trigger expiry logic
      const expiredBookings = await prisma.booking.findMany({
        where: {
          status: 'PENDING',
          paymentStatus: 'PENDING',
          createdAt: {
            lt: new Date(Date.now() - 15 * 60 * 1000), // 15 minutes ago
          },
        },
      });

      // In real implementation, this would be handled by background job
      for (const expiredBooking of expiredBookings) {
        await apiHelper
          .createAuthenticatedRequest('delete', `/bookings/${expiredBooking.id}`, userToken)
          .send({ reason: 'Booking expired - payment not completed' });
      }

      const updatedBooking = await prisma.booking.findUnique({
        where: { id: booking.id },
      });

      expect(updatedBooking?.status).toBe('CANCELLED');
    });

    it('should handle flight cancellation', async () => {
      // Create confirmed booking
      const booking = await dbHelper.createTestBooking(userId, flightId, {
        status: 'CONFIRMED',
        paymentStatus: 'COMPLETED',
      });

      // Cancel flight
      await prisma.flight.update({
        where: { id: flightId },
        data: { status: 'CANCELLED' },
      });

      // Try to book the cancelled flight (should fail)
      const newBookingResponse = await apiHelper
        .createAuthenticatedRequest('post', '/bookings', userToken)
        .send({ ...testBookingRequests.validSinglePassenger, flightId });

      expect(newBookingResponse.status).toBe(400);
      expect(newBookingResponse.body.message).toContain('not available for booking');

      // Existing booking should remain but might need to be handled
      const existingBooking = await prisma.booking.findUnique({
        where: { id: booking.id },
        include: { flight: true },
      });

      expect(existingBooking?.flight.status).toBe('CANCELLED');
    });

    it('should handle insufficient flight capacity', async () => {
      // Update flight to have only 1 seat available
      await prisma.flight.update({
        where: { id: flightId },
        data: { availableSeats: 1 },
      });

      // Try to book for 2 passengers
      const bookingResponse = await apiHelper
        .createAuthenticatedRequest('post', '/bookings', userToken)
        .send({ ...testBookingRequests.validMultiplePassengers, flightId });

      expect(bookingResponse.status).toBe(400);
      expect(bookingResponse.body.message).toContain('not enough seats available');
    });
  });

  describe('Data consistency', () => {
    it('should maintain referential integrity', async () => {
      // Create booking with passengers and seats
      const booking = await dbHelper.createTestBooking(userId, flightId);
      
      await prisma.passenger.create({
        data: {
          bookingId: booking.id,
          type: 'ADULT',
          firstName: 'John',
          lastName: 'Doe',
          dateOfBirth: new Date('1990-01-01'),
          gender: 'male',
          nationality: 'US',
        },
      });

      // Try to delete flight (should fail or cascade properly)
      try {
        await prisma.flight.delete({
          where: { id: flightId },
        });
      } catch (error) {
        // Should fail due to foreign key constraint
        expect(error).toBeDefined();
      }

      // Verify booking and passenger still exist
      const existingBooking = await prisma.booking.findUnique({
        where: { id: booking.id },
        include: { passengers: true },
      });

      expect(existingBooking).toBeDefined();
      expect(existingBooking?.passengers).toHaveLength(1);
    });

    it('should handle transaction rollbacks correctly', async () => {
      // Mock a scenario where booking creation partially fails
      const originalSeatCount = 150;
      
      // Simulate failure after seat reduction but before booking creation
      try {
        await prisma.$transaction(async (tx) => {
          // Reduce flight seats
          await tx.flight.update({
            where: { id: flightId },
            data: { availableSeats: { decrement: 1 } },
          });
          
          // Simulate error before booking creation
          throw new Error('Simulated failure');
        });
      } catch (error) {
        // Transaction should rollback
      }

      // Verify flight seats were not actually reduced
      const flight = await prisma.flight.findUnique({
        where: { id: flightId },
      });

      expect(flight?.availableSeats).toBe(originalSeatCount);
    });
  });

  describe('Business rules validation', () => {
    it('should enforce minimum booking time before departure', async () => {
      // Create flight departing in 30 minutes (too soon for booking)
      const soonFlight = await dbHelper.createTestFlight({
        departureTime: new Date(Date.now() + 30 * 60 * 1000),
      });

      const bookingResponse = await apiHelper
        .createAuthenticatedRequest('post', '/bookings', userToken)
        .send({ ...testBookingRequests.validSinglePassenger, flightId: soonFlight.id });

      expect(bookingResponse.status).toBe(400);
      expect(bookingResponse.body.message).toContain('booking window has closed');
    });

    it('should apply dynamic pricing correctly', async () => {
      // Create flight with low availability (should trigger surge pricing)
      const lowAvailabilityFlight = await dbHelper.createTestFlight({
        availableSeats: 10, // Less than 20% of 180 total seats
        totalSeats: 180,
        price: 100,
      });

      const bookingResponse = await apiHelper
        .createAuthenticatedRequest('post', '/bookings', userToken)
        .send({ ...testBookingRequests.validSinglePassenger, flightId: lowAvailabilityFlight.id });

      expect(bookingResponse.status).toBe(201);
      // Price should be increased by 15% (115.00)
      expect(bookingResponse.body.data.totalAmount).toBe(115);
    });

    it('should validate passenger age restrictions', async () => {
      const infantOnlyBooking = {
        flightId,
        passengers: [
          {
            type: 'infant',
            firstName: 'Baby',
            lastName: 'Doe',
            dateOfBirth: '2023-01-01',
            gender: 'female',
            nationality: 'US',
          },
        ],
        contactInfo: testBookingRequests.validSinglePassenger.contactInfo,
      };

      const bookingResponse = await apiHelper
        .createAuthenticatedRequest('post', '/bookings', userToken)
        .send(infantOnlyBooking);

      expect(bookingResponse.status).toBe(400);
      expect(bookingResponse.body.message).toContain('infant must be accompanied by adult');
    });
  });
});