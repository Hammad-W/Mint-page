// Quick fix script to run in browser console
// Copy and paste this entire code into your browser console on the NFT mint page

console.log('🔧 VNTG Minting Quick Fix Script');
console.log('================================');

// Collection IDs from your platform
const COLLECTION_IDS = ['common', 'rare', 'epic', 'legendary'];

// Fix function
function fixAllCollections() {
  console.log('🚀 Starting fix for all collections...');
  
  // Clear emergency pause
  localStorage.removeItem('vntg_emergency_paused');
  localStorage.removeItem('vntg_emergency_reason');
  console.log('✅ Cleared emergency pause');
  
  // Fix each collection
  COLLECTION_IDS.forEach(collectionId => {
    console.log(`🔧 Fixing ${collectionId}...`);
    
    // Enable collection in BOTH systems
    localStorage.setItem(`vntg_active_${collectionId}`, 'true');
    localStorage.setItem(`vntg_minting_enabled_${collectionId}`, 'true');
    
    // Set PUBLIC phase (this is what was missing!)
    localStorage.setItem(`vntg_current_phase_${collectionId}`, 'public');
    localStorage.setItem(`vntg_phase_start_time_${collectionId}`, Date.now().toString());
    
    // Clear any pause reasons
    localStorage.removeItem(`vntg_pause_reason_${collectionId}`);
    localStorage.removeItem(`vntg_pause_timestamp_${collectionId}`);
    localStorage.removeItem(`vntg_admin_message_${collectionId}`);
    
    console.log(`✅ Fixed ${collectionId}`);
  });
  
  console.log('🎉 All collections fixed!');
  console.log('📝 Users should now be able to mint in FCFS phase');
  console.log('✅ FCFS and PUBLIC phases now allow non-whitelisted minting');
  console.log('✅ Maximum 5 NFTs per wallet in each phase');
  console.log('🔄 Refresh the page to see changes');
}

// Check current status
function checkStatus() {
  console.log('📊 Current Status:');
  console.log('==================');
  
  const isEmergencyPaused = localStorage.getItem('vntg_emergency_paused') === 'true';
  console.log(`Emergency Pause: ${isEmergencyPaused ? '🚨 ACTIVE' : '✅ Clear'}`);
  
  COLLECTION_IDS.forEach(collectionId => {
    const isActiveOld = localStorage.getItem(`vntg_active_${collectionId}`) === 'true';
    const isActiveNew = localStorage.getItem(`vntg_minting_enabled_${collectionId}`) !== 'false';
    const currentPhase = localStorage.getItem(`vntg_current_phase_${collectionId}`);
    const pauseReason = localStorage.getItem(`vntg_pause_reason_${collectionId}`);
    
    console.log(`\n${collectionId.toUpperCase()}:`);
    console.log(`  Old System (vntg_active): ${isActiveOld ? '✅' : '❌'}`);
    console.log(`  New System (vntg_minting_enabled): ${isActiveNew ? '✅' : '❌'}`);
    console.log(`  Current Phase: ${currentPhase ? `✅ ${currentPhase}` : '❌ NONE'}`);
    if (pauseReason) console.log(`  Pause Reason: ${pauseReason}`);
    
    // Status prediction
    if (!isActiveOld || !isActiveNew) {
      console.log(`  🔮 Users will see: "Collection minting is currently paused"`);
    } else if (!currentPhase) {
      console.log(`  🔮 Users will see: "No active minting phase. Please wait for minting to begin."`);
    } else {
      console.log(`  🔮 Users can mint in ${currentPhase.toUpperCase()} phase`);
    }
  });
}

// Pause a specific collection
function pauseCollection(collectionId) {
  localStorage.setItem(`vntg_active_${collectionId}`, 'false');
  localStorage.setItem(`vntg_minting_enabled_${collectionId}`, 'false');
  localStorage.setItem(`vntg_pause_reason_${collectionId}`, `Paused by admin at ${new Date().toLocaleString()}`);
  console.log(`⏸️ Paused ${collectionId}`);
}

// Resume a specific collection
function resumeCollection(collectionId) {
  localStorage.setItem(`vntg_active_${collectionId}`, 'true');
  localStorage.setItem(`vntg_minting_enabled_${collectionId}`, 'true');
  localStorage.setItem(`vntg_current_phase_${collectionId}`, 'public');
  localStorage.setItem(`vntg_phase_start_time_${collectionId}`, Date.now().toString());
  localStorage.removeItem(`vntg_pause_reason_${collectionId}`);
  console.log(`▶️ Resumed ${collectionId} in PUBLIC phase`);
}

// Export functions to window so they can be called
window.fixAllCollections = fixAllCollections;
window.checkStatus = checkStatus;
window.pauseCollection = pauseCollection;
window.resumeCollection = resumeCollection;

console.log('\n🎯 Available Commands:');
console.log('======================');
console.log('checkStatus()           - Check current minting status');
console.log('fixAllCollections()     - Fix all collections (enable + set PUBLIC phase)');
console.log('pauseCollection("id")   - Pause specific collection (common/rare/epic/legendary)');
console.log('resumeCollection("id")  - Resume specific collection in PUBLIC phase');
console.log('\nExample: pauseCollection("common")');
console.log('Example: resumeCollection("rare")');

// Show current status
checkStatus();