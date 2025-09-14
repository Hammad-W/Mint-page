// Live Functionality Test for VNTG NFT Platform
// This script validates actual functionality using real imports
// Run this in the browser console when on localhost:3000

console.log('🚀 VNTG Live Functionality Test Starting...');

// Test results storage
window.vntgLiveTestResults = {
  results: [],
  addResult: function(test, passed, message) {
    this.results.push({ test, passed, message, timestamp: new Date().toISOString() });
    const emoji = passed ? '✅' : '❌';
    console.log(`${emoji} ${test}: ${message}`);
  },
  getSummary: function() {
    const passed = this.results.filter(r => r.passed).length;
    const total = this.results.length;
    return { passed, total, successRate: ((passed / total) * 100).toFixed(1) };
  }
};

const testResults = window.vntgLiveTestResults;

// Test 1: Check if phase management system is working
async function testPhaseManagementSystem() {
  console.log('\n🔧 Testing Phase Management System...');
  
  // DEPLOYMENT FIX: Phase management tests moved to UnifiedPhaseService integration
  testResults.addResult('Phase Management System', false, 'Tests will be restored in Task 2 with UnifiedPhaseService');
}

// Test 2: Check pricing system
async function testPricingSystem() {
  console.log('\n💰 Testing Pricing System...');
  
  try {
    const CollectionsModule = await import('../data/collections.js');
    const { COLLECTIONS, getCurrentPhasePrice } = CollectionsModule;
    
    for (const collection of COLLECTIONS) {
      try {
        const phasePrice = getCurrentPhasePrice(collection.id);
        
        const priceValid = phasePrice.price > 0;
        testResults.addResult(`${collection.id} Price Valid`, priceValid, `Price: ${phasePrice.price} SOL`);
        
        const originalPriceValid = phasePrice.originalPrice > 0;
        testResults.addResult(`${collection.id} Original Price Valid`, originalPriceValid, `Original: ${phasePrice.originalPrice} SOL`);
        
        const discountValid = phasePrice.discount >= 0 && phasePrice.discount <= 100;
        testResults.addResult(`${collection.id} Discount Valid`, discountValid, `Discount: ${phasePrice.discount}%`);
        
        const phaseNameValid = phasePrice.phaseName && phasePrice.phaseName.length > 0;
        testResults.addResult(`${collection.id} Phase Name`, phaseNameValid, `Phase: ${phasePrice.phaseName}`);
        
      } catch (error) {
        testResults.addResult(`${collection.id} Pricing`, false, error.message);
      }
    }
    
  } catch (error) {
    testResults.addResult('Pricing System', false, `Import failed: ${error.message}`);
  }
}

// Test 3: Check whitelist system
async function testWhitelistSystem() {
  console.log('\n👥 Testing Whitelist System...');
  
  try {
    const WhitelistModule = await import('../utils/whitelistChecker.js');
    const { WhitelistChecker } = WhitelistModule;
    
    const testWallet = '7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU';
    
    const CollectionsModule = await import('../data/collections.js');
    const { COLLECTIONS } = CollectionsModule;
    
    for (const collection of COLLECTIONS) {
      try {
        const mintingStatus = WhitelistChecker.getMintingStatus(testWallet, collection.id);
        
        const hasCanMint = typeof mintingStatus.canMint === 'boolean';
        testResults.addResult(`${collection.id} CanMint Property`, hasCanMint, `canMint: ${mintingStatus.canMint}`);
        
        const hasReason = typeof mintingStatus.reason === 'string';
        testResults.addResult(`${collection.id} Reason Property`, hasReason, `reason: ${mintingStatus.reason}`);
        
        const validMaxMints = mintingStatus.maxMints >= 0;
        testResults.addResult(`${collection.id} MaxMints Valid`, validMaxMints, `maxMints: ${mintingStatus.maxMints}`);
        
        const validCurrentMints = mintingStatus.currentMints >= 0;
        testResults.addResult(`${collection.id} CurrentMints Valid`, validCurrentMints, `currentMints: ${mintingStatus.currentMints}`);
        
        const validRemainingMints = mintingStatus.remainingMints >= 0;
        testResults.addResult(`${collection.id} RemainingMints Valid`, validRemainingMints, `remainingMints: ${mintingStatus.remainingMints}`);
        
      } catch (error) {
        testResults.addResult(`${collection.id} Whitelist`, false, error.message);
      }
    }
    
  } catch (error) {
    testResults.addResult('Whitelist System', false, `Import failed: ${error.message}`);
  }
}

