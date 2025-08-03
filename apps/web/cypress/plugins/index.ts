// Cypress plugins file
// This file can be used to load plugins and configure Cypress behavior

import { execSync } from 'child_process';

/**
 * @type {Cypress.PluginConfig}
 */
module.exports = (on: any, config: any) => {
  // Task plugins for database operations
  on('task', {
    // Reset database to clean state
    resetDatabase() {
      try {
        console.log('Resetting test database...');
        execSync('cd ../../apps/api && npm run db:reset:test', { 
          stdio: 'inherit',
          timeout: 30000 
        });
        console.log('Database reset completed');
        return null;
      } catch (error) {
        console.error('Database reset failed:', error);
        // Don't fail the test, just log the error
        return null;
      }
    },

    // Seed database with test data
    seedTestData() {
      try {
        console.log('Seeding test database...');
        execSync('cd ../../apps/api && npm run db:seed:test', { 
          stdio: 'inherit',
          timeout: 30000 
        });
        console.log('Database seeding completed');
        return null;
      } catch (error) {
        console.error('Database seeding failed:', error);
        return null;
      }
    },

    // Clean up test data
    cleanupTestData() {
      try {
        console.log('Cleaning up test data...');
        execSync('cd ../../apps/api && npm run db:cleanup:test', { 
          stdio: 'inherit',
          timeout: 30000 
        });
        console.log('Test data cleanup completed');
        return null;
      } catch (error) {
        console.error('Test data cleanup failed:', error);
        return null;
      }
    },

    // Log messages from tests
    log(message: string) {
      console.log(`[Cypress Test]: ${message}`);
      return null;
    },

    // Generate test data
    generateTestUser() {
      const timestamp = Date.now();
      return {
        email: `test-user-${timestamp}@example.com`,
        firstName: 'Test',
        lastName: 'User',
        password: 'password123',
        phone: '+1234567890',
      };
    },

    // Wait for API to be ready
    waitForApi() {
      const maxAttempts = 30;
      const delay = 1000;
      
      for (let i = 0; i < maxAttempts; i++) {
        try {
          execSync('curl -f http://localhost:3001/health', { stdio: 'ignore' });
          console.log('API is ready');
          return null;
        } catch (error) {
          if (i === maxAttempts - 1) {
            throw new Error('API is not responding after 30 seconds');
          }
          execSync(`sleep ${delay / 1000}`, { stdio: 'ignore' });
        }
      }
      return null;
    },
  });

  // File operations
  on('file:preprocessor', (file: any) => {
    // Add any file preprocessing here if needed
    return file;
  });

  // Browser launch options
  on('before:browser:launch', (browser: any, launchOptions: any) => {
    if (browser.name === 'chrome') {
      // Add Chrome flags for better testing
      launchOptions.args.push('--disable-web-security');
      launchOptions.args.push('--disable-features=VizDisplayCompositor');
      launchOptions.args.push('--disable-gpu');
      launchOptions.args.push('--no-sandbox');
    }
    
    if (browser.name === 'electron') {
      // Add Electron flags
      launchOptions.preferences.width = 1280;
      launchOptions.preferences.height = 720;
    }

    return launchOptions;
  });

  // Handle after run
  on('after:run', (results: any) => {
    console.log('Test run completed:', {
      totalTests: results.totalTests,
      totalPassed: results.totalPassed,
      totalFailed: results.totalFailed,
      totalSkipped: results.totalSkipped,
    });
  });

  return config;
};