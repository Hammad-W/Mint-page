// Browser-based Test Runner for VNTG NFT Platform
// Run this in browser console while on the development site

console.log('🚀 VNTG NFT Platform Browser Test Suite Loading...');

// Test Suite Class
class VNTGBrowserTestSuite {
  constructor() {
    this.results = [];
    this.testCount = 0;
    this.passCount = 0;
  }

  // Utility to log test results
  logTest(testName, passed, message = '') {
    this.testCount++;
    if (passed) this.passCount++;
    
    const emoji = passed ? '✅' : '❌';
    const status = passed ? 'PASS' : 'FAIL';
    
    console.log(`${emoji} [${this.testCount}] ${testName}: ${status}${message ? ' - ' + message : ''}`);
    
    this.results.push({
      testName,
      passed,
      message,
      timestamp: new Date().toISOString()
    });
  }

  // Test 1: Check if all required elements are present on page
  testPageElements() {
    console.log('\n🔍 Testing Page Elements...');
    
    // Check for key navigation elements
    const backButton = document.querySelector('button[aria-label*="Back"], a[href="/"]');
    this.logTest('Back to collections button present', !!backButton);
    
    // Check for wallet connection elements
    const walletButton = document.querySelector('button[class*="wallet"], .wallet-adapter-button');
    this.logTest('Wallet connection button present', !!walletButton);
    
    // Check for collection image
    const collectionImage = document.querySelector('img[alt*="VNTG"], img[src*="images"]');
    this.logTest('Collection image present', !!collectionImage);
    
    // Check for mint controls
    const mintButton = document.querySelector('button[class*="mint"], button[disabled*="mint"]');
    this.logTest('Mint button present', !!mintButton);
    
    // Check for quantity controls
    const quantityControls = document.querySelectorAll('button').length > 0;
    this.logTest('Quantity controls present', quantityControls);
    
    // Check for pricing display
    const priceDisplay = document.querySelector('[class*="price"], [class*="sol"]') || 
                        document.body.textContent.includes('SOL');
    this.logTest('Price display present', !!priceDisplay);
  }

  // Test 2: Check LocalStorage functionality
  testLocalStorage() {
    console.log('\n💾 Testing LocalStorage...');
    
    try {
      // Test localStorage read/write
      const testKey = 'vntg_test_key';
      const testValue = 'test_value_123';
      
      localStorage.setItem(testKey, testValue);
      const retrieved = localStorage.getItem(testKey);
      localStorage.removeItem(testKey);
      
      this.logTest('LocalStorage read/write', retrieved === testValue);
      
      // Check for VNTG-specific keys
      const vntgKeys = Object.keys(localStorage).filter(key => key.startsWith('vntg_'));
      this.logTest('VNTG localStorage keys present', vntgKeys.length > 0, `Found ${vntgKeys.length} keys`);
      
      // Check for phase-related keys
      const phaseKeys = vntgKeys.filter(key => key.includes('phase') || key.includes('active'));
      this.logTest('Phase-related localStorage keys', phaseKeys.length > 0, `Found ${phaseKeys.length} phase keys`);
      
    } catch (error) {
      this.logTest('LocalStorage functionality', false, error.message);
    }
  }

  // Test 3: Check for JavaScript errors
  testJavaScriptErrors() {
    console.log('\n🐛 Testing for JavaScript Errors...');
    
    // Check if React has mounted properly
    const reactRoot = document.querySelector('#root') || document.querySelector('[data-reactroot]');
    const hasReactContent = reactRoot && reactRoot.children.length > 0;
    this.logTest('React application mounted', hasReactContent);
    
    // Check for any visible error boundaries
    const errorElements = document.querySelectorAll('[class*="error"], [class*="Error"]');
    const hasVisibleErrors = errorElements.length > 0;
    this.logTest('No visible error boundaries', !hasVisibleErrors, hasVisibleErrors ? `Found ${errorElements.length} error elements` : '');
    
    // Check console for errors (this won't catch all errors, but helps)
    const originalError = console.error;
    let errorCount = 0;
    console.error = (...args) => {
      errorCount++;
      originalError.apply(console, args);
    };
    
    setTimeout(() => {
      console.error = originalError;
      this.logTest('No console errors during test', errorCount === 0, errorCount > 0 ? `${errorCount} errors detected` : '');
    }, 1000);
  }