// Test 4: Check collection data integrity
async function testCollectionDataIntegrity() {
  console.log('\n📊 Testing Collection Data Integrity...');
  
  try {
    const CollectionsModule = await import('../data/collections.js');
    const { COLLECTIONS } = CollectionsModule;
    
    for (const collection of COLLECTIONS) {
      try {
        // Check required fields
        const hasId = !!collection.id;
        testResults.addResult(`${collection.id} Has ID`, hasId, `ID: ${collection.id}`);
        
        const hasName = !!collection.name;
        testResults.addResult(`${collection.id} Has Name`, hasName, `Name: ${collection.name}`);
        
        const hasCandyMachine = !!collection.candyMachine;
        testResults.addResult(`${collection.id} Has CandyMachine`, hasCandyMachine, hasCandyMachine ? 'Present' : 'Missing');
        
        const hasCollectionMint = !!collection.collectionMint;
        testResults.addResult(`${collection.id} Has CollectionMint`, hasCollectionMint, hasCollectionMint ? 'Present' : 'Missing');
        
        const validBasePrice = collection.basePrice > 0;
        testResults.addResult(`${collection.id} Valid BasePrice`, validBasePrice, `${collection.basePrice} SOL`);
        
        const validTotalSupply = collection.totalSupply > 0;
        testResults.addResult(`${collection.id} Valid TotalSupply`, validTotalSupply, `${collection.totalSupply} NFTs`);
        
        // Check tier data
        const tiers = ['gtd', 'fcfs', 'public'];
        for (const tier of tiers) {
          const tierData = collection.tiers[tier];
          
          const validTierPrice = tierData.price > 0;
          testResults.addResult(`${collection.id} ${tier.toUpperCase()} Price Valid`, validTierPrice, `${tierData.price} SOL`);
          
          const validMaxPerWallet = tierData.maxPerWallet > 0;
          testResults.addResult(`${collection.id} ${tier.toUpperCase()} MaxPerWallet Valid`, validMaxPerWallet, `${tierData.maxPerWallet} max`);
        }
        
      } catch (error) {
        testResults.addResult(`${collection.id} Data Integrity`, false, error.message);
      }
    }
    
  } catch (error) {
    testResults.addResult('Collection Data Integrity', false, `Import failed: ${error.message}`);
  }
}

// Test 5: Check localStorage functionality
function testLocalStorageFunctionality() {
  console.log('\n💾 Testing localStorage Functionality...');
  
  try {
    // Test basic localStorage read/write
    const testKey = 'vntg_live_test';
    const testValue = 'test_value_' + Date.now();
    
    localStorage.setItem(testKey, testValue);
    const retrieved = localStorage.getItem(testKey);
    localStorage.removeItem(testKey);
    
    const basicWorks = retrieved === testValue;
    testResults.addResult('localStorage Basic Operations', basicWorks, basicWorks ? 'Read/write works' : 'Failed');
    
    // Check existing VNTG keys
    const allKeys = Object.keys(localStorage);
    const vntgKeys = allKeys.filter(key => key.startsWith('vntg_'));
    testResults.addResult('VNTG localStorage Keys', vntgKeys.length > 0, `Found ${vntgKeys.length} VNTG keys`);
    
    // Test phase-specific localStorage operations
    const testCollectionId = 'common';
    
    // Test phase setting
    localStorage.setItem(`vntg_current_phase_${testCollectionId}`, 'fcfs');
    const phaseSet = localStorage.getItem(`vntg_current_phase_${testCollectionId}`) === 'fcfs';
    testResults.addResult('Phase localStorage', phaseSet, phaseSet ? 'Phase setting works' : 'Phase setting failed');
    
    // Test active status
    localStorage.setItem(`vntg_active_${testCollectionId}`, 'true');
    const activeSet = localStorage.getItem(`vntg_active_${testCollectionId}`) === 'true';
    testResults.addResult('Active Status localStorage', activeSet, activeSet ? 'Active status works' : 'Active status failed');
    
    // Test minting enabled status
    localStorage.setItem(`vntg_minting_enabled_${testCollectionId}`, 'true');
    const mintingSet = localStorage.getItem(`vntg_minting_enabled_${testCollectionId}`) === 'true';
    testResults.addResult('Minting Status localStorage', mintingSet, mintingSet ? 'Minting status works' : 'Minting status failed');
    
  } catch (error) {
    testResults.addResult('localStorage Functionality', false, error.message);
  }
}

// Test 6: Check UI elements presence
function testUIElements() {
  console.log('\n🎨 Testing UI Elements...');
  
  try {
    // Check for React root
    const reactRoot = document.querySelector('#root');
    const hasReactRoot = reactRoot && reactRoot.children.length > 0;
    testResults.addResult('React App Mounted', hasReactRoot, hasReactRoot ? 'App is mounted' : 'App not mounted');
    
    // Check for key navigation elements
    const hasNavigation = document.querySelector('button, a[href], [role="button"]');
    testResults.addResult('Navigation Elements', !!hasNavigation, hasNavigation ? 'Navigation found' : 'No navigation');
    
    // Check for pricing displays
    const hasPricing = document.body.textContent.includes('SOL') || document.querySelector('[class*="price"]');
    testResults.addResult('Pricing Display', !!hasPricing, hasPricing ? 'Pricing visible' : 'No pricing');
    
    // Check for collection references
    const hasCollections = document.body.textContent.includes('VNTG') || document.body.textContent.includes('Collection');
    testResults.addResult('Collection Content', hasCollections, hasCollections ? 'Collection content found' : 'No collection content');
    
    // Check for phase indicators
    const hasPhases = document.body.textContent.match(/(GTD|FCFS|PUBLIC|Phase)/i);
    testResults.addResult('Phase Indicators', !!hasPhases, hasPhases ? 'Phase content found' : 'No phase content');
    
    // Check for wallet connection elements
    const hasWallet = document.body.textContent.includes('Connect') || document.querySelector('[class*="wallet"]');
    testResults.addResult('Wallet Elements', !!hasWallet, hasWallet ? 'Wallet elements found' : 'No wallet elements');
    
  } catch (error) {
    testResults.addResult('UI Elements', false, error.message);
  }
}

