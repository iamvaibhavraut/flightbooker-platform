#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

/**
 * Comprehensive Test Coverage Reporter for FlightBooker
 * 
 * This script runs all test suites and generates a comprehensive coverage report
 * ensuring we meet the >90% coverage target across all areas.
 */

class TestCoverageReporter {
  constructor() {
    this.projectRoot = path.resolve(__dirname, '..');
    this.apiPath = path.join(this.projectRoot, 'apps/api');
    this.webPath = path.join(this.projectRoot, 'apps/web');
    this.coverageThreshold = 90;
    this.results = {
      api: null,
      web: null,
      e2e: null,
      summary: null
    };
  }

  async runAllTests() {
    console.log('🚀 Starting comprehensive test suite...\n');
    
    try {
      // Run API tests
      await this.runApiTests();
      
      // Run Web tests
      await this.runWebTests();
      
      // Run E2E tests
      await this.runE2ETests();
      
      // Generate comprehensive report
      await this.generateReport();
      
      // Check coverage thresholds
      this.checkCoverageThresholds();
      
      console.log('✅ All tests completed successfully!');
      
    } catch (error) {
      console.error('❌ Test suite failed:', error.message);
      process.exit(1);
    }
  }

  async runApiTests() {
    console.log('📊 Running API tests with coverage...');
    
    try {
      process.chdir(this.apiPath);
      
      // Run unit tests
      execSync('npm run test:coverage', { stdio: 'inherit' });
      
      // Run integration tests
      execSync('npm run test:integration', { stdio: 'inherit' });
      
      // Parse coverage results
      const coveragePath = path.join(this.apiPath, 'coverage/coverage-summary.json');
      if (fs.existsSync(coveragePath)) {
        this.results.api = JSON.parse(fs.readFileSync(coveragePath, 'utf8'));
      }
      
      console.log('✅ API tests completed\n');
      
    } catch (error) {
      throw new Error(`API tests failed: ${error.message}`);
    }
  }

  async runWebTests() {
    console.log('🖥️  Running Web tests with coverage...');
    
    try {
      process.chdir(this.webPath);
      
      // Run React component tests
      execSync('npm run test:coverage', { stdio: 'inherit' });
      
      // Parse coverage results
      const coveragePath = path.join(this.webPath, 'coverage/coverage-summary.json');
      if (fs.existsSync(coveragePath)) {
        this.results.web = JSON.parse(fs.readFileSync(coveragePath, 'utf8'));
      }
      
      console.log('✅ Web tests completed\n');
      
    } catch (error) {
      throw new Error(`Web tests failed: ${error.message}`);
    }
  }

  async runE2ETests() {
    console.log('🔄 Running E2E tests...');
    
    try {
      process.chdir(this.webPath);
      
      // Start test servers
      const apiProcess = this.startTestServer('api', 3001);
      const webProcess = this.startTestServer('web', 3000);
      
      // Wait for servers to start
      await this.waitForServer('http://localhost:3001/health');
      await this.waitForServer('http://localhost:3000');
      
      // Run Cypress tests
      execSync('npm run test:e2e:headless', { stdio: 'inherit' });
      
      // Cleanup
      apiProcess.kill();
      webProcess.kill();
      
      this.results.e2e = { status: 'passed', tests: 'all' };
      
      console.log('✅ E2E tests completed\n');
      
    } catch (error) {
      throw new Error(`E2E tests failed: ${error.message}`);
    }
  }

  startTestServer(type, port) {
    const { spawn } = require('child_process');
    const command = type === 'api' ? 'npm run dev' : 'npm run dev';
    const cwd = type === 'api' ? this.apiPath : this.webPath;
    
    return spawn('npm', ['run', 'dev'], {
      cwd,
      env: { ...process.env, PORT: port },
      detached: true
    });
  }