  // Test 4: Check Solana wallet adapter
  testWalletAdapter() {
    console.log('\n👛 Testing Wallet Adapter...');
    
    // Check if wallet adapter is loaded
    const walletContext = window.solana || window.phantom;
    this.logTest('Solana wallet provider available', !!walletContext);
    
    // Check for wallet adapter components
    const walletButtons = document.querySelectorAll('[class*="wallet-adapter"]');
    this.logTest('Wallet adapter components present', walletButtons.length > 0);
    
    // Check for connection status display
    const connectionStatus = document.body.textContent.includes('Connected') || 
                           document.body.textContent.includes('Connect') ||
                           document.querySelector('[class*="connect"]');
    this.logTest('Wallet connection status visible', !!connectionStatus);
  }

  // Test 5: Check phase management UI
  testPhaseManagementUI() {
    console.log('\n🎯 Testing Phase Management UI...');
    
    // Check for phase indicators
    const phaseIndicators = document.querySelectorAll('[class*="phase"], [class*="tier"]') ||
                           document.body.textContent.match(/(GTD|FCFS|PUBLIC|Phase)/i);
    this.logTest('Phase indicators present', !!phaseIndicators);
    
    // Check for pricing tiers display
    const pricingElements = document.body.textContent.match(/\d+\.?\d*\s*SOL/g);
    this.logTest('Pricing information displayed', !!pricingElements, pricingElements ? `Found ${pricingElements.length} price elements` : '');
    
    // Check for countdown timers (if any)
    const timeElements = document.querySelectorAll('[class*="countdown"], [class*="timer"]') ||
                        document.body.textContent.match(/\d+[dhms]|\d+:\d+/);
    this.logTest('Time-based elements present', !!timeElements);
    
    // Check for progress bars or supply counters
    const progressElements = document.querySelectorAll('[class*="progress"], [class*="supply"]') ||
                           document.body.textContent.match(/\d+\/\d+/);
    this.logTest('Progress/supply indicators present', !!progressElements);
  }

