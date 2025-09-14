// Test script to verify candy machine parsing fix
import { Connection, PublicKey } from '@solana/web3.js';
import { getCurrentRPC, CANDY_MACHINE_CONFIGS } from '../config/candy-machines';

// Test candy machine IDs provided
const CANDY_MACHINES_TO_TEST = {
  common: 'Khgvmq3tQRVJrzXQDtxe2AJbiKN7WwBufiPf3bd9C3h',
  rare: 'EM1XCLFZYQmWLLC64qyKsGEJpNxWfxNbXvsPWhQVghzD',
  epic: 'AbZ9kuZBc2D2t8WSnoBiUb3NoGHYCg4Tc5ZB3u3DfTAs',
  legendary: 'D82X9QRA1ygBnSivvQTBoaTkWaY8QiKChQN2oXoz345B'
};

export async function testCandyMachineParsingFix() {
  console.log('🧪 Testing Candy Machine Parsing Fix');
  console.log('=====================================');
  
  const connection = new Connection(getCurrentRPC(), 'confirmed');
  
  for (const [collectionId, candyMachineId] of Object.entries(CANDY_MACHINES_TO_TEST)) {
    console.log(`\n🔍 Testing ${collectionId.toUpperCase()} Collection`);
    console.log(`   Candy Machine: ${candyMachineId}`);
    
    try {
      const accountInfo = await connection.getAccountInfo(new PublicKey(candyMachineId));
      
      if (!accountInfo) {
        console.log(`❌ Account not found for ${collectionId}`);
        continue;
      }
      
      const data = accountInfo.data;
      console.log(`📊 Account data length: ${data.length} bytes`);
      
      if (data.length >= 24) {
        // Use the FIXED parsing logic
        const itemsRedeemedBytes = data.subarray(8, 16);
        const itemsAvailableBytes = data.subarray(16, 24);
        
        const itemsRedeemed = Number(itemsRedeemedBytes.readBigUInt64LE(0));
        const itemsAvailable = Number(itemsAvailableBytes.readBigUInt64LE(0));
        
        console.log(`✅ Parsed Results:`);
        console.log(`   Items Redeemed: ${itemsRedeemed}`);
        console.log(`   Items Available: ${itemsAvailable}`);
        console.log(`   Items Remaining: ${itemsAvailable - itemsRedeemed}`);
        
        // Config comparison
        const config = CANDY_MACHINE_CONFIGS[collectionId as keyof typeof CANDY_MACHINE_CONFIGS];
        if (config) {
          console.log(`📋 Config Supply: ${config.supply}`);
          console.log(`🔍 Match: ${itemsAvailable === config.supply ? '✅' : '❌'}`);
        }
        
        // Check for the problematic large number
        if (itemsAvailable > 1000000) {
          console.log(`🚨 LARGE NUMBER DETECTED: ${itemsAvailable}`);
          console.log(`   This indicates the parsing offset might still be incorrect`);
        }
        
      } else {
        console.log(`❌ Insufficient data: ${data.length} bytes (need >= 24)`);
      }
      
    } catch (error) {
      console.error(`❌ Error testing ${collectionId}:`, error);
    }
  }
  
  console.log('\n🏁 Test Complete');
}

// Export for browser console testing
if (typeof window !== 'undefined') {
  (window as any).testCandyMachineParsing = testCandyMachineParsingFix;
}