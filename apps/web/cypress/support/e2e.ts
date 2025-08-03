// Import commands.js using ES2015 syntax:
import './commands';

// Import accessibility testing plugin
import 'cypress-axe';

// Alternatively you can use CommonJS syntax:
// require('./commands')

// Add global before and after hooks
beforeEach(() => {
  // Add any global setup that should run before each test
  cy.log('Starting test...');
  
  // Inject accessibility testing tools
  cy.injectAxe();
  
  // Set viewport to default if not specified
  cy.viewport(1280, 720);
});

afterEach(() => {
  // Add any global cleanup that should run after each test
  cy.log('Test completed');
  
  // Take screenshot on failure (this is handled by Cypress config but we can add custom logic)
  if (Cypress.currentTest.state === 'failed') {
    cy.log('Test failed - screenshot captured');
  }
});

// Handle uncaught exceptions
Cypress.on('uncaught:exception', (err, runnable) => {
  // Prevent Cypress from failing the test on certain expected errors
  if (err.message.includes('ResizeObserver loop limit exceeded')) {
    return false;
  }
  
  if (err.message.includes('Script error')) {
    return false;
  }
  
  // Allow other errors to fail the test
  return true;
});

// Add custom Cypress configuration
Cypress.config('defaultCommandTimeout', 10000);
Cypress.config('requestTimeout', 10000);
Cypress.config('responseTimeout', 10000);

// Set up environment variables if not set
if (!Cypress.env('API_URL')) {
  Cypress.env('API_URL', 'http://localhost:3001');
}

// Add support for modern browser features
Cypress.on('window:before:load', (win) => {
  // Polyfill for requestIdleCallback if needed
  if (!win.requestIdleCallback) {
    win.requestIdleCallback = (fn) => setTimeout(fn, 1);
  }
  
  // Add any other window setup here
});