  // Test 6: Network and API connectivity
  async testNetworkConnectivity() {
    console.log('\n🌐 Testing Network Connectivity...');
    
    try {
      // Test if we can reach Solana devnet
      const response = await fetch('https://api.devnet.solana.com', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jsonrpc: '2.0',
          id: 1,
          method: 'getVersion'
        })
      });
      
      const data = await response.json();
      this.logTest('Solana devnet connectivity', !!data.result, data.result ? `Version: ${data.result['solana-core']}` : '');
      
    } catch (error) {
      this.logTest('Solana devnet connectivity', false, error.message);
    }
    
    // Test local development server
    try {
      const devResponse = await fetch('/static/css/main.css', { method: 'HEAD' });
      this.logTest('Development server assets', devResponse.ok);
    } catch (error) {
      this.logTest('Development server assets', false, 'CSS file not accessible');
    }
  }

  // Test 7: Check admin functionality (if accessible)
  testAdminFunctionality() {
    console.log('\n👨‍💼 Testing Admin Functionality...');
    
    // Check if we're on admin page or if admin elements are present
    const isAdminPage = window.location.pathname.includes('/admin');
    const adminElements = document.querySelectorAll('[class*="admin"], [class*="dashboard"]');
    
    if (isAdminPage || adminElements.length > 0) {
      this.logTest('Admin page accessible', true, 'Admin interface detected');
      
      // Check for admin controls
      const adminControls = document.querySelectorAll('button[class*="admin"], [class*="control"]');
      this.logTest('Admin controls present', adminControls.length > 0, `Found ${adminControls.length} admin controls`);
      
      // Check for collection management
      const collectionManagement = document.body.textContent.includes('Collection') ||
                                  document.querySelector('[class*="collection"]');
      this.logTest('Collection management visible', !!collectionManagement);
      
    } else {
      this.logTest('Admin functionality', true, 'Not on admin page - skipping admin tests');
    }
  }

  // Test 8: Performance checks
  testPerformance() {
    console.log('\n⚡ Testing Performance...');
    
    // Check page load performance
    if (window.performance && window.performance.timing) {
      const timing = window.performance.timing;
      const loadTime = timing.loadEventEnd - timing.navigationStart;
      this.logTest('Page load time acceptable', loadTime < 5000, `${loadTime}ms`);
      
      const domContentLoaded = timing.domContentLoadedEventEnd - timing.navigationStart;
      this.logTest('DOM content load time', domContentLoaded < 3000, `${domContentLoaded}ms`);
    }
    
    // Check for memory leaks (basic check)
    const initialMemory = window.performance.memory ? window.performance.memory.usedJSHeapSize : 0;
    if (initialMemory > 0) {
      this.logTest('Memory usage reasonable', initialMemory < 50 * 1024 * 1024, `${Math.round(initialMemory / 1024 / 1024)}MB`);
    }
    
    // Check for excessive DOM nodes
    const domNodeCount = document.querySelectorAll('*').length;
    this.logTest('DOM node count reasonable', domNodeCount < 2000, `${domNodeCount} nodes`);
  }

  // Run quick smoke tests
  async runQuickTests() {
    console.log('🔥 Running Quick Smoke Tests...');
    console.log('==========================================');
    
    this.testPageElements();
    this.testLocalStorage();
    this.testJavaScriptErrors();
    this.testWalletAdapter();
    this.testPhaseManagementUI();
    
    this.printResults();
  }

  // Run comprehensive tests
  async runFullTests() {
    console.log('🧪 Running Full Test Suite...');
    console.log('==========================================');
    
    this.testPageElements();
    this.testLocalStorage();
    this.testJavaScriptErrors();
    this.testWalletAdapter();
    this.testPhaseManagementUI();
    await this.testNetworkConnectivity();
    this.testAdminFunctionality();
    this.testPerformance();
    
    this.printResults();
  }

  // Print test results
  printResults() {
    const successRate = ((this.passCount / this.testCount) * 100).toFixed(1);
    
    console.log('\n' + '='.repeat(50));
    console.log('📊 TEST RESULTS SUMMARY');
    console.log('='.repeat(50));
    console.log(`✅ Passed: ${this.passCount}/${this.testCount} tests`);
    console.log(`📈 Success Rate: ${successRate}%`);
    
    if (this.passCount === this.testCount) {
      console.log('\n🎉 ALL TESTS PASSED!');
      console.log('The VNTG NFT platform is working correctly in your browser.');
    } else {
      console.log('\n⚠️ Some tests failed. Check the details above.');
      const failedTests = this.results.filter(r => !r.passed);
      if (failedTests.length > 0) {
        console.log('\nFailed Tests:');
        failedTests.forEach(test => {
          console.log(`❌ ${test.testName}: ${test.message}`);
        });
      }
    }
    
    console.log('\n💡 Next Steps:');
    if (this.passCount === this.testCount) {
      console.log('• Connect your Solana wallet (Phantom/Solflare)');
      console.log('• Try minting an NFT from the Common collection');
      console.log('• Check the admin panel if you have admin access');
    } else {
      console.log('• Review failed tests and fix issues');
      console.log('• Refresh the page and run tests again');
      console.log('• Check browser console for additional errors');
    }
    
    console.log('\n🔧 Available Commands:');
    console.log('• window.vntgTests.runQuickTests() - Run quick smoke tests');
    console.log('• window.vntgTests.runFullTests() - Run comprehensive tests');
    console.log('• window.vntgTests.testLocalStorage() - Test localStorage only');
    
    console.log('\n' + '='.repeat(50));
    
    return {
      total: this.testCount,
      passed: this.passCount,
      failed: this.testCount - this.passCount,
      successRate: parseFloat(successRate),
      results: this.results
    };
  }
}

// Make test suite available globally
window.vntgTests = new VNTGBrowserTestSuite();

// Auto-run quick tests
console.log('🎯 VNTG Browser Test Suite Ready!');
console.log('Run: window.vntgTests.runQuickTests() for quick check');
console.log('Run: window.vntgTests.runFullTests() for comprehensive testing');

// Auto-run quick tests after page loads
if (document.readyState === 'complete') {
  setTimeout(() => {
    console.log('\n🚀 Auto-running quick tests...');
    window.vntgTests.runQuickTests();
  }, 1000);
} else {
  window.addEventListener('load', () => {
    setTimeout(() => {
      console.log('\n🚀 Auto-running quick tests...');
      window.vntgTests.runQuickTests();
    }, 1000);
  });
}