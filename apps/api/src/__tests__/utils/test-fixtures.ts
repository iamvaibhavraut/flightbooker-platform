import { 
  BookingStatus, 
  PaymentStatus, 
  PassengerType, 
  FlightStatus,
  SeatClass,
  UserRole
} from '@prisma/client';
import { BookingRequest, FlightSearchQuery } from '@flightbooker/shared';

// User fixtures
export const testUsers = {
  regularUser: {
    id: 'user-1',
    email: 'john.doe@example.com',
    firstName: 'John',
    lastName: 'Doe',
    passwordHash: '$2a$10$dummy.hash.for.testing',
    role: UserRole.USER,
    emailVerified: true,
  },
  adminUser: {
    id: 'admin-1',
    email: 'admin@example.com',
    firstName: 'Admin',
    lastName: 'User',
    passwordHash: '$2a$10$dummy.hash.for.testing',
    role: UserRole.ADMIN,
    emailVerified: true,
  },
  unverifiedUser: {
    id: 'user-unverified',
    email: 'unverified@example.com',
    firstName: 'Unverified',
    lastName: 'User',
    passwordHash: '$2a$10$dummy.hash.for.testing',
    role: UserRole.USER,
    emailVerified: false,
  },
};

// Flight fixtures
export const testFlights = {
  upcomingFlight: {
    id: 'flight-1',
    flightNumber: 'AA123',
    airlineId: 'airline-1',
    aircraftId: 'aircraft-1',
    departureAirportId: 'airport-jfk',
    arrivalAirportId: 'airport-lax',
    departureTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // 7 days from now
    arrivalTime: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000 + 6 * 60 * 60 * 1000), // 6 hours later
    duration: 360, // 6 hours in minutes
    price: 299.99,
    currency: 'USD',
    totalSeats: 180,
    availableSeats: 150,
    status: FlightStatus.SCHEDULED,
  },
  pastFlight: {
    id: 'flight-past',
    flightNumber: 'UA456',
    airlineId: 'airline-2',
    aircraftId: 'aircraft-2',
    departureAirportId: 'airport-lax',
    arrivalAirportId: 'airport-jfk',
    departureTime: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2 days ago
    arrivalTime: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000 + 5 * 60 * 60 * 1000), // 5 hours later
    duration: 300, // 5 hours in minutes
    price: 399.99,
    currency: 'USD',
    totalSeats: 150,
    availableSeats: 0,
    status: FlightStatus.COMPLETED,
  },
  fullyBookedFlight: {
    id: 'flight-full',
    flightNumber: 'AA789',
    airlineId: 'airline-1',
    aircraftId: 'aircraft-1',
    departureAirportId: 'airport-jfk',
    arrivalAirportId: 'airport-lax',
    departureTime: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000), // 10 days from now
    arrivalTime: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000 + 6 * 60 * 60 * 1000),
    duration: 360,
    price: 499.99,
    currency: 'USD',
    totalSeats: 180,
    availableSeats: 0,
    status: FlightStatus.SCHEDULED,
  },
};

// Seat fixtures
export const testSeats = {
  economySeats: [
    {
      id: 'seat-1A',
      flightId: 'flight-1',
      seatNumber: '1A',
      class: SeatClass.ECONOMY,
      isAvailable: true,
      price: 0,
      features: ['window'],
    },
    {
      id: 'seat-1B',
      flightId: 'flight-1',
      seatNumber: '1B',
      class: SeatClass.ECONOMY,
      isAvailable: true,
      price: 0,
      features: ['middle'],
    },
    {
      id: 'seat-2A',
      flightId: 'flight-1',
      seatNumber: '2A',
      class: SeatClass.ECONOMY,
      isAvailable: false,
      price: 0,
      features: ['window'],
    },
  ],
  premiumSeats: [
    {
      id: 'seat-premium-1A',
      flightId: 'flight-1',
      seatNumber: '5A',
      class: SeatClass.PREMIUM_ECONOMY,
      isAvailable: true,
      price: 75,
      features: ['window', 'extra_legroom'],
    },
  ],
  businessSeats: [
    {
      id: 'seat-business-1A',
      flightId: 'flight-1',
      seatNumber: '10A',
      class: SeatClass.BUSINESS,
      isAvailable: true,
      price: 250,
      features: ['window', 'lie_flat', 'priority_boarding'],
    },
  ],
};

