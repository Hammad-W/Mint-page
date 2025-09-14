// frontend/src/pages/ProfilePage.tsx
import React, { useState, useEffect, useCallback } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { supabase } from '../lib/supabase';
import { CANDY_MACHINE_CONFIGS, getExplorerUrl } from '../config/candy-machines';

interface MintedItem {
  id: string;
  name: string;
  collection: string;
  collectionId: string;
  image: string;
  mintedAt: string;
  signature: string;
  priceSol: number;
  explorerUrl: string;
}

interface CollectionStats {
  collectionId: string;
  collectionName: string;
  mintCount: number;
  maxMints: number;
  totalSpentSol: number;
}

export const ProfilePage: React.FC = () => {
  const { connected, publicKey } = useWallet();
  const [mintedItems, setMintedItems] = useState<MintedItem[]>([]);
  const [collectionStats, setCollectionStats] = useState<CollectionStats[]>([]);
  const [totalMinted, setTotalMinted] = useState(0);
  const [totalValue, setTotalValue] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load user's mint history from Supabase
  const loadMintedItems = useCallback(async () => {
    if (!publicKey) return;
    
    setIsLoading(true);
    setError(null);
    
    try {
      const walletAddress = publicKey.toBase58();
      console.log('🔍 ProfilePage: Loading mint data for wallet:', walletAddress);
      console.log('🎯 Expected wallet CN3ZMVy2jDBTX1LNnVxEuZAtxDXKL9LHgZk3QXRMQXqX should have 3 records');

      // Get user's mint records from Supabase
      const { data: mintRecords, error: mintError } = await supabase
        .from('mint_transactions')
        .select('*')
        .eq('wallet_address', walletAddress)
        .order('created_at', { ascending: false });

      // Also test with the known wallet for debugging
      if (walletAddress !== 'CN3ZMVy2jDBTX1LNnVxEuZAtxDXKL9LHgZk3QXRMQXqX') {
        console.log('🔍 DEBUG: Also checking known wallet CN3ZMVy2jDBTX1LNnVxEuZAtxDXKL9LHgZk3QXRMQXqX');
        const { data: testRecords } = await supabase
          .from('mint_transactions')
          .select('*')
          .eq('wallet_address', 'CN3ZMVy2jDBTX1LNnVxEuZAtxDXKL9LHgZk3QXRMQXqX');
        console.log('🔍 DEBUG: Test wallet records:', testRecords?.length || 0);
      }

      if (mintError) {
        console.error('❌ Error fetching mint records:', mintError);
        throw mintError;
      }

      console.log('📊 Raw mint records from database:', mintRecords?.length || 0, 'records found');
      console.log('📋 Raw records:', mintRecords);

      // Get user mint counts by collection (optional, for stats)
      const { data: userMints, error: countsError } = await supabase
        .from('user_mints')
        .select('*')
        .eq('wallet_address', walletAddress);

      if (countsError) {
        console.error('⚠️ Error fetching user mint counts (non-critical):', countsError);
      }

      // Process mint records into display items
      const allMintedItems: MintedItem[] = [];
      let totalValueSOL = 0;

      if (!mintRecords || mintRecords.length === 0) {
        console.log('❌ No mint records found in database for wallet');
        setMintedItems([]);
        setTotalMinted(0);
        setTotalValue(0);
        setCollectionStats([]);
        return;
      }

      mintRecords.forEach((record: any, index: number) => {
        console.log(`🔍 Processing record ${index + 1}:`, record);
        console.log(`   Collection ID: "${record.collection_id}" (type: ${typeof record.collection_id})`);
        console.log(`   Available configs: ${JSON.stringify(Object.keys(CANDY_MACHINE_CONFIGS))}`);

        const config = CANDY_MACHINE_CONFIGS[record.collection_id as keyof typeof CANDY_MACHINE_CONFIGS];
        if (!config) {
          console.error('❌ CRITICAL: No config found for collection:', record.collection_id);
          console.error('   Available collections:', Object.keys(CANDY_MACHINE_CONFIGS));
          console.error('   Record keys:', Object.keys(record));
          console.error('   Full record:', JSON.stringify(record, null, 2));
          return;
        }

        console.log('✅ Found config for collection:', record.collection_id, '→', config.name);

        // Use actual transaction hash if available, or generate explorer URL
        const transactionHash = record.transaction_hash || record.transaction_signature || 'unknown';
        const explorerUrl = transactionHash !== 'unknown' 
          ? getExplorerUrl(transactionHash)
          : `https://explorer.solana.com/address/${config.candyMachineId}?cluster=devnet`;
        
        const mintedItem: MintedItem = {
          id: record.id || `${record.collection_id}_${record.created_at}`,
          name: config.name,
          collection: config.name,
          collectionId: record.collection_id,
          image: `/api/placeholder/300/300?text=${config.symbol}`,
          mintedAt: record.created_at,
          signature: transactionHash,
          priceSol: record.price_paid || config.price,
          explorerUrl
        };
        
        allMintedItems.push(mintedItem);
        totalValueSOL += mintedItem.priceSol;
        console.log('✅ Added item to profile:', config.name, 'Price:', mintedItem.priceSol, 'SOL');
      });

      // Create collection stats
      const statsMap = new Map<string, CollectionStats>();
      
      // Initialize all collections
      Object.entries(CANDY_MACHINE_CONFIGS).forEach(([id, config]) => {
        statsMap.set(id, {
          collectionId: id,
          collectionName: config.name,
          mintCount: 0,
          maxMints: 3,
          totalSpentSol: 0
        });
      });

      // Update with actual mint counts
      (userMints || []).forEach((userMint: any) => {
        const stats = statsMap.get(userMint.collection_id);
        if (stats) {
          stats.mintCount = userMint.minted_count;
        }
      });

      // Update spending by collection
      allMintedItems.forEach(item => {
        const stats = statsMap.get(item.collectionId);
        if (stats) {
          stats.totalSpentSol += item.priceSol;
        }
      });

      console.log('🎯 FINAL PROCESSING RESULTS:');
      console.log(`   Processed ${allMintedItems.length} items successfully`);
      console.log(`   Total value: ${totalValueSOL} SOL`);
      console.log('   Final items:', allMintedItems);

      setMintedItems(allMintedItems);
      setCollectionStats(Array.from(statsMap.values()));
      setTotalMinted(allMintedItems.length);
      setTotalValue(totalValueSOL);

      console.log('🏁 State updated - component should now display NFTs');

    } catch (error: any) {
      console.error('Error loading mint data:', error);
      setError(error.message || 'Failed to load mint history');
      
      // Fallback to localStorage if available
      const totalMintedCount = Object.keys(CANDY_MACHINE_CONFIGS).reduce((total, collectionId) => {
        return total + parseInt(localStorage.getItem(`${collectionId}_minted`) || '0');
      }, 0);
      
      setTotalMinted(totalMintedCount);
      setMintedItems([]);
      setCollectionStats([]);
    } finally {
      setIsLoading(false);
    }
  }, [publicKey]);

  useEffect(() => {
    if (connected && publicKey) {
      loadMintedItems();
      
      // FIXED: Replace 30s polling with realtime subscription
      const walletAddress = publicKey.toBase58();
      
      const subscription = supabase
        .channel(`profile-updates-${walletAddress}`)
        .on('postgres_changes', {
          event: 'INSERT',
          schema: 'public',
          table: 'mint_transactions',
          filter: `wallet_address=eq.${walletAddress}`
        }, (payload) => {
          console.log('🔄 Profile: New mint detected, refreshing profile:', payload);
          loadMintedItems();
        })
        .on('postgres_changes', {
          event: 'UPDATE',
          schema: 'public',
          table: 'user_mints',
          filter: `wallet_address=eq.${walletAddress}`
        }, (payload) => {
          console.log('🔄 Profile: User stats updated:', payload);
          loadMintedItems();
        })
        .subscribe();

      return () => {
        subscription.unsubscribe();
      };
    }
    // Return cleanup function for all code paths
    return () => {};
  }, [connected, publicKey, loadMintedItems]);

  // Refresh function to reload all mint data
  const handleRefresh = useCallback(() => {
    loadMintedItems();
  }, [loadMintedItems]);

  // Listen for new mints and admin changes
  useEffect(() => {
    const handleMintEvent = () => {
      // Delay to allow Supabase update to propagate
      setTimeout(loadMintedItems, 1000);
    };

    const handleAdminEvent = () => {
      loadMintedItems();
    };

    // Listen for mint events
    window.addEventListener('nftMinted', handleMintEvent);
    window.addEventListener('admin-emergency-action', handleAdminEvent);
    window.addEventListener('admin-price-change', handleAdminEvent);
    
    return () => {
      window.removeEventListener('nftMinted', handleMintEvent);
      window.removeEventListener('admin-emergency-action', handleAdminEvent);
      window.removeEventListener('admin-price-change', handleAdminEvent);
    };
  }, [loadMintedItems]);

  if (!connected) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900 flex items-center justify-center">
        <div className="text-center p-8">
          <div className="w-20 h-20 bg-purple-500/20 rounded-full flex items-center justify-center mx-auto mb-6">
            <svg className="w-10 h-10 text-purple-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
          </div>
          <h1 className="text-3xl font-bold text-white mb-4">Connect Your Wallet</h1>
          <p className="text-gray-400">Please connect your wallet to view your NFT collection.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900">
      <div className="container mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-4xl font-bold text-white mb-2">My VNTG Collection</h1>
            <p className="text-gray-300">
              Wallet: {publicKey?.toBase58().slice(0, 8)}...{publicKey?.toBase58().slice(-8)}
            </p>
          </div>
          <button 
            onClick={handleRefresh}
            className="bg-purple-600 hover:bg-purple-700 text-white px-4 py-2 rounded-lg transition-colors"
          >
            🔄 Refresh
          </button>
        </div>

        {/* Loading and Error States */}
        {isLoading && (
          <div className="bg-white/10 backdrop-blur-lg rounded-lg p-8 text-center mb-6">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-purple-600 mx-auto mb-4"></div>
            <div className="text-white">Loading mint history...</div>
          </div>
        )}

        {error && (
          <div className="bg-red-900/50 backdrop-blur-lg rounded-lg p-4 mb-6 border border-red-500">
            <div className="text-red-200">Error: {error}</div>
          </div>
        )}

        {/* Simple Stats - Just NFT Count */}
        <div className="bg-white/10 backdrop-blur-lg rounded-lg p-6 text-center mb-8">
          <div className="text-4xl font-bold text-white mb-2">{totalMinted}</div>
          <div className="text-gray-300 text-lg">VNTG NFTs Owned</div>
          {totalMinted > 0 && (
            <div className="mt-3 text-sm text-green-400">
              Total Value: {totalValue.toFixed(2)} SOL
            </div>
          )}
        </div>


        {/* NFT Grid */}
        <div className="bg-white/10 backdrop-blur-lg rounded-lg p-8">
          <h2 className="text-2xl font-bold text-white mb-6">Your Minted NFTs</h2>
          
          {!isLoading && mintedItems.length === 0 ? (
            /* Empty State */
            <div className="text-center py-12">
              <div className="w-24 h-24 bg-gray-600/50 rounded-full flex items-center justify-center mx-auto mb-6">
                <svg className="w-12 h-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
              </div>
              <h3 className="text-xl font-semibold text-white mb-2">No NFTs Found</h3>
              <p className="text-gray-400 mb-6">
                Database query completed but no items were processed for display.
                {(() => {
                  // console.log('🔍 RENDER: Empty state - mintedItems.length =', mintedItems.length); // EMERGENCY: Disabled render debug log
                  return null;
                })()}              </p>
              <button
                onClick={() => window.location.href = '/'}
                className="bg-purple-600 hover:bg-purple-700 text-white font-bold py-3 px-6 rounded-lg transition-colors"
              >
                Browse Collections
              </button>
            </div>
          ) : !isLoading ? (
            /* NFT Grid */
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {(() => {
                // console.log('🔍 RENDER: NFT Grid - mintedItems.length =', mintedItems.length); // EMERGENCY: Disabled render debug log
                return null;
              })()}
              {mintedItems.map((item) => (
                <div key={item.id} className="bg-white/5 rounded-lg overflow-hidden hover:bg-white/10 transition-colors">
                  <div className="w-full h-48 bg-gradient-to-br from-purple-500 to-blue-500 flex items-center justify-center">
                    <div className="text-center text-white">
                      <div className="text-4xl mb-2">{CANDY_MACHINE_CONFIGS[item.collectionId as keyof typeof CANDY_MACHINE_CONFIGS]?.symbol || 'NFT'}</div>
                      <div className="text-sm opacity-80">{item.collectionId.toUpperCase()}</div>
                    </div>
                  </div>
                  <div className="p-4">
                    <h3 className="font-bold text-lg text-white mb-1">{item.name}</h3>
                    <p className="text-gray-400 text-sm mb-2">{item.collection}</p>
                    <p className="text-gray-500 text-xs mb-3">
                      Minted: {new Date(item.mintedAt).toLocaleDateString()}
                    </p>
                    
                    {/* Single Action Button */}
                    <button 
                      onClick={() => window.open(item.explorerUrl, '_blank')}
                      className="w-full bg-purple-600 hover:bg-purple-700 text-white py-2 px-4 rounded text-sm transition-colors"
                    >
                      🔍 View Collection
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : null}
        </div>

        {/* Debug Info - Remove in production */}
        {process.env.NODE_ENV === 'development' && (
          <div className="mt-8 bg-gray-900/50 backdrop-blur-lg rounded-lg p-4 text-xs text-gray-400">
            <details>
              <summary className="cursor-pointer text-white mb-2">🔍 Debug Info (Dev Only)</summary>
              <div>Wallet: {publicKey?.toBase58()}</div>
              <div>Total Records: {mintedItems.length}</div>
              <div>Loading: {isLoading ? 'Yes' : 'No'}</div>
              <div>Error: {error || 'None'}</div>
            </details>
          </div>
        )}
      </div>
    </div>
  );
};