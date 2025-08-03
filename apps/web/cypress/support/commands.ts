// Custom Cypress commands for FlightBooker testing

declare global {
  namespace Cypress {
    interface Chainable {
      // Authentication commands
      login(email?: string, password?: string): Chainable<void>
      logout(): Chainable<void>
      register(userData: RegisterData): Chainable<void>
      
      // API commands
      createTestUser(userData?: Partial<TestUser>): Chainable<TestUser>
      createTestFlight(flightData?: Partial<TestFlight>): Chainable<TestFlight>
      createTestBooking(bookingData?: Partial<TestBooking>): Chainable<TestBooking>
      
      // Navigation commands
      visitFlightSearch(): Chainable<void>
      visitBookingPage(): Chainable<void>
      visitDashboard(): Chainable<void>
      
      // Flight search commands
      searchFlights(searchData: FlightSearchData): Chainable<void>
      selectFlight(flightIndex?: number): Chainable<void>
      searchAndSelectFlight(from: string, to: string): Chainable<void>
      
      // Booking commands
      fillPassengerInfo(passengers: PassengerData[]): Chainable<void>
      fillPassengerDetails(): Chainable<void>
      selectSeats(seatNumbers?: string[]): Chainable<void>
      proceedToPayment(): Chainable<void>
      completePayment(cardData?: PaymentData): Chainable<void>
      completeBookingFlow(): Chainable<void>
      completeBookingFlowUntilPayment(): Chainable<void>
      
      // UI interaction commands
      waitForLoadingToFinish(): Chainable<void>
      checkAccessibility(): Chainable<void>
      testResponsiveDesign(): Chainable<void>
      
      // Data cleanup commands
      cleanupTestData(): Chainable<void>
    }
  }
}

interface RegisterData {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
  phone?: string;
}

interface TestUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  token: string;
}

interface TestFlight {
  id: string;
  flightNumber: string;
  price: number;
  availableSeats: number;
}

interface TestBooking {
  id: string;
  bookingReference: string;
  status: string;
}

interface FlightSearchData {
  from: string;
  to: string;
  departureDate: string;
  returnDate?: string;
  passengers: {
    adults: number;
    children: number;
    infants: number;
  };
  cabinClass?: string;
}

interface PassengerData {
  type: 'adult' | 'child' | 'infant';
  title: string;
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: string;
  nationality: string;
  passportNumber?: string;
}

interface PaymentData {
  cardNumber: string;
  expiryMonth: string;
  expiryYear: string;
  cvc: string;
  cardholderName: string;
}

// Authentication Commands
Cypress.Commands.add('login', (email = 'test@example.com', password = 'password123') => {
  cy.visit('/login');
  cy.get('[data-testid="email-input"]').type(email);
  cy.get('[data-testid="password-input"]').type(password);
  cy.get('[data-testid="login-button"]').click();
  cy.url().should('not.include', '/login');
  cy.window().its('localStorage.token').should('exist');
});

Cypress.Commands.add('logout', () => {
  cy.get('[data-testid="user-menu"]').click();
  cy.get('[data-testid="logout-button"]').click();
  cy.url().should('include', '/');
  cy.window().its('localStorage.token').should('not.exist');
});

Cypress.Commands.add('register', (userData: RegisterData) => {
  cy.visit('/register');
  cy.get('[data-testid="first-name-input"]').type(userData.firstName);
  cy.get('[data-testid="last-name-input"]').type(userData.lastName);
  cy.get('[data-testid="email-input"]').type(userData.email);
  cy.get('[data-testid="password-input"]').type(userData.password);
  if (userData.phone) {
    cy.get('[data-testid="phone-input"]').type(userData.phone);
  }
  cy.get('[data-testid="register-button"]').click();
  cy.url().should('not.include', '/register');
});

// API Commands
Cypress.Commands.add('createTestUser', (userData = {}) => {
  const defaultUser = {
    firstName: 'Test',
    lastName: 'User',
    email: `test-${Date.now()}@example.com`,
    password: 'password123',
    ...userData,
  };

  return cy.request({
    method: 'POST',
    url: '/api/auth/register',
    body: defaultUser,
  }).then((response) => {
    expect(response.status).to.eq(201);
    return {
      ...response.body.data.user,
      token: response.body.data.accessToken,
    };
  });
});

Cypress.Commands.add('createTestFlight', (flightData = {}) => {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);

  const defaultFlight = {
    flightNumber: `AA${Math.floor(Math.random() * 1000)}`,
    airlineId: 'airline-1',
    aircraftId: 'aircraft-1',
    departureAirportId: 'airport-jfk',
    arrivalAirportId: 'airport-lax',
    departureTime: tomorrow.toISOString(),
    arrivalTime: new Date(tomorrow.getTime() + 6 * 60 * 60 * 1000).toISOString(),
    duration: 360,
    price: 299.99,
    totalSeats: 180,
    availableSeats: 150,
    status: 'SCHEDULED',
    ...flightData,
  };

  return cy.request({
    method: 'POST',
    url: '/api/admin/flights',
    body: defaultFlight,
    headers: {
      Authorization: `Bearer ${Cypress.env('ADMIN_TOKEN')}`,
    },
  }).then((response) => {
    expect(response.status).to.eq(201);
    return response.body.data;
  });
});

Cypress.Commands.add('createTestBooking', (bookingData = {}) => {
  return cy.createTestUser().then((user) => {
    return cy.createTestFlight().then((flight) => {
      const defaultBooking = {
        flightId: flight.id,
        passengers: [
          {
            type: 'adult',
            title: 'Mr',
            firstName: 'John',
            lastName: 'Doe',
            dateOfBirth: '1990-01-01',
            gender: 'male',
            nationality: 'US',
          },
        ],
        contactInfo: {
          email: user.email,
          phone: '+1234567890',
        },
        ...bookingData,
      };

      return cy.request({
        method: 'POST',
        url: '/api/bookings',
        body: defaultBooking,
        headers: {
          Authorization: `Bearer ${user.token}`,
        },
      }).then((response) => {
        expect(response.status).to.eq(201);
        return response.body.data;
      });
    });
  });
});

// Navigation Commands
Cypress.Commands.add('visitFlightSearch', () => {
  cy.visit('/search');
  cy.get('[data-testid="flight-search-form"]').should('be.visible');
});

Cypress.Commands.add('visitBookingPage', () => {
  cy.visit('/booking');
  cy.get('[data-testid="booking-wizard"]').should('be.visible');
});

Cypress.Commands.add('visitDashboard', () => {
  cy.visit('/dashboard');
  cy.get('[data-testid="user-dashboard"]').should('be.visible');
});

// Flight Search Commands
Cypress.Commands.add('searchFlights', (searchData: FlightSearchData) => {
  cy.get('[data-testid="from-input"]').clear().type(searchData.from);
  cy.get('[data-testid="to-input"]').clear().type(searchData.to);
  cy.get('[data-testid="departure-date-input"]').clear().type(searchData.departureDate);
  
  if (searchData.returnDate) {
    cy.get('[data-testid="round-trip-radio"]').click();
    cy.get('[data-testid="return-date-input"]').clear().type(searchData.returnDate);
  }
  
  if (searchData.passengers.adults !== 1) {
    cy.get('[data-testid="adults-input"]').clear().type(searchData.passengers.adults.toString());
  }
  
  if (searchData.passengers.children > 0) {
    cy.get('[data-testid="children-input"]').clear().type(searchData.passengers.children.toString());
  }
  
  if (searchData.passengers.infants > 0) {
    cy.get('[data-testid="infants-input"]').clear().type(searchData.passengers.infants.toString());
  }
  
  if (searchData.cabinClass && searchData.cabinClass !== 'economy') {
    cy.get('[data-testid="cabin-class-select"]').select(searchData.cabinClass);
  }
  
  cy.get('[data-testid="search-button"]').click();
  cy.waitForLoadingToFinish();
});

Cypress.Commands.add('selectFlight', (flightIndex = 0) => {
  cy.get('[data-testid="flight-card"]').eq(flightIndex).within(() => {
    cy.get('[data-testid="select-flight-button"]').click();
  });
});

// Booking Commands
Cypress.Commands.add('fillPassengerInfo', (passengers: PassengerData[]) => {
  passengers.forEach((passenger, index) => {
    const prefix = `passenger-${index}`;
    
    cy.get(`[data-testid="${prefix}-title-select"]`).select(passenger.title);
    cy.get(`[data-testid="${prefix}-first-name-input"]`).type(passenger.firstName);
    cy.get(`[data-testid="${prefix}-last-name-input"]`).type(passenger.lastName);
    cy.get(`[data-testid="${prefix}-date-of-birth-input"]`).type(passenger.dateOfBirth);
    cy.get(`[data-testid="${prefix}-gender-select"]`).select(passenger.gender);
    cy.get(`[data-testid="${prefix}-nationality-select"]`).select(passenger.nationality);
    
    if (passenger.passportNumber) {
      cy.get(`[data-testid="${prefix}-passport-input"]`).type(passenger.passportNumber);
    }
  });
  
  cy.get('[data-testid="continue-to-seats-button"]').click();
});

Cypress.Commands.add('selectSeats', (seatNumbers: string[]) => {
  seatNumbers.forEach((seatNumber) => {
    cy.get(`[data-testid="seat-${seatNumber}"]`).click();
  });
  
  cy.get('[data-testid="continue-to-payment-button"]').click();
});

Cypress.Commands.add('proceedToPayment', () => {
  cy.get('[data-testid="proceed-to-payment-button"]').click();
  cy.get('[data-testid="payment-form"]').should('be.visible');
});

Cypress.Commands.add('completePayment', (cardData: PaymentData = {
  cardNumber: '4242424242424242',
  expiryMonth: '12',
  expiryYear: '2025',
  cvc: '123',
  cardholderName: 'Test User',
}) => {
  // Handle Stripe Elements (this is a simplified version)
  cy.get('[data-testid="card-number-input"]').type(cardData.cardNumber);
  cy.get('[data-testid="card-expiry-input"]').type(`${cardData.expiryMonth}${cardData.expiryYear}`);
  cy.get('[data-testid="card-cvc-input"]').type(cardData.cvc);
  cy.get('[data-testid="cardholder-name-input"]').type(cardData.cardholderName);
  
  cy.get('[data-testid="pay-now-button"]').click();
  cy.waitForLoadingToFinish();
});

// UI Interaction Commands
Cypress.Commands.add('waitForLoadingToFinish', () => {
  cy.get('[data-testid="loading-spinner"]', { timeout: 10000 }).should('not.exist');
  cy.get('[data-testid="loading-skeleton"]', { timeout: 10000 }).should('not.exist');
});

Cypress.Commands.add('checkAccessibility', () => {
  // Check if axe is available, if not skip accessibility test
  cy.window().then((win) => {
    if (typeof win.axe !== 'undefined') {
      cy.injectAxe();
      cy.checkA11y();
    } else {
      cy.log('Accessibility testing skipped - axe not available');
    }
  });
});

Cypress.Commands.add('testResponsiveDesign', () => {
  // Test mobile
  cy.viewport(375, 667);
  cy.get('body').should('be.visible');
  
  // Test tablet
  cy.viewport(768, 1024);
  cy.get('body').should('be.visible');
  
  // Test desktop
  cy.viewport(1440, 900);
  cy.get('body').should('be.visible');
});

// Data Cleanup Commands
Cypress.Commands.add('cleanupTestData', () => {
  cy.request({
    method: 'DELETE',
    url: '/api/test/cleanup',
    headers: {
      Authorization: `Bearer ${Cypress.env('ADMIN_TOKEN')}`,
    },
    failOnStatusCode: false,
  });
});

// Composite Helper Commands
Cypress.Commands.add('searchAndSelectFlight', (from: string, to: string) => {
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const dateStr = tomorrow.toISOString().split('T')[0];
  
  cy.visit('/');
  cy.searchFlights({
    from,
    to,
    departureDate: dateStr,
    passengers: {
      adults: 1,
      children: 0,
      infants: 0,
    },
  });
  cy.selectFlight(0);
});

Cypress.Commands.add('fillPassengerDetails', () => {
  const passengers: PassengerData[] = [
    {
      type: 'adult',
      title: 'Mr',
      firstName: 'John',
      lastName: 'Doe',
      dateOfBirth: '1990-01-01',
      gender: 'male',
      nationality: 'US',
      passportNumber: 'A1234567',
    },
  ];
  cy.fillPassengerInfo(passengers);
});

Cypress.Commands.add('completeBookingFlow', () => {
  cy.searchAndSelectFlight('JFK', 'LAX');
  cy.fillPassengerDetails();
  cy.selectSeats(['12A']);
  cy.completePayment();
});

Cypress.Commands.add('completeBookingFlowUntilPayment', () => {
  cy.searchAndSelectFlight('JFK', 'LAX');
  cy.fillPassengerDetails();
  cy.selectSeats(['12A']);
  cy.proceedToPayment();
});

export {};