  async waitForServer(url, timeout = 30000) {
    const start = Date.now();
    
    while (Date.now() - start < timeout) {
      try {
        const response = await fetch(url);
        if (response.ok) return;
      } catch (error) {
        // Server not ready yet
      }
      
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    
    throw new Error(`Server at ${url} did not start within ${timeout}ms`);
  }

  generateReport() {
    console.log('📋 Generating comprehensive coverage report...\n');
    
    const report = {
      timestamp: new Date().toISOString(),
      summary: this.calculateOverallCoverage(),
      details: {
        api: this.formatCoverageData(this.results.api, 'API'),
        web: this.formatCoverageData(this.results.web, 'Web'),
        e2e: this.results.e2e
      },
      recommendations: this.generateRecommendations()
    };
    
    // Save detailed report
    const reportPath = path.join(this.projectRoot, 'coverage-report.json');
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    
    // Display summary
    this.displaySummary(report);
    
    this.results.summary = report;
  }

  calculateOverallCoverage() {
    const apiCoverage = this.results.api?.total || {};
    const webCoverage = this.results.web?.total || {};
    
    const overall = {
      statements: this.average(apiCoverage.statements?.pct, webCoverage.statements?.pct),
      branches: this.average(apiCoverage.branches?.pct, webCoverage.branches?.pct),
      functions: this.average(apiCoverage.functions?.pct, webCoverage.functions?.pct),
      lines: this.average(apiCoverage.lines?.pct, webCoverage.lines?.pct)
    };
    
    overall.total = this.average(overall.statements, overall.branches, overall.functions, overall.lines);
    
    return overall;
  }

  average(...values) {
    const validValues = values.filter(v => typeof v === 'number' && !isNaN(v));
    return validValues.length > 0 ? validValues.reduce((a, b) => a + b, 0) / validValues.length : 0;
  }

  formatCoverageData(coverage, type) {
    if (!coverage) return { error: `No coverage data available for ${type}` };
    
    return {
      total: coverage.total,
      files: Object.keys(coverage).filter(key => key !== 'total').length,
      timestamp: new Date().toISOString()
    };
  }

  displaySummary(report) {
    console.log('📊 COVERAGE SUMMARY');
    console.log('═'.repeat(50));
    
    const { summary } = report;
    
    console.log(`Overall Coverage: ${summary.total.toFixed(1)}%`);
    console.log(`├─ Statements: ${summary.statements.toFixed(1)}%`);
    console.log(`├─ Branches: ${summary.branches.toFixed(1)}%`);
    console.log(`├─ Functions: ${summary.functions.toFixed(1)}%`);
    console.log(`└─ Lines: ${summary.lines.toFixed(1)}%`);
    console.log();
    
    // API Details
    if (report.details.api && !report.details.api.error) {
      const apiTotal = report.details.api.total;
      console.log('🔧 API Coverage:');
      console.log(`├─ Statements: ${apiTotal.statements?.pct || 0}%`);
      console.log(`├─ Branches: ${apiTotal.branches?.pct || 0}%`);
      console.log(`├─ Functions: ${apiTotal.functions?.pct || 0}%`);
      console.log(`└─ Lines: ${apiTotal.lines?.pct || 0}%`);
      console.log();
    }
    
    // Web Details
    if (report.details.web && !report.details.web.error) {
      const webTotal = report.details.web.total;
      console.log('🖥️  Web Coverage:');
      console.log(`├─ Statements: ${webTotal.statements?.pct || 0}%`);
      console.log(`├─ Branches: ${webTotal.branches?.pct || 0}%`);
      console.log(`├─ Functions: ${webTotal.functions?.pct || 0}%`);
      console.log(`└─ Lines: ${webTotal.lines?.pct || 0}%`);
      console.log();
    }
    
    // E2E Status
    console.log('🔄 E2E Tests:', report.details.e2e?.status || 'Not run');
    console.log();
  }

  checkCoverageThresholds() {
    const { summary } = this.results.summary;
    const failed = [];
    
    if (summary.total < this.coverageThreshold) {
      failed.push(`Overall coverage ${summary.total.toFixed(1)}% < ${this.coverageThreshold}%`);
    }
    
    if (summary.statements < this.coverageThreshold) {
      failed.push(`Statement coverage ${summary.statements.toFixed(1)}% < ${this.coverageThreshold}%`);
    }
    
    if (summary.branches < this.coverageThreshold) {
      failed.push(`Branch coverage ${summary.branches.toFixed(1)}% < ${this.coverageThreshold}%`);
    }
    
    if (summary.functions < this.coverageThreshold) {
      failed.push(`Function coverage ${summary.functions.toFixed(1)}% < ${this.coverageThreshold}%`);
    }
    
    if (failed.length > 0) {
      console.log('❌ COVERAGE THRESHOLD FAILURES:');
      failed.forEach(failure => console.log(`   ${failure}`));
      console.log();
      console.log('💡 Recommendations:', this.results.summary.recommendations.join(', '));
      throw new Error('Coverage thresholds not met');
    }
    
    console.log(`✅ All coverage thresholds met (>=${this.coverageThreshold}%)`);
  }

  generateRecommendations() {
    const { summary } = this.results.summary || { summary: {} };
    const recommendations = [];
    
    if (summary.statements < this.coverageThreshold) {
      recommendations.push('Add more unit tests for uncovered statements');
    }
    
    if (summary.branches < this.coverageThreshold) {
      recommendations.push('Test more conditional logic branches');
    }
    
    if (summary.functions < this.coverageThreshold) {
      recommendations.push('Add tests for uncovered functions');
    }
    
    if (summary.lines < this.coverageThreshold) {
      recommendations.push('Increase line coverage with targeted tests');
    }
    
    if (recommendations.length === 0) {
      recommendations.push('Excellent coverage! Consider performance testing');
    }
    
    return recommendations;
  }
}

// Performance testing utilities
class PerformanceTester {
  static async testApiPerformance() {
    console.log('⚡ Running API performance tests...');
    
    const tests = [
      { name: 'Flight Search', endpoint: '/api/flights/search', maxTime: 500 },
      { name: 'Booking Creation', endpoint: '/api/bookings', maxTime: 1000 },
      { name: 'Payment Processing', endpoint: '/api/payments/intent', maxTime: 2000 },
    ];
    
    for (const test of tests) {
      const start = Date.now();
      try {
        await fetch(`http://localhost:3001${test.endpoint}`);
        const duration = Date.now() - start;
        
        if (duration > test.maxTime) {
          console.log(`⚠️  ${test.name}: ${duration}ms (target: <${test.maxTime}ms)`);
        } else {
          console.log(`✅ ${test.name}: ${duration}ms`);
        }
      } catch (error) {
        console.log(`❌ ${test.name}: Failed`);
      }
    }
  }
  
