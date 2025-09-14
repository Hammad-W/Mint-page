// src/debug/MintingTester.tsx - Comprehensive Minting Test Component
import React, { useState, useEffect } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';
import { WhitelistChecker } from '../utils/whitelistChecker';

export const MintingTester: React.FC = () => {
  const { connected, publicKey } = useWallet();
  const [testResults, setTestResults] = useState<any[]>([]);
  const [isFixing, setIsFixing] = useState(false);

  const collections = ['common', 'rare', 'epic', 'legendary'];

  // Run comprehensive minting test
  const runMintingTest = async () => {
    if (!publicKey) {
      alert('Please connect your wallet first');
      return;
    }

    const results: any[] = [];
    const walletAddress = publicKey.toBase58();

    console.log('🧪 Running Comprehensive Minting Test...');
    console.log('==========================================');

    for (const collectionId of collections) {
      console.log(`\n🔍 Testing ${collectionId.toUpperCase()} collection:`);
      
      // Check current status from Supabase
      const currentPhase = await WhitelistChecker.getCurrentPhase(collectionId as any);
      const isEmergencyPaused = !(await WhitelistChecker.isMintingGloballyEnabled());
      
      // Get whitelist status
      const mintingStatus = await WhitelistChecker.getMintingStatus(walletAddress, collectionId as any);
      
      const result = {
        collection: collectionId,
        status: {
          currentPhase,
          isEmergencyPaused
        },
        whitelistStatus: mintingStatus,
        canMint: mintingStatus.canMint,
        issues: [] as string[]
      };

      // Identify issues
      if (isEmergencyPaused) {
        result.issues.push('Emergency pause is active');
      }
      if (!currentPhase) {
        result.issues.push('No active phase set');
      }
      if (!mintingStatus.canMint) {
        result.issues.push(`Cannot mint: ${mintingStatus.reason}`);
      }

      results.push(result);

      // Console output
      console.log(`  Status:`);
      console.log(`    Phase: ${currentPhase || '❌ NONE'}`);
      console.log(`    Emergency Pause: ${isEmergencyPaused ? '🚨 YES' : '✅ NO'}`);
      
      console.log(`  Whitelist Status:`);
      console.log(`    Can Mint: ${mintingStatus.canMint ? '✅ YES' : '❌ NO'}`);
      console.log(`    Reason: ${mintingStatus.reason}`);
      console.log(`    Phase: ${mintingStatus.currentPhase || 'NONE'}`);
      console.log(`    Remaining Mints: ${mintingStatus.remainingMints}`);
      
      if (result.issues.length > 0) {
        console.log(`  🚨 Issues Found:`);
        result.issues.forEach(issue => console.log(`    - ${issue}`));
      } else {
        console.log(`  ✅ Collection ready for minting!`);
      }
    }

    setTestResults(results);
    
    console.log('\n📊 Test Summary:');
    console.log('=================');
    const readyCollections = results.filter(r => r.canMint).length;
    console.log(`Ready for minting: ${readyCollections}/${collections.length} collections`);
    
    if (readyCollections === 0) {
      console.log('\n🔧 Run fixAllIssues() to automatically fix all problems');
    }
  };

  // Fix all issues automatically
  const fixAllIssues = () => {
    setIsFixing(true);
    console.log('🔧 Auto-fixing all minting issues...');
    
    // Clear global emergency pause
    localStorage.removeItem('vntg_emergency_paused');
    localStorage.removeItem('vntg_emergency_reason');
    localStorage.removeItem('vntg_maintenance_mode');
    
    collections.forEach(collectionId => {
      console.log(`🔧 Fixing ${collectionId}...`);
      
      // Set both systems as active
      localStorage.setItem(`vntg_active_${collectionId}`, 'true');
      localStorage.setItem(`vntg_minting_enabled_${collectionId}`, 'true');
      
      // Set FCFS phase (allows non-whitelisted minting)
      localStorage.setItem(`vntg_current_phase_${collectionId}`, 'fcfs');
      localStorage.setItem(`vntg_phase_start_time_${collectionId}`, Date.now().toString());
      
      // Clear all pause reasons
      localStorage.removeItem(`vntg_pause_reason_${collectionId}`);
      localStorage.removeItem(`vntg_pause_timestamp_${collectionId}`);
      localStorage.removeItem(`vntg_admin_message_${collectionId}`);
    });
    
    // Notify components
    window.dispatchEvent(new CustomEvent('admin-emergency-toggle'));
    
    console.log('✅ All issues fixed! Re-running test...');
    setTimeout(() => {
      setIsFixing(false);
      runMintingTest();
    }, 1000);
  };

  // Auto-run test when wallet connects
  useEffect(() => {
    if (connected && publicKey) {
      setTimeout(runMintingTest, 1000);
    }
  }, [connected, publicKey]);

  return (
    <div className="bg-gray-800 border border-gray-700 rounded-lg p-6 mb-6">
      <h2 className="text-xl font-bold text-white mb-4">🧪 Minting System Tester</h2>
      
      {!connected ? (
        <div className="text-center">
          <p className="text-gray-400 mb-4">Connect your wallet to test minting status</p>
          <WalletMultiButton />
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex space-x-4">
            <button
              onClick={runMintingTest}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg"
            >
              🧪 Run Test
            </button>
            
            <button
              onClick={fixAllIssues}
              disabled={isFixing}
              className="bg-green-600 hover:bg-green-700 disabled:bg-gray-600 text-white px-4 py-2 rounded-lg"
            >
              {isFixing ? '🔧 Fixing...' : '🔧 Fix All Issues'}
            </button>
          </div>

          {/* Test Results */}
          {testResults.length > 0 && (
            <div className="space-y-3">
              <h3 className="text-lg font-semibold text-white">Test Results:</h3>
              
              {testResults.map((result, index) => (
                <div 
                  key={index}
                  className={`p-4 rounded-lg border-2 ${
                    result.canMint 
                      ? 'bg-green-900 border-green-500' 
                      : 'bg-red-900 border-red-500'
                  }`}
                >
                  <div className="flex justify-between items-start mb-2">
                    <h4 className="font-bold text-white capitalize">{result.collection}</h4>
                    <span className={`px-2 py-1 rounded text-xs font-medium ${
                      result.canMint 
                        ? 'bg-green-100 text-green-800' 
                        : 'bg-red-100 text-red-800'
                    }`}>
                      {result.canMint ? 'READY' : 'BLOCKED'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                    <div>
                      <p className="text-gray-300 font-medium mb-1">Storage Status:</p>
                      <p className={result.localStorage.activeOld ? 'text-green-300' : 'text-red-300'}>
                        Old System: {result.localStorage.activeOld ? '✅' : '❌'}
                      </p>
                      <p className={result.localStorage.activeNew ? 'text-green-300' : 'text-red-300'}>
                        New System: {result.localStorage.activeNew ? '✅' : '❌'}
                      </p>
                      <p className={result.localStorage.currentPhase ? 'text-green-300' : 'text-red-300'}>
                        Phase: {result.localStorage.currentPhase || 'NONE'}
                      </p>
                    </div>

                    <div>
                      <p className="text-gray-300 font-medium mb-1">Minting Status:</p>
                      <p className={result.whitelistStatus.canMint ? 'text-green-300' : 'text-red-300'}>
                        Can Mint: {result.whitelistStatus.canMint ? '✅' : '❌'}
                      </p>
                      <p className="text-gray-300">
                        Remaining: {result.whitelistStatus.remainingMints}
                      </p>
                      <p className="text-gray-300 text-xs">
                        {result.whitelistStatus.reason}
                      </p>
                    </div>
                  </div>

                  {result.issues.length > 0 && (
                    <div className="mt-3 p-2 bg-red-800 rounded">
                      <p className="text-red-300 font-medium text-xs mb-1">Issues Found:</p>
                      {result.issues.map((issue: string, i: number) => (
                        <p key={i} className="text-red-200 text-xs">• {issue}</p>
                      ))}
                    </div>
                  )}
                </div>
              ))}

              {/* Summary */}
              <div className="bg-gray-700 rounded p-3">
                <p className="text-white font-medium">
                  Summary: {testResults.filter(r => r.canMint).length}/{testResults.length} collections ready for minting
                </p>
                <p className="text-gray-300 text-sm mt-1">
                  Wallet: {publicKey?.toBase58().slice(0, 8)}...{publicKey?.toBase58().slice(-8)}
                </p>
              </div>
            </div>
          )}

          {/* Instructions */}
          <div className="bg-blue-900 border border-blue-700 rounded p-3">
            <p className="text-blue-300 text-sm">
              <strong>How to use:</strong><br/>
              1. Click "🧪 Run Test" to check all collections<br/>
              2. If issues found, click "🔧 Fix All Issues" to auto-repair<br/>
              3. Go to collections page to test actual minting<br/>
              4. Open browser console for detailed logs
            </p>
          </div>
        </div>
      )}
    </div>
  );
};