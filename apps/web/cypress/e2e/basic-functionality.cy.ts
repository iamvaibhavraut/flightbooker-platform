describe('Basic Functionality Tests', () => {
  beforeEach(() => {
    // Setup test environment
    cy.task('log', 'Starting basic functionality test');
    
    // Visit homepage
    cy.visit('/');
  });

  describe('Homepage', () => {
    it('should load successfully', () => {
      cy.get('h1').should('contain', 'FlightBooker');
      cy.get('h2').should('contain', 'Find Your Perfect Flight');
    });

    it('should have functional search form', () => {
      // Check if search form elements exist
      cy.get('input[placeholder*="Departure"]').should('be.visible');
      cy.get('input[placeholder*="Destination"]').should('be.visible');
      cy.get('input[type="date"]').should('be.visible');
      cy.get('button').contains('Search Flights').should('be.visible');
    });

    it('should handle search interaction', () => {
      // Fill in search form
      cy.get('input[placeholder*="Departure"]').type('JFK');
      cy.get('input[placeholder*="Destination"]').type('LAX');
      
      // Set departure date to tomorrow
      const tomorrow = new Date();
      tomorrow.setDate(tomorrow.getDate() + 1);
      const dateStr = tomorrow.toISOString().split('T')[0];
      
      cy.get('input[type="date"]').first().type(dateStr);
      
      // Click search button
      cy.get('button').contains('Search Flights').click();
      
      // Should show some response (even if mock data)
      cy.wait(2000); // Wait for API response
    });

    it('should be responsive', () => {
      cy.testResponsiveDesign();
    });

    it('should be accessible', () => {
      cy.checkAccessibility();
    });
  });

  describe('Navigation', () => {
    it('should have working navigation buttons', () => {
      cy.get('button').contains('Flights').should('be.visible');
      cy.get('button').contains('My Trips').should('be.visible');
      cy.get('button').contains('Sign In').should('be.visible');
    });

    it('should display popular destinations', () => {
      cy.get('h3').contains('Popular Destinations').should('be.visible');
      cy.get('h4').contains('New York').should('be.visible');
      cy.get('h4').contains('London').should('be.visible');
    });
  });

  describe('Error Handling', () => {
    it('should handle empty search gracefully', () => {
      cy.get('button').contains('Search Flights').click();
      // Should not crash the application
      cy.get('h1').should('contain', 'FlightBooker');
    });
  });

  describe('Performance', () => {
    it('should load within reasonable time', () => {
      const start = Date.now();
      cy.visit('/').then(() => {
        const loadTime = Date.now() - start;
        expect(loadTime).to.be.lessThan(5000); // 5 seconds max
      });
    });

    it('should not have excessive memory usage', () => {
      // Basic memory usage check - more realistic threshold for Next.js app
      cy.window().then((win) => {
        if (win.performance.memory) {
          expect(win.performance.memory.usedJSHeapSize).to.be.lessThan(500000000); // 500MB
        } else {
          cy.log('Memory API not available in this browser');
        }
      });
    });
  });
});