// Test 7: Check for JavaScript errors
function testJavaScriptErrors() {
  console.log('\n🐛 Testing for JavaScript Errors...');
  
  try {
    // Check for error boundaries or error messages in DOM
    const errorElements = document.querySelectorAll('[class*="error"], [class*="Error"], .error, .Error');
    const hasVisibleErrors = errorElements.length > 0;
    testResults.addResult('No Visible Errors', !hasVisibleErrors, hasVisibleErrors ? `Found ${errorElements.length} error elements` : 'No error elements');
    
    // Check for React error boundary text
    const hasErrorBoundaryText = document.body.textContent.includes('Something went wrong') || 
                                 document.body.textContent.includes('Error Boundary') ||
                                 document.body.textContent.includes('error occurred');
    testResults.addResult('No Error Boundary Text', !hasErrorBoundaryText, hasErrorBoundaryText ? 'Error boundary text found' : 'No error boundary text');
    
    // Check console for recent errors (basic check)
    const originalError = console.error;
    let errorCount = 0;
    
    console.error = (...args) => {
      errorCount++;
      originalError.apply(console, args);
    };
    
    // Restore after a short delay
    setTimeout(() => {
      console.error = originalError;
      testResults.addResult('No Recent Console Errors', errorCount === 0, errorCount === 0 ? 'No errors detected' : `${errorCount} errors detected`);
    }, 1000);
    
  } catch (error) {
    testResults.addResult('JavaScript Error Check', false, error.message);
  }
}

// Main test runner
async function runAllLiveTests() {
  console.log('🎯 Starting VNTG Live Functionality Tests...');
  console.log('===============================================');
  
  // Clear previous results
  testResults.results = [];
  
  // Run all tests
  await testPhaseManagementSystem();
  await testPricingSystem();
  await testWhitelistSystem();
  await testCollectionDataIntegrity();
  testLocalStorageFunctionality();
  testUIElements();
  testJavaScriptErrors();
  
  // Wait a moment for async tests to complete
  setTimeout(() => {
    const summary = testResults.getSummary();
    
    console.log('\n' + '='.repeat(50));
    console.log('📊 LIVE TEST RESULTS SUMMARY');
    console.log('='.repeat(50));
    console.log(`✅ Passed: ${summary.passed}/${summary.total} tests`);
    console.log(`📈 Success Rate: ${summary.successRate}%`);
    
    if (summary.passed === summary.total) {
      console.log('\n🎉 ALL LIVE TESTS PASSED!');
      console.log('✨ The VNTG NFT platform is functioning correctly!');
      console.log('');
      console.log('🚀 Ready for:');
      console.log('• Wallet connection (Phantom/Solflare)');
      console.log('• NFT minting from collections');
      console.log('• Admin panel access');
      console.log('• Phase management');
    } else {
      console.log('\n⚠️ Some tests failed. Check details above.');
      const failedTests = testResults.results.filter(r => !r.passed);
      if (failedTests.length > 0) {
        console.log('\n❌ Failed Tests:');
        failedTests.forEach(test => {
          console.log(`   • ${test.test}: ${test.message}`);
        });
      }
    }
    
    console.log('\n💡 Next Steps:');
    if (summary.passed === summary.total) {
      console.log('• Visit a collection page (e.g., /mint/common)');
      console.log('• Connect your Solana wallet');
      console.log('• Try the admin panel at /admin');
      console.log('• Test phase transitions');
    } else {
      console.log('• Review failed tests and fix issues');
      console.log('• Check browser console for additional errors');
      console.log('• Refresh page and run tests again');
    }
    
    console.log('\n🔧 Test Commands:');
    console.log('• window.runAllLiveTests() - Run all tests again');
    console.log('• window.vntgLiveTestResults.results - View detailed results');
    console.log('• window.vntgLiveTestResults.getSummary() - Get summary');
    console.log('\n' + '='.repeat(50));
    
    return summary;
  }, 2000);
}

// Make functions available globally
window.runAllLiveTests = runAllLiveTests;
window.testPhaseManagementSystem = testPhaseManagementSystem;
window.testPricingSystem = testPricingSystem;
window.testWhitelistSystem = testWhitelistSystem;

// Auto-run tests
console.log('🎯 VNTG Live Test Suite Ready!');
console.log('Auto-running in 2 seconds...');
console.log('Manual run: window.runAllLiveTests()');

// Auto-run after page is fully loaded
setTimeout(() => {
  if (document.readyState === 'complete') {
    runAllLiveTests();
  } else {
    window.addEventListener('load', () => {
      setTimeout(runAllLiveTests, 1000);
    });
  }
}, 2000);