// Booking fixtures
export const testBookings = {
  pendingBooking: {
    id: 'booking-pending',
    userId: 'user-1',
    flightId: 'flight-1',
    bookingReference: 'ABC123',
    status: BookingStatus.PENDING,
    totalAmount: 299.99,
    currency: 'USD',
    paymentStatus: PaymentStatus.PENDING,
    contactEmail: 'john.doe@example.com',
    contactPhone: '+1234567890',
  },
  confirmedBooking: {
    id: 'booking-confirmed',
    userId: 'user-1',
    flightId: 'flight-1',
    bookingReference: 'DEF456',
    status: BookingStatus.CONFIRMED,
    totalAmount: 299.99,
    currency: 'USD',
    paymentStatus: PaymentStatus.COMPLETED,
    contactEmail: 'john.doe@example.com',
    contactPhone: '+1234567890',
  },
  cancelledBooking: {
    id: 'booking-cancelled',
    userId: 'user-1',
    flightId: 'flight-past',
    bookingReference: 'GHI789',
    status: BookingStatus.CANCELLED,
    totalAmount: 399.99,
    currency: 'USD',
    paymentStatus: PaymentStatus.REFUNDED,
    contactEmail: 'john.doe@example.com',
    contactPhone: '+1234567890',
  },
};

// Passenger fixtures
export const testPassengers = {
  adult: {
    type: PassengerType.ADULT,
    title: 'Mr',
    firstName: 'John',
    lastName: 'Doe',
    dateOfBirth: new Date('1990-01-01'),
    gender: 'male',
    passportNumber: 'A12345678',
    passportExpiry: new Date('2030-01-01'),
    nationality: 'US',
    specialRequests: null,
  },
  child: {
    type: PassengerType.CHILD,
    title: 'Master',
    firstName: 'Johnny',
    lastName: 'Doe',
    dateOfBirth: new Date('2015-01-01'),
    gender: 'male',
    passportNumber: 'B87654321',
    passportExpiry: new Date('2028-01-01'),
    nationality: 'US',
    specialRequests: 'Child meal',
  },
  infant: {
    type: PassengerType.INFANT,
    title: 'Baby',
    firstName: 'Jane',
    lastName: 'Doe',
    dateOfBirth: new Date('2023-01-01'),
    gender: 'female',
    passportNumber: null,
    passportExpiry: null,
    nationality: 'US',
    specialRequests: 'Bassinet',
  },
};

// API request fixtures
export const testBookingRequests = {
  validSinglePassenger: {
    flightId: 'flight-1',
    passengers: [
      {
        type: 'adult',
        title: 'Mr',
        firstName: 'John',
        lastName: 'Doe',
        dateOfBirth: '1990-01-01',
        gender: 'male',
        passportNumber: 'A12345678',
        passportExpiry: '2030-01-01',
        nationality: 'US',
      },
    ],
    contactInfo: {
      email: 'john.doe@example.com',
      phone: '+1234567890',
    },
  } as BookingRequest,
  
  validMultiplePassengers: {
    flightId: 'flight-1',
    passengers: [
      {
        type: 'adult',
        title: 'Mr',
        firstName: 'John',
        lastName: 'Doe',
        dateOfBirth: '1990-01-01',
        gender: 'male',
        passportNumber: 'A12345678',
        passportExpiry: '2030-01-01',
        nationality: 'US',
      },
      {
        type: 'adult',
        title: 'Mrs',
        firstName: 'Jane',
        lastName: 'Doe',
        dateOfBirth: '1992-05-15',
        gender: 'female',
        passportNumber: 'B87654321',
        passportExpiry: '2029-05-15',
        nationality: 'US',
      },
    ],
    seatSelections: [
      { seatId: 'seat-1A' },
      { seatId: 'seat-1B' },
    ],
    contactInfo: {
      email: 'john.doe@example.com',
      phone: '+1234567890',
    },
  } as BookingRequest,

  invalidBookingRequest: {
    flightId: 'non-existent-flight',
    passengers: [],
    contactInfo: {
      email: 'invalid-email',
      phone: '',
    },
  } as BookingRequest,
};

// Flight search fixtures
export const testFlightSearches = {
  validSearch: {
    from: 'JFK',
    to: 'LAX',
    departureDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    passengers: { adults: 1, children: 0, infants: 0 },
  } as FlightSearchQuery,

  roundTripSearch: {
    from: 'JFK',
    to: 'LAX',
    departureDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    returnDate: new Date(Date.now() + 37 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
    passengers: { adults: 2, children: 1, infants: 0 },
  } as FlightSearchQuery,

  invalidSearch: {
    from: '',
    to: '',
    departureDate: '',
    passengers: { adults: 0, children: 0, infants: 0 },
  } as FlightSearchQuery,
};

// JWT tokens for testing
export const testTokens = {
  validUserToken: 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1c2VyLTEiLCJlbWFpbCI6ImpvaG4uZG9lQGV4YW1wbGUuY29tIiwicm9sZSI6IlVTRVIiLCJpYXQiOjE3MDAwMDAwMDAsImV4cCI6MTcwMDA4NjQwMH0',
  validAdminToken: 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJhZG1pbi0xIiwiZW1haWwiOiJhZG1pbkBleGFtcGxlLmNvbSIsInJvbGUiOiJBRE1JTiIsImlhdCI6MTcwMDAwMDAwMCwiZXhwIjoxNzAwMDg2NDAwfQ',
  expiredToken: 'eyJ0eXAiOiJKV1QiLCJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ1c2VyLTEiLCJlbWFpbCI6ImpvaG4uZG9lQGV4YW1wbGUuY29tIiwicm9sZSI6IlVTRVIiLCJpYXQiOjE2MDAwMDAwMDAsImV4cCI6MTYwMDA4NjQwMH0',
  invalidToken: 'invalid.jwt.token',
};

// Mock data generators
export const generateFlightData = (overrides: Partial<typeof testFlights.upcomingFlight> = {}) => ({
  ...testFlights.upcomingFlight,
  ...overrides,
  id: `flight-${Date.now()}`,
  flightNumber: `TEST${Math.floor(Math.random() * 1000)}`,
});

export const generateBookingData = (overrides: Partial<typeof testBookings.pendingBooking> = {}) => ({
  ...testBookings.pendingBooking,
  ...overrides,
  id: `booking-${Date.now()}`,
  bookingReference: `TEST${Math.floor(Math.random() * 100000)}`,
});

export const generateUserData = (overrides: Partial<typeof testUsers.regularUser> = {}) => ({
  ...testUsers.regularUser,
  ...overrides,
  id: `user-${Date.now()}`,
  email: `test${Date.now()}@example.com`,
});

// Test data builders for complex scenarios
export class TestDataBuilder {
  static async createCompleteBookingScenario(prisma: any) {
    // Create flight with seats
    const flight = await prisma.flight.create({
      data: testFlights.upcomingFlight,
    });

    // Create seats for the flight
    await prisma.flightSeat.createMany({
      data: testSeats.economySeats.map(seat => ({
        ...seat,
        flightId: flight.id,
      })),
    });

    // Create booking
    const booking = await prisma.booking.create({
      data: testBookings.pendingBooking,
    });

    // Create passengers
    const passenger = await prisma.passenger.create({
      data: {
        ...testPassengers.adult,
        bookingId: booking.id,
      },
    });

    return { flight, booking, passenger };
  }

  static async createMultiPassengerBooking(prisma: any) {
    const { flight } = await this.createCompleteBookingScenario(prisma);
    
    const booking = await prisma.booking.create({
      data: {
        ...testBookings.confirmedBooking,
        id: 'multi-passenger-booking',
        totalAmount: 599.98, // 2 passengers
      },
    });

    const passengers = await prisma.passenger.createMany({
      data: [
        { ...testPassengers.adult, bookingId: booking.id, id: 'passenger-1' },
        { ...testPassengers.child, bookingId: booking.id, id: 'passenger-2' },
      ],
    });

    return { flight, booking, passengers };
  }
}