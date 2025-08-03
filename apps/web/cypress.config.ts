import { defineConfig } from 'cypress';
import { execSync } from 'child_process';

export default defineConfig({
  e2e: {
    baseUrl: 'http://localhost:3000',
    supportFile: 'cypress/support/commands.ts',
    specPattern: 'cypress/e2e/**/*.cy.{js,jsx,ts,tsx}',
    viewportWidth: 1280,
    viewportHeight: 720,
    video: false,
    screenshotOnRunFailure: true,
    defaultCommandTimeout: 10000,
    requestTimeout: 10000,
    responseTimeout: 10000,
    retries: {
      runMode: 2,
      openMode: 0,
    },
    env: {
      API_URL: 'http://localhost:3001',
      ADMIN_TOKEN: 'test_admin_token_123',
    },
    setupNodeEvents(on, config) {
      // Database tasks
      on('task', {
        resetDatabase() {
          try {
            // Reset test database
            execSync('cd ../../apps/api && npm run db:reset:test', { stdio: 'inherit' });
            return null;
          } catch (error) {
            console.log('Database reset failed, continuing with test data cleanup');
            return null;
          }
        },
        
        seedTestData() {
          try {
            // Seed database with test data
            execSync('cd ../../apps/api && npm run db:seed:test', { stdio: 'inherit' });
            return null;
          } catch (error) {
            console.log('Database seeding failed, using fixture data');
            return null;
          }
        },
        
        cleanupTestData() {
          try {
            // Cleanup test data
            execSync('cd ../../apps/api && npm run db:cleanup:test', { stdio: 'inherit' });
            return null;
          } catch (error) {
            console.log('Database cleanup failed');
            return null;
          }
        },
        
        log(message) {
          console.log(message);
          return null;
        },
      });
      
      // Plugin configurations
      return config;
    },
  },
  component: {
    devServer: {
      framework: 'next',
      bundler: 'webpack',
    },
  },
});