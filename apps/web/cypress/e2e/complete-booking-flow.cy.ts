describe('Complete Flight Booking Flow', () => {
  beforeEach(() => {
    // Setup test environment
    cy.task('resetDatabase');
    cy.task('seedTestData');
    
    // Mock external services
    cy.intercept('POST', '/api/stripe/payment-intents', { fixture: 'stripe/payment-intent.json' });
    cy.intercept('POST', '/api/stripe/confirm', { fixture: 'stripe/payment-confirmed.json' });
    
    // Visit homepage
    cy.visit('/');
  });

  describe('Guest User Journey', () => {
    it('should complete full booking flow as guest user', () => {
      // Step 1: Search for flights
      cy.get('[data-testid="search-form"]').within(() => {
        cy.get('[data-testid="from-input"]').type('JFK');
        cy.get('[data-testid="airport-suggestion"]').first().click();
        
        cy.get('[data-testid="to-input"]').type('LAX');
        cy.get('[data-testid="airport-suggestion"]').first().click();
        
        cy.get('[data-testid="departure-date"]').click();
        cy.get('[data-testid="date-picker"]').within(() => {
          cy.get('[data-testid="next-month"]').click();
          cy.get('[data-testid="day-15"]').click();
        });
        
        cy.get('[data-testid="passengers-selector"]').click();
        cy.get('[data-testid="adult-plus"]').click(); // 2 adults
        cy.get('[data-testid="child-plus"]').click(); // 1 child
        cy.get('[data-testid="passengers-done"]').click();
        
        cy.get('[data-testid="search-button"]').click();
      });

      // Step 2: Verify search results
      cy.url().should('include', '/search');
      cy.get('[data-testid="flight-results"]').should('be.visible');
      cy.get('[data-testid="flight-card"]').should('have.length.greaterThan', 0);
      
      // Verify search filters work
      cy.get('[data-testid="price-filter"]').within(() => {
        cy.get('[data-testid="max-price-slider"]').invoke('val', 400).trigger('change');
      });
      cy.get('[data-testid="flight-card"]').should('be.visible');
      
      // Sort by price
      cy.get('[data-testid="sort-dropdown"]').select('price-asc');
      cy.get('[data-testid="flight-card"]').first().should('contain', '$');

      // Step 3: Select flight and view details
      cy.get('[data-testid="flight-card"]').first().within(() => {
        cy.get('[data-testid="view-details"]').click();
        cy.get('[data-testid="flight-details"]').should('be.visible');
        cy.get('[data-testid="amenities"]').should('contain', 'Wi-Fi');
        cy.get('[data-testid="baggage-info"]').should('be.visible');
        cy.get('[data-testid="select-flight"]').click();
      });

      // Step 4: Passenger information
      cy.url().should('include', '/booking');
      cy.get('[data-testid="booking-wizard"]').should('be.visible');
      cy.get('[data-testid="step-indicator"]').should('contain', 'Passenger Info');

      // Fill passenger details
      cy.get('[data-testid="passenger-form-0"]').within(() => {
        cy.get('[data-testid="title-select"]').select('Mr');
        cy.get('[data-testid="first-name"]').type('John');
        cy.get('[data-testid="last-name"]').type('Doe');
        cy.get('[data-testid="date-of-birth"]').type('1990-01-01');
        cy.get('[data-testid="passport-number"]').type('A1234567');
        cy.get('[data-testid="passport-expiry"]').type('2030-12-31');
      });

      cy.get('[data-testid="passenger-form-1"]').within(() => {
        cy.get('[data-testid="title-select"]').select('Mrs');
        cy.get('[data-testid="first-name"]').type('Jane');
        cy.get('[data-testid="last-name"]').type('Doe');
        cy.get('[data-testid="date-of-birth"]').type('1992-05-15');
        cy.get('[data-testid="passport-number"]').type('B7654321');
        cy.get('[data-testid="passport-expiry"]').type('2029-08-20');
      });

      cy.get('[data-testid="passenger-form-2"]').within(() => {
        cy.get('[data-testid="title-select"]').select('Master');
        cy.get('[data-testid="first-name"]').type('Tommy');
        cy.get('[data-testid="last-name"]').type('Doe');
        cy.get('[data-testid="date-of-birth"]').type('2018-03-10');
        cy.get('[data-testid="special-assistance"]').check(['child-meal']);
      });

      // Contact information
      cy.get('[data-testid="contact-form"]').within(() => {
        cy.get('[data-testid="email"]').type('john.doe@example.com');
        cy.get('[data-testid="phone"]').type('+1234567890');
        cy.get('[data-testid="emergency-contact"]').type('Jane Doe - +0987654321');
      });

      cy.get('[data-testid="continue-to-seats"]').click();

      // Step 5: Seat selection
      cy.get('[data-testid="seat-map"]').should('be.visible');
      cy.get('[data-testid="seat-legend"]').should('be.visible');

      // Select seats for all passengers
      cy.get('[data-testid="seat-12A"]').click(); // Window seat for John
      cy.get('[data-testid="seat-12B"]').click(); // Middle seat for Jane  
      cy.get('[data-testid="seat-12C"]').click(); // Aisle seat for Tommy

      // Verify seat selection
      cy.get('[data-testid="selected-seats"]').should('contain', '12A, 12B, 12C');
      cy.get('[data-testid="seat-total"]').should('contain', '$0'); // No extra cost for economy seats

      cy.get('[data-testid="continue-to-extras"]').click();

      // Step 6: Extras and add-ons
      cy.get('[data-testid="extras-section"]').should('be.visible');
      
      // Add baggage
      cy.get('[data-testid="baggage-option-1"]').within(() => {
        cy.get('[data-testid="add-baggage"]').click();
      });
      
      // Add meal preferences
      cy.get('[data-testid="meal-preferences"]').within(() => {
        cy.get('[data-testid="meal-adult-0"]').select('vegetarian');
        cy.get('[data-testid="meal-child-0"]').select('child-meal');
      });

      // Travel insurance
      cy.get('[data-testid="travel-insurance"]').within(() => {
        cy.get('[data-testid="insurance-basic"]').check();
      });

      cy.get('[data-testid="continue-to-payment"]').click();

      // Step 7: Review and payment
      cy.get('[data-testid="booking-summary"]').should('be.visible');
      
      // Verify booking details
      cy.get('[data-testid="flight-summary"]').within(() => {
        cy.should('contain', 'JFK → LAX');
        cy.should('contain', 'AA123');
        cy.should('contain', '3 passengers');
      });

      cy.get('[data-testid="passenger-summary"]').should('contain', 'John Doe');
      cy.get('[data-testid="seats-summary"]').should('contain', '12A, 12B, 12C');
      
      // Price breakdown
      cy.get('[data-testid="price-breakdown"]').within(() => {
        cy.get('[data-testid="flight-cost"]').should('contain', '$');
        cy.get('[data-testid="baggage-cost"]').should('contain', '$');
        cy.get('[data-testid="insurance-cost"]').should('contain', '$');
        cy.get('[data-testid="total-cost"]').should('contain', '$');
      });

      // Payment form
      cy.get('[data-testid="payment-form"]').within(() => {
        cy.get('[data-testid="card-number"]').type('4242424242424242');
        cy.get('[data-testid="card-expiry"]').type('12/25');
        cy.get('[data-testid="card-cvc"]').type('123');
        cy.get('[data-testid="card-name"]').type('John Doe');
        
        cy.get('[data-testid="billing-address"]').within(() => {
          cy.get('[data-testid="address-line1"]').type('123 Main St');
          cy.get('[data-testid="city"]').type('New York');
          cy.get('[data-testid="state"]').select('NY');
          cy.get('[data-testid="zip"]').type('10001');
          cy.get('[data-testid="country"]').select('US');
        });

        cy.get('[data-testid="terms-checkbox"]').check();
        cy.get('[data-testid="newsletter-checkbox"]').check();
      });

      cy.get('[data-testid="complete-booking"]').click();

      // Step 8: Payment processing
      cy.get('[data-testid="payment-processing"]').should('be.visible');
      cy.get('[data-testid="processing-spinner"]').should('be.visible');

      // Step 9: Booking confirmation
      cy.url().should('include', '/confirmation');
      cy.get('[data-testid="booking-confirmed"]').should('be.visible');
      cy.get('[data-testid="confirmation-number"]').should('be.visible');
      cy.get('[data-testid="booking-reference"]').should('match', /^[A-Z0-9]{6}$/);

      // Verify confirmation details
      cy.get('[data-testid="confirmation-details"]').within(() => {
        cy.should('contain', 'john.doe@example.com');
        cy.should('contain', 'JFK → LAX');
        cy.should('contain', '3 passengers');
      });

      // Next steps
      cy.get('[data-testid="next-steps"]').should('be.visible');
      cy.get('[data-testid="download-tickets"]').should('be.visible');
      cy.get('[data-testid="check-in-reminder"]').should('be.visible');
      cy.get('[data-testid="manage-booking-link"]').should('be.visible');

      // Email confirmation should be sent
      cy.get('[data-testid="email-sent-notice"]').should('contain', 'confirmation email sent');
    });

    it('should handle round-trip booking', () => {
      // Search for round-trip flights
      cy.get('[data-testid="search-form"]').within(() => {
        cy.get('[data-testid="round-trip-radio"]').click();
        
        cy.get('[data-testid="from-input"]').type('JFK');
        cy.get('[data-testid="airport-suggestion"]').first().click();
        
        cy.get('[data-testid="to-input"]').type('LAX');
        cy.get('[data-testid="airport-suggestion"]').first().click();
        
        // Departure date
        cy.get('[data-testid="departure-date"]').click();
        cy.get('[data-testid="day-15"]').click();
        
        // Return date  
        cy.get('[data-testid="return-date"]').click();
        cy.get('[data-testid="day-22"]').click();
        
        cy.get('[data-testid="search-button"]').click();
      });

      // Should show outbound and return flight options
      cy.get('[data-testid="outbound-flights"]').should('be.visible');
      cy.get('[data-testid="return-flights"]').should('be.visible');

      // Select outbound flight
      cy.get('[data-testid="outbound-flights"] [data-testid="flight-card"]').first().click();
      cy.get('[data-testid="continue-to-return"]').click();

      // Select return flight
      cy.get('[data-testid="return-flights"] [data-testid="flight-card"]').first().click();
      cy.get('[data-testid="continue-to-booking"]').click();

      // Should show both flights in booking summary
      cy.get('[data-testid="outbound-summary"]').should('be.visible');
      cy.get('[data-testid="return-summary"]').should('be.visible');
    });
  });

  describe('Registered User Journey', () => {
    beforeEach(() => {
      // Login as existing user
      cy.login('john.doe@example.com', 'password123');
    });

    it('should pre-fill user information for logged-in users', () => {
      // Search and select flight
      cy.searchAndSelectFlight('JFK', 'LAX');

      // User info should be pre-filled
      cy.get('[data-testid="passenger-form-0"]').within(() => {
        cy.get('[data-testid="first-name"]').should('have.value', 'John');
        cy.get('[data-testid="last-name"]').should('have.value', 'Doe');
        cy.get('[data-testid="date-of-birth"]').should('have.value', '1990-01-01');
      });

      cy.get('[data-testid="contact-form"]').within(() => {
        cy.get('[data-testid="email"]').should('have.value', 'john.doe@example.com');
        cy.get('[data-testid="phone"]').should('have.value', '+1234567890');
      });
    });

    it('should save booking to user profile', () => {
      cy.completeBookingFlow();

      // Visit user dashboard
      cy.visit('/dashboard');
      cy.get('[data-testid="recent-bookings"]').should('contain', 'JFK → LAX');
      
      // Booking should be in booking history
      cy.get('[data-testid="booking-history"]').click();
      cy.get('[data-testid="booking-item"]').first().should('contain', 'Confirmed');
    });

    it('should allow using saved payment methods', () => {
      cy.searchAndSelectFlight('JFK', 'LAX');
      cy.fillPassengerDetails();
      cy.selectSeats();

      // Payment section should show saved cards
      cy.get('[data-testid="saved-cards"]').should('be.visible');
      cy.get('[data-testid="saved-card-item"]').first().click();
      
      // Should only need CVC for saved card
      cy.get('[data-testid="card-cvc"]').type('123');
      cy.get('[data-testid="complete-booking"]').click();
      
      cy.get('[data-testid="booking-confirmed"]').should('be.visible');
    });
  });

  describe('Error Handling', () => {
    it('should handle payment failures gracefully', () => {
      // Mock payment failure
      cy.intercept('POST', '/api/stripe/confirm', {
        statusCode: 402,
        body: { error: 'Your card was declined' }
      });

      cy.completeBookingFlowUntilPayment();
      cy.get('[data-testid="complete-booking"]').click();

      // Should show error message
      cy.get('[data-testid="payment-error"]').should('contain', 'card was declined');
      cy.get('[data-testid="try-different-card"]').should('be.visible');
      
      // Should retain form data
      cy.get('[data-testid="passenger-form-0"] [data-testid="first-name"]')
        .should('have.value', 'John');
    });

    it('should handle seat unavailability', () => {
      cy.searchAndSelectFlight('JFK', 'LAX');
      cy.fillPassengerDetails();

      // Mock seat becoming unavailable
      cy.intercept('POST', '/api/bookings/validate-seats', {
        statusCode: 409,
        body: { error: 'Selected seats are no longer available' }
      });

      cy.get('[data-testid="seat-12A"]').click();
      cy.get('[data-testid="continue-to-extras"]').click();

      // Should show error and redirect back to seat selection
      cy.get('[data-testid="seat-error"]').should('contain', 'no longer available');
      cy.url().should('include', '/seats');
      cy.get('[data-testid="seat-12A"]').should('have.class', 'unavailable');
    });

    it('should handle flight price changes', () => {
      cy.searchAndSelectFlight('JFK', 'LAX');
      
      // Mock price increase
      cy.intercept('GET', '/api/flights/*/pricing', {
        body: { 
          currentPrice: 349.99,
          originalPrice: 299.99,
          priceChanged: true 
        }
      });

      cy.fillPassengerDetails();

      // Should show price change notification
      cy.get('[data-testid="price-change-alert"]').should('be.visible');
      cy.get('[data-testid="new-price"]').should('contain', '$349.99');
      cy.get('[data-testid="accept-new-price"]').click();

      // Should update total price
      cy.get('[data-testid="total-cost"]').should('contain', '$349.99');
    });

    it('should handle booking expiration', () => {
      cy.searchAndSelectFlight('JFK', 'LAX');
      cy.fillPassengerDetails();

      // Mock booking expiration
      cy.wait(16000); // Wait longer than booking hold time
      cy.get('[data-testid="continue-to-seats"]').click();

      cy.get('[data-testid="booking-expired"]').should('be.visible');
      cy.get('[data-testid="restart-booking"]').click();
      cy.url().should('include', '/search');
    });
  });

  describe('Performance and UX', () => {
    it('should show loading states during searches', () => {
      cy.get('[data-testid="search-form"]').within(() => {
        cy.get('[data-testid="from-input"]').type('JFK');
        cy.get('[data-testid="to-input"]').type('LAX');
        cy.get('[data-testid="departure-date"]').type('2024-06-15');
        cy.get('[data-testid="search-button"]').click();
      });

      cy.get('[data-testid="search-loading"]').should('be.visible');
      cy.get('[data-testid="loading-skeleton"]').should('be.visible');
    });

    it('should provide booking progress indicators', () => {
      cy.searchAndSelectFlight('JFK', 'LAX');

      cy.get('[data-testid="progress-bar"]').should('be.visible');
      cy.get('[data-testid="step-1"]').should('have.class', 'completed');
      cy.get('[data-testid="step-2"]').should('have.class', 'active');
      cy.get('[data-testid="step-3"]').should('have.class', 'pending');
    });

    it('should auto-save form progress', () => {
      cy.searchAndSelectFlight('JFK', 'LAX');
      
      cy.get('[data-testid="first-name"]').type('John');
      cy.get('[data-testid="last-name"]').type('Doe');

      // Refresh page
      cy.reload();

      // Form data should be restored
      cy.get('[data-testid="first-name"]').should('have.value', 'John');
      cy.get('[data-testid="last-name"]').should('have.value', 'Doe');
    });

    it('should show real-time price updates', () => {
      cy.searchAndSelectFlight('JFK', 'LAX');

      // Mock price drop
      cy.intercept('GET', '/api/flights/*/pricing', {
        body: { 
          currentPrice: 249.99,
          originalPrice: 299.99,
          priceChanged: true,
          discount: 50.00
        }
      });

      cy.get('[data-testid="price-update-toast"]').should('contain', 'Price dropped');
      cy.get('[data-testid="current-price"]').should('contain', '$249.99');
      cy.get('[data-testid="savings-badge"]').should('contain', 'Save $50');
    });
  });

  describe('Mobile Experience', () => {
    beforeEach(() => {
      cy.viewport('iphone-x');
    });

    it('should provide mobile-optimized booking flow', () => {
      cy.get('[data-testid="mobile-search-form"]').should('be.visible');
      
      // Mobile search should work
      cy.get('[data-testid="from-input"]').type('JFK');
      cy.get('[data-testid="search-button"]').click();

      // Mobile flight results
      cy.get('[data-testid="mobile-flight-card"]').should('be.visible');
      cy.get('[data-testid="flight-card"]').first().click();

      // Mobile booking form
      cy.get('[data-testid="mobile-stepper"]').should('be.visible');
      cy.get('[data-testid="collapsible-sections"]').should('be.visible');
    });

    it('should handle mobile payment', () => {
      cy.completeBookingFlowUntilPayment();
      
      // Mobile payment form
      cy.get('[data-testid="mobile-payment-form"]').should('be.visible');
      cy.get('[data-testid="card-scanner"]').should('be.visible');
      
      // Should support mobile wallets
      cy.get('[data-testid="apple-pay"]').should('be.visible');
      cy.get('[data-testid="google-pay"]').should('be.visible');
    });
  });

  describe('Accessibility', () => {
    it('should be navigable with keyboard only', () => {
      cy.get('body').tab();
      cy.focused().should('have.attr', 'data-testid', 'from-input');
      
      cy.focused().tab();
      cy.focused().should('have.attr', 'data-testid', 'to-input');
      
      cy.focused().tab();
      cy.focused().should('have.attr', 'data-testid', 'departure-date');
    });

    it('should have proper ARIA labels and roles', () => {
      cy.get('[data-testid="search-form"]')
        .should('have.attr', 'role', 'search')
        .should('have.attr', 'aria-label', 'Flight search form');

      cy.get('[data-testid="from-input"]')
        .should('have.attr', 'aria-label', 'Departure airport')
        .should('have.attr', 'aria-required', 'true');
    });

    it('should announce form validation errors', () => {
      cy.get('[data-testid="search-button"]').click();
      
      cy.get('[data-testid="error-message"]')
        .should('have.attr', 'role', 'alert')
        .should('have.attr', 'aria-live', 'polite');
    });
  });
});