  static async testLoadCapacity() {
    console.log('🔄 Testing load capacity...');
    
    const concurrentUsers = [10, 50, 100];
    
    for (const users of concurrentUsers) {
      const promises = Array.from({ length: users }, () => 
        fetch('http://localhost:3001/api/flights/search')
      );
      
      const start = Date.now();
      const results = await Promise.allSettled(promises);
      const duration = Date.now() - start;
      
      const successful = results.filter(r => r.status === 'fulfilled').length;
      console.log(`${users} users: ${successful}/${users} success, ${duration}ms total`);
    }
  }
}

// Security testing utilities
class SecurityTester {
  static async runSecurityTests() {
    console.log('🔒 Running security tests...');
    
    const tests = [
      this.testSQLInjection,
      this.testXSSPrevention,
      this.testCSRFProtection,
      this.testRateLimiting,
      this.testAuthBypass,
    ];
    
    for (const test of tests) {
      try {
        await test();
        console.log(`✅ ${test.name}`);
      } catch (error) {
        console.log(`❌ ${test.name}: ${error.message}`);
      }
    }
  }
  
  static async testSQLInjection() {
    const maliciousInputs = [
      "'; DROP TABLE users; --",
      "' OR '1'='1",
      "1' UNION SELECT * FROM users --"
    ];
    
    for (const input of maliciousInputs) {
      const response = await fetch('http://localhost:3001/api/flights/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: input })
      });
      
      if (response.status === 200) {
        throw new Error('SQL injection vulnerability detected');
      }
    }
  }
  
  static async testXSSPrevention() {
    const xssPayloads = [
      '<script>alert("xss")</script>',
      'javascript:alert("xss")',
      '<img src="x" onerror="alert(1)">'
    ];
    
    for (const payload of xssPayloads) {
      const response = await fetch('http://localhost:3001/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passengerName: payload })
      });
      
      const text = await response.text();
      if (text.includes(payload)) {
        throw new Error('XSS vulnerability detected');
      }
    }
  }
  
  static async testCSRFProtection() {
    // Test that state-changing operations require CSRF tokens
    const response = await fetch('http://localhost:3001/api/bookings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      origin: 'https://malicious-site.com'
    });
    
    if (response.status === 200) {
      throw new Error('CSRF protection missing');
    }
  }
  
  static async testRateLimiting() {
    const requests = Array.from({ length: 20 }, () => 
      fetch('http://localhost:3001/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'test@test.com', password: 'wrong' })
      })
    );
    
    const responses = await Promise.all(requests);
    const rateLimited = responses.filter(r => r.status === 429);
    
    if (rateLimited.length === 0) {
      throw new Error('Rate limiting not working');
    }
  }
  
  static async testAuthBypass() {
    // Test protected endpoints without authentication
    const protectedEndpoints = [
      '/api/bookings',
      '/api/payments/intent',
      '/api/users/profile'
    ];
    
    for (const endpoint of protectedEndpoints) {
      const response = await fetch(`http://localhost:3001${endpoint}`);
      if (response.status === 200) {
        throw new Error(`Authentication bypass on ${endpoint}`);
      }
    }
  }
}

// Main execution
if (require.main === module) {
  const reporter = new TestCoverageReporter();
  
  reporter.runAllTests()
    .then(() => {
      console.log('\n🎉 Test suite completed successfully!');
      console.log(`📊 Coverage report saved to: ${path.join(reporter.projectRoot, 'coverage-report.json')}`);
    })
    .catch((error) => {
      console.error('\n💥 Test suite failed:', error.message);
      process.exit(1);
    });
}

module.exports = {
  TestCoverageReporter,
  PerformanceTester,
  SecurityTester
};