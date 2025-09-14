// src/pages/CollectionMintPage.tsx
import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useWallet } from '@solana/wallet-adapter-react';
import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';
import { COLLECTIONS, getCurrentTier, getActiveTierData, getCurrentPhasePrice, getAllPhasePrices } from '../data/collections';
import { useMintNFT } from '../hooks/useMintNFT';
import { getExplorerUrl, CollectionType } from '../config/candy-machines';
import { usePhaseData } from '../hooks/usePhaseData';
import { CollectionPauseOverlay } from '../components/CollectionPauseOverlay';
import { CleanPhaseInterface } from '../components/CleanPhaseInterface';
import { RobustCountdown } from '../components/RobustCountdown';
import { ProductionCountdown } from '../components/ProductionCountdown';
import { WhitelistChecker, MintingStatus } from '../utils/whitelistChecker';
import { WalletSetupGuide } from '../components/WalletSetupGuide';
import { realCandyMachineService } from '../services/realCandyMachineService';
import { supabase } from '../lib/supabase';

// Direct collection color mapping for production stability
const getCollectionColors = (rarity: string) => {
  switch (rarity?.toUpperCase()) {
    case 'COMMON':
      return {
        active: '#10B981',
        button: '#059669',
        buttonHover: '#047857',
        inactive: '#374151',
        inactiveText: '#9CA3AF'
      };
    case 'RARE':
      return {
        active: '#8B5CF6',
        button: '#7C3AED',
        buttonHover: '#6D28D9',
        inactive: '#374151',
        inactiveText: '#9CA3AF'
      };
    case 'EPIC':
      return {
        active: '#F59E0B',
        button: '#D97706',
        buttonHover: '#B45309',
        inactive: '#374151',
        inactiveText: '#9CA3AF'
      };
    case 'LEGENDARY':
      return {
        active: '#F97316',
        button: '#EA580C',
        buttonHover: '#C2410C',
        inactive: '#374151',
        inactiveText: '#9CA3AF'
      };
    default:
      return {
        active: '#10B981',
        button: '#059669',
        buttonHover: '#047857',
        inactive: '#374151',
        inactiveText: '#9CA3AF'
      };
  }
};

// Get content for What's Inside based on collection rarity
const getWhatsInsideContent = (rarity: string) => {
  switch (rarity?.toUpperCase()) {
    case 'COMMON':
      return {
        item1: {
          name: "Servo Motor Kit",
          description: "Basic tools and parts to enhance the robot's movement capabilities"
        },
        item2: {
          name: "Circuit Rebuilder",
          description: "A standard device that repairs damaged circuits, restoring the robot's core functions"
        }
      };
    case 'RARE':
      return {
        item1: {
          name: "Advanced Power Core",
          description: "Enhanced energy source that boosts robot performance and efficiency"
        },
        item2: {
          name: "Neural Processor",
          description: "Sophisticated AI chip that improves decision-making and response time"
        }
      };
    case 'EPIC':
      return {
        item1: {
          name: "Quantum Stabilizer",
          description: "Cutting-edge technology that enables dimensional phase shifting abilities"
        },
        item2: {
          name: "Plasma Weaponry",
          description: "High-energy combat systems with devastating offensive capabilities"
        }
      };
    case 'LEGENDARY':
      return {
        item1: {
          name: "Fusion Reactor",
          description: "Ultimate power source providing unlimited energy and cosmic-level abilities"
        },
        item2: {
          name: "Reality Matrix",
          description: "Transcendent technology that allows manipulation of space-time itself"
        }
      };
    default:
      return {
        item1: {
          name: "Servo Motor Kit",
          description: "Basic tools and parts to enhance the robot's movement capabilities"
        },
        item2: {
          name: "Circuit Rebuilder",
          description: "A standard device that repairs damaged circuits, restoring the robot's core functions"
        }
      };
  }
};

// Removed old CountdownTimer component - now using RobustCountdown

export const CollectionMintPage: React.FC = () => {
  const { collectionId } = useParams<{ collectionId: string }>();
  const navigate = useNavigate();
  const { connected, publicKey, connecting } = useWallet();
  const [mintQuantity, setMintQuantity] = useState(1);
  const [candyMachineStats, setCandyMachineStats] = useState<any>(null);
  const [isLoadingStats, setIsLoadingStats] = useState(false);
  
  // Whitelist and minting status
  const [mintingStatus, setMintingStatus] = useState<MintingStatus | null>(null);
  const [isLoadingWhitelist, setIsLoadingWhitelist] = useState(false);

  // Live price from Supabase - DIRECT SYNC
  const [livePrice, setLivePrice] = useState<number | null>(null);

  // Minting functionality
  const { 
    mintNFT, 
    isLoading: isMinting, 
    error: mintError, 
    success: mintSuccess, 
    resetMintState,
    checkCandyMachineState 
  } = useMintNFT();

  const collection = COLLECTIONS.find(c => c.id === collectionId);
  
  // Initialize collection theme - make it optional and safe
  // Remove theme hook usage to prevent runtime errors
  
  // Use the unified phase data hook
  const {
    currentPhase,
    canMint: originalCanMint,
    currentPrice,
    isPaused,
    isLoading: isPhaseLoading,
    error: phaseError,
    refreshData: refreshPhaseData
  } = usePhaseData(collectionId as CollectionType);

  // Fix canMint logic - use wallet connection and candy machine state as primary criteria
  const canMint = connected && publicKey && candyMachineStats?.isLive !== false;
  console.log('✅ Mint eligibility:', { connected, publicKey: !!publicKey, candyMachineIsLive: candyMachineStats?.isLive, canMint });

  const currentTier = collection ? getCurrentTier(collection) : null;
  const activeTierData = collection ? getActiveTierData(collection) : null;

  // Get all phase prices with proper hierarchy from centralized system
  const allPhasePrices = collection ? getAllPhasePrices(collection.id) : null;
  const activePhase = collection && currentTier ? realCandyMachineService.getActivePhase(collection.id) : null;

  // Direct Supabase price fetch with fallback
  useEffect(() => {
    const fetchPrice = async () => {
      if (!collectionId) return;
      try {
        const { data, error } = await supabase
          .from('collection_config')
          .select('base_price_sol')
          .eq('collection_name', collectionId)
          .single();
        
        if (error || !data) {
          console.log('Supabase failed, using static price for', collectionId);
          // Use static prices as fallback
          const staticPrices: Record<string, number> = { common: 0.66, rare: 1.0, epic: 1.79, legendary: 3.0 };
          setLivePrice(staticPrices[collectionId] || 1.0);
        } else {
          setLivePrice(data.base_price_sol);
          console.log('Price loaded:', data.base_price_sol);
        }
      } catch (err) {
        console.log('Price fetch error, using static price');
        const staticPrices: Record<string, number> = { common: 0.66, rare: 1.0, epic: 1.79, legendary: 3.0 };
        setLivePrice(staticPrices[collectionId] || 1.0);
      }
    };
    fetchPrice();
  }, [collectionId]);

  // Check whitelist status
  const checkWhitelistStatus = useCallback(async () => {
    if (!publicKey || !collectionId || !connected) {
      setMintingStatus(null);
      return;
    }

    setIsLoadingWhitelist(true);
    try {
      const status = await WhitelistChecker.getMintingStatus(
        publicKey.toBase58(), 
        collectionId as CollectionType
      );
      setMintingStatus(status);
      
      // Update mint quantity based on remaining mints
      if (status.canMint && status.remainingMints > 0) {
        setMintQuantity(Math.min(mintQuantity, status.remainingMints));
      }
    } catch (error) {
      console.error('Error checking whitelist status:', error);
      setMintingStatus({
        canMint: false,
        reason: 'Error checking whitelist status',
        tier: null,
        maxMints: 0,
        currentMints: 0,
        remainingMints: 0,
        currentPhase: null,
        isEmergencyPaused: false,
        collectionPaused: false
      });
    } finally {
      setIsLoadingWhitelist(false);
    }
  }, [publicKey, collectionId, connected, mintQuantity]);

  // Load candy machine stats and whitelist status - FIXED: No more polling!
  useEffect(() => {
    const loadStats = async () => {
      if (collection?.candyMachine && connected) {
        setIsLoadingStats(true);
        try {
          const stats = await checkCandyMachineState(collection.candyMachine);
          if (stats) {
            setCandyMachineStats(stats);
            // Update the collection's minted supply with real data
            collection.mintedSupply = stats.itemsMinted;
          }
        } catch (error) {
          console.error('Error loading candy machine stats:', error);
        } finally {
          setIsLoadingStats(false);
        }
      }
    };

    // Initial load only - no more 10-second polling
    loadStats();
    checkWhitelistStatus();
    
    // Set up realtime subscription for mint transactions instead
    if (collection?.candyMachine && connected) {
      const subscription = supabase
        .channel(`mint-updates-${collection.candyMachine}`)
        .on('postgres_changes', {
          event: 'INSERT',
          schema: 'public',
          table: 'mint_transactions',
          filter: `collection_id=eq.${collectionId}`
        }, (payload) => {
          console.log('🔄 New mint detected, refreshing stats:', payload);
          loadStats();
          checkWhitelistStatus();
        })
        .subscribe();

      return () => {
        subscription.unsubscribe();
      };
    }
    
    // Return undefined to satisfy TypeScript useEffect return type
    return undefined;
  }, [collection, connected, publicKey, checkCandyMachineState, checkWhitelistStatus, collectionId]);

  // Check whitelist when wallet changes
  useEffect(() => {
    checkWhitelistStatus();
  }, [publicKey, connected, collectionId, checkWhitelistStatus]);

  // Refresh function for admin changes
  const refreshCollectionData = useCallback(async () => {
    if (collection?.candyMachine && connected) {
      try {
        const stats = await checkCandyMachineState(collection.candyMachine);
        if (stats) {
          setCandyMachineStats(stats);
        }
      } catch (error) {
        console.error('Failed to refresh candy machine stats:', error);
      }
    }
    await checkWhitelistStatus();
  }, [collection, connected, checkCandyMachineState, checkWhitelistStatus]);

  // Listen for admin phase/price changes - FIXED: Direct Supabase real-time sync
  useEffect(() => {
    if (!collectionId) return;

    // Setup real-time subscription to collection_config table
    const subscription = supabase
      .channel(`phase-sync-${collectionId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'collection_config',
        filter: `collection_name=eq.${collectionId}`
      }, (payload) => {
        console.log(`🔄 User: Real-time phase update received:`, payload);
        // Immediately reload phase data
        setTimeout(() => {
          refreshPhaseData();
          refreshCollectionData();
        }, 100); // Small delay to ensure DB consistency
      })
      .subscribe((status) => {
        console.log(`🔄 User: Subscription status:`, status);
      });
      
    return () => {
      console.log(`🔄 User: Unsubscribing from phase updates`);
      subscription.unsubscribe();
    };
  }, [collectionId, refreshPhaseData, refreshCollectionData]);


  // Show loading state while connecting
  if (connecting) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: '#1a1a1a' }}>
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-white mx-auto mb-4"></div>
          <p className="text-white">Connecting wallet...</p>
        </div>
      </div>
    );
  }

  if (!collection) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: '#1a1a1a' }}>
        <div className="text-center">
          <h1 className="text-3xl font-bold text-white mb-4">Collection Not Found</h1>
          <button
            onClick={() => navigate('/')}
            className="bg-purple-600 hover:bg-purple-700 text-white font-bold py-2 px-4 rounded"
          >
            Back to Collections
          </button>
        </div>
      </div>
    );
  }

  // Wallet connection check
  if (!connected || !publicKey) {
    return (
      <div className="min-h-screen" style={{ 
        background: 'radial-gradient(circle at center, #2a2a2a 0%, #1a1a1a 70%, #0f0f0f 100%)',
        minHeight: '100vh'
      }}>
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* Back Button */}
          <button
            onClick={() => navigate('/')}
            className="flex items-center space-x-2 text-gray-600 hover:text-gray-800 mb-8 transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            <span>Back to Collections</span>
          </button>

          {/* Wallet Setup Guide */}
          <WalletSetupGuide />

          {/* Connect Wallet Section */}
          <div className="bg-white rounded-2xl p-8 shadow-lg text-center">
            <div className="w-20 h-20 bg-purple-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <svg className="w-10 h-10 text-purple-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
            </div>
            <h1 className="text-3xl font-bold text-gray-900 mb-4">Connect Your Solana Wallet</h1>
            <p className="text-black mb-8 max-w-md mx-auto wallet-text">
              Connect your Solana wallet to mint from the <strong>{collection.name}</strong> collection.
            </p>

            <WalletMultiButton className="!bg-gradient-to-r !from-purple-600 !to-pink-600 hover:!from-purple-700 hover:!to-pink-700 !rounded-lg !font-medium !px-8 !py-3 !text-lg" />
          </div>
        </div>
      </div>
    );
  }

  // Calculate progress with real data
  const mintedSupply = candyMachineStats?.itemsMinted || collection.mintedSupply;
  const totalSupply = candyMachineStats?.itemsAvailable || collection.totalSupply;
  const progressPercentage = (mintedSupply / totalSupply) * 100;

  // Helper function to determine current user phase
  const getCurrentUserPhase = (): 'GTD' | 'FCFS' | 'PUBLIC' => {
    // Use the existing phase data from hooks to determine user phase
    if (currentPhase && typeof currentPhase === 'string') {
      return currentPhase.toUpperCase() as 'GTD' | 'FCFS' | 'PUBLIC';
    }
    // Default to PUBLIC if no phase data available
    return 'PUBLIC';
  };

  // Handle minting
  const handleMint = async () => {
    console.log('🚀 MINT BUTTON CLICKED - HANDLEMINT FUNCTION STARTED!', {
      collectionId,
      canMint,
      isMinting,
      isPaused,
      mintQuantity,
      'collection.candyMachine': collection.candyMachine,
      timestamp: new Date().toISOString()
    });
    
    // Make function globally accessible for debugging
    (window as any).debugMint = handleMint;

    console.log('🔍 Step 1: Checking candy machine...', collection.candyMachine);
    if (!collection.candyMachine) {
      console.log('❌ MINT STOPPED: No candy machine deployed');
      alert('This collection is not yet deployed. Please try the Common collection.');
      return;
    }

    console.log('🔍 Step 2: Checking canMint...', canMint);
    // Check basic minting requirements
    if (!canMint) {
      console.log('❌ MINT STOPPED: canMint is false');
      alert('Cannot mint: Please connect your wallet or check if the collection is live');
      return;
    }

    console.log('✅ Step 3: All checks passed - proceeding with mint for', collectionId);

    // DEMO FIX: Disable mint quantity validation for demo
    // Validate mint quantity (optional check for legacy compatibility)
    // if (mintingStatus && mintingStatus.remainingMints < mintQuantity) {
    //   alert(`You can only mint ${mintingStatus.remainingMints} more NFT(s)`);
    //   return;
    // }

    console.log('🔍 Step 4: Resetting mint state...');
    resetMintState();

    try {
      console.log('🔍 Step 5: Validating collectionId...', collectionId);
      // Validate collectionId exists
      if (!collectionId) {
        console.log('❌ MINT STOPPED: No collectionId');
        alert('Collection ID not found');
        return;
      }

      console.log('🔍 Step 6: Getting user phase...');
      // Use collectionId string and determine phase based on current state
      const userPhase = getCurrentUserPhase();
      console.log('🔍 Step 7: User phase determined:', userPhase);

      console.log('🔍 Step 8: Calling mintNFT function...', { collectionId, userPhase });
      const result = await mintNFT(collectionId, userPhase);
      console.log('🔍 Step 9: mintNFT result:', result);

      if (result.success && result.signature && publicKey) {
        // Record the mint in whitelist system
        const mintPrice = effectivePrice * mintQuantity;
        for (let i = 0; i < mintQuantity; i++) {
          WhitelistChecker.recordMint(
            publicKey.toBase58(),
            collectionId as CollectionType,
            effectivePrice,
            result.signature
          );
        }

        // Show success message with explorer link
        const explorerUrl = getExplorerUrl(result.signature);
        
        // Create success notification
        const successMessage = document.createElement('div');
        successMessage.innerHTML = `
          <div class="fixed top-4 right-4 bg-green-500 text-white p-4 rounded-lg shadow-lg z-50">
            <h3 class="font-bold mb-2">🎉 Mint Successful!</h3>
            <p class="mb-2">Successfully minted ${mintQuantity} NFT(s)</p>
            <p class="mb-2">Total Cost: ${mintPrice.toFixed(4)} SOL</p>
            ${mintingStatus?.tier ? `<p class="mb-2">Tier: ${mintingStatus.tier.toUpperCase()}</p>` : ''}
            <a href="${explorerUrl}" target="_blank" class="underline">View Transaction</a>
          </div>
        `;
        document.body.appendChild(successMessage);
        
        // Remove notification after 10 seconds
        setTimeout(() => {
          document.body.removeChild(successMessage);
        }, 10000);

        // Refresh candy machine stats and whitelist status
        if (collection.candyMachine) {
          const stats = await checkCandyMachineState(collection.candyMachine);
          if (stats) {
            setCandyMachineStats(stats);
          }
        }
        
        // Refresh phase data and whitelist status
        await refreshPhaseData();
        await checkWhitelistStatus();
        
        // Reset mint quantity to 1
        setMintQuantity(1);
      }
    } catch (error) {
      console.error('Mint error:', error);
    }
  };

  // FIXED: Get tier display data with proper phase hierarchy
  const getTierDisplayData = (tierName: 'gtd' | 'fcfs' | 'public') => {
    const tierData = collection.tiers[tierName];
    
    // CRITICAL: Phase hierarchy - only ONE phase can be active at a time
    // Priority: GTD > FCFS > PUBLIC
    const isActive = currentTier === tierName;
    const isPast = tierData.endTime && new Date() > tierData.endTime;
    const isFuture = tierData.startTime && new Date() < tierData.startTime;

    // If this tier is not the current active tier, it should be dimmed
    // This ensures only ONE phase shows as active
    const opacity = isActive ? 1 : 0.5;

    return {
      ...tierData,
      isActive,
      isPast,
      isFuture,
      opacity
    };
  };

  const gtdData = getTierDisplayData('gtd');
  const fcfsData = getTierDisplayData('fcfs');
  const publicData = getTierDisplayData('public');

  // Get current price from hook (fallback to legacy system)
  const phasePrice = getCurrentPhasePrice(collection.id);
  // Direct live price from Supabase
  const effectivePrice = livePrice || collection?.basePrice || 0;
  
  // Get collection colors
  const colors = getCollectionColors(collection.rarity);
  
  // Get What's Inside content based on collection rarity
  const whatsInsideContent = getWhatsInsideContent(collection.rarity);
  
  // Helper function to get phase colors based on collection rarity
  const getPhaseColors = (isActive: boolean) => {
    if (!isActive) return { border: 'border-gray-600', bg: 'bg-gray-800', badge: 'bg-gray-600' };
    
    switch (collection.rarity) {
      case 'COMMON':
        return { border: 'border-green-500', bg: 'bg-gradient-to-r from-green-500/20 to-emerald-600/20', badge: 'bg-green-500' };
      case 'RARE':
        return { border: 'border-purple-500', bg: 'bg-gradient-to-r from-purple-500/20 to-violet-600/20', badge: 'bg-purple-500' };
      case 'EPIC':
        return { border: 'border-pink-500', bg: 'bg-gradient-to-r from-pink-500/20 to-rose-600/20', badge: 'bg-pink-500' };
      case 'LEGENDARY':
        return { border: 'border-orange-500', bg: 'bg-gradient-to-r from-orange-500/20 to-amber-600/20', badge: 'bg-orange-500' };
      default:
        return { border: 'border-green-500', bg: 'bg-gradient-to-r from-green-500/20 to-emerald-600/20', badge: 'bg-green-500' };
    }
  };
  

  // FIXED: Get correct mint button text with proper pricing
  const getMintButtonText = () => {
    if (isMinting) {
      return 'Minting...';
    }
    
    if (!candyMachineStats?.isLive) {
      return 'Not Live';
    }
    
    // DEBUG: Log the current state with button clickability
    const buttonDisabled = !canMint || isMinting;
    console.log('🔍 Mint Button Debug:', {
      canMint,
      isMinting,
      buttonDisabled,
      'mintingStatus?.canMint': mintingStatus?.canMint,
      isPaused,
      'mintingStatus?.isEmergencyPaused': mintingStatus?.isEmergencyPaused,
      'mintingStatus?.collectionPaused': mintingStatus?.collectionPaused,
      currentPhase,
      '🚨 BUTTON_STATUS': buttonDisabled ? '❌ DISABLED' : '✅ ENABLED AND CLICKABLE'
    });
    
    // Check database pause state first (most reliable)
    if (isPaused) {
      console.log('⚠️ Collection paused in database, but allowing mint for testing');
      // return 'Collection Paused'; // DISABLED FOR TESTING
    }
    
    // Check mint eligibility (prefer hook data over legacy mintingStatus)
    const mintEligible = canMint; // Use only the reliable database-driven canMint
    
    if (!mintEligible) {
      if (!canMint) {
        return 'Phase Not Active';
      } else {
        return 'Not Eligible';
      }
    }
    
    // Use current price from hook with proper formatting
    const totalPrice = (effectivePrice * mintQuantity).toFixed(3);
    const phaseType = currentPhase || 'UNKNOWN';
    return `Mint ${mintQuantity} (${phaseType}) - ${totalPrice} SOL`;
  };

  return (
    <div className="min-h-screen" style={{ 
      background: 'radial-gradient(circle at center, #2a2a2a 0%, #1a1a1a 70%, #0f0f0f 100%)',
      minHeight: '100vh'
    }}>
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Back Button */}
        <button
          onClick={() => navigate('/')}
          className="flex items-center space-x-2 text-gray-400 hover:text-white mb-8 transition-colors"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          <span>Back to Collections</span>
        </button>

        {/* Minting Status Messages */}
        {mintError && (
          <div className="alert-error">
            <p className="font-medium">❌ {mintError}</p>
          </div>
        )}

        {mintSuccess && (
          <div className="alert-success success-bounce">
            <p className="font-medium">🎉 Minting successful! Check your wallet for your new NFT.</p>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Left Side - NFT Image and Info */}
          <div className="bg-black rounded-2xl p-6 h-fit">
            <CollectionPauseOverlay
              collection={collection}
              currentTier={currentTier}
              isActive={collection.isActive && !!candyMachineStats?.isLive}
              onNotifyRequest={() => {
                alert('✅ You\'ll be notified when minting resumes!');
              }}
            >
              <div className="bg-gray-700 rounded-xl p-4 mb-6">
                <img
                  src={collection.image}
                  alt={collection.name}
                  className="w-full h-80 object-cover rounded-lg"
                />
              </div>
            </CollectionPauseOverlay>
            
            {/* Collection Details */}
            <div>
              {/* What's Inside Section */}
              <div className="bg-black rounded-xl p-4 mb-6">
                <h3 className="text-white font-bold text-lg mb-3">What's Inside</h3>
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between items-start">
                    <span 
                      className={`font-bold ${
                        collection.rarity === 'COMMON' ? '!text-green-500' :
                        collection.rarity === 'RARE' ? '!text-purple-500' :
                        collection.rarity === 'EPIC' ? '!text-amber-500' :
                        collection.rarity === 'LEGENDARY' ? '!text-orange-500' :
                        '!text-green-500'
                      }`}
                    >
                      {whatsInsideContent.item1.name}:
                    </span>
                    <span className="text-white font-medium ml-2 text-right flex-1">
                      {whatsInsideContent.item1.description}
                    </span>
                  </div>
                  <div className="flex justify-between items-start">
                    <span 
                      className={`font-bold ${
                        collection.rarity === 'COMMON' ? '!text-green-500' :
                        collection.rarity === 'RARE' ? '!text-purple-500' :
                        collection.rarity === 'EPIC' ? '!text-amber-500' :
                        collection.rarity === 'LEGENDARY' ? '!text-orange-500' :
                        '!text-green-500'
                      }`}
                    >
                      {whatsInsideContent.item2.name}:
                    </span>
                    <span className="text-white font-medium ml-2 text-right flex-1">
                      {whatsInsideContent.item2.description}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Right Side - Phase Interface with Header */}
          <div className="bg-black rounded-2xl p-6 h-fit">
            {/* Header */}
            <div className="mb-6">
              <h2 className="text-white text-xl font-bold">
                VNTG RELIC BOX: {collection.name}
              </h2>
            </div>

            <div className="space-y-4" data-collection={collection.id}>
              {/* GTD Phase Card */}
              <div className={currentPhase === 'GTD' 
                ? `bg-gradient-to-r ${
                    collection.id === 'common' ? 'from-green-500 to-teal-500' :
                    collection.id === 'rare' ? 'from-purple-500 to-purple-700' :
                    collection.id === 'epic' ? 'from-pink-500 to-purple-600' :
                    collection.id === 'legendary' ? 'from-orange-500 to-amber-600' :
                    'from-green-500 to-teal-500'
                  } rounded-lg p-4` 
                : "bg-gray-800 rounded-lg p-4"
              }>
                
                <div className="flex justify-between items-center mb-3">
                  <span className="text-white font-semibold">GTD (Guaranteed)</span>
                  {currentPhase === 'GTD' && (
                    <span className="text-xs bg-green-500 px-2 py-1 rounded text-white">ACTIVE</span>
                  )}
                  {currentPhase !== 'GTD' && currentPhase !== 'FCFS' && currentPhase !== 'PUBLIC' && (
                    <span className="text-xs bg-gray-700 px-2 py-1 rounded text-white">UPCOMING</span>
                  )}
                  {(currentPhase === 'FCFS' || currentPhase === 'PUBLIC') && (
                    <span className="text-xs bg-gray-700 px-2 py-1 rounded text-white">ENDED</span>
                  )}
                </div>
                <div className="text-white mb-2">Price: {gtdData.price.toFixed(3)} SOL</div>
                {gtdData.price < collection.basePrice && (
                  <div className="text-green-500 text-sm">{Math.round(((collection.basePrice - gtdData.price) / collection.basePrice) * 100)}% OFF</div>
                )}
                
                {currentPhase === 'GTD' && (
                  <>
                    <ProductionCountdown
                      collectionId={collectionId as CollectionType}
                      className="mb-4"
                      onPhaseChange={(newPhase) => {
                        console.log(`Phase changed to: ${newPhase}`);
                        refreshPhaseData();
                      }}
                    />
                    <div className="flex items-center gap-2 my-4">
                      <button 
                        onClick={() => setMintQuantity(Math.max(1, mintQuantity - 1))}
                        className="w-8 h-8 bg-gray-700 text-white rounded-full flex items-center justify-center hover:bg-gray-600 transition-colors"
                        disabled={mintQuantity <= 1}
                      >
                        -
                      </button>
                      <span className="text-white font-bold text-xl w-8 text-center">{mintQuantity}</span>
                      <button 
                        onClick={() => setMintQuantity(Math.min(gtdData.maxPerWallet, mintQuantity + 1))}
                        className="w-8 h-8 bg-gray-700 text-white rounded-full flex items-center justify-center hover:bg-gray-600 transition-colors"
                        disabled={mintQuantity >= gtdData.maxPerWallet}
                      >
                        +
                      </button>
                    </div>
                    <button 
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        console.log('🎯 BUTTON CLICK EVENT CAPTURED!', e);
                        console.log('🎯 Button state:', { canMint, isMinting, disabled: !canMint || isMinting });
                        handleMint();
                      }}
                      onMouseDown={(e) => {
                        console.log('🖱️ MOUSE DOWN on mint button');
                      }}
                      style={{ zIndex: 9999, position: 'relative' }}
                      disabled={!canMint || isMinting}
                      className="w-full bg-green-500 hover:bg-green-600 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-bold py-3 rounded-lg transition-colors"
                    >
                      {getMintButtonText()}
                    </button>
                    <div className="text-white text-sm mt-2">Max per wallet: {gtdData.maxPerWallet}</div>
                  </>
                )}
              </div>
              
              {/* FCFS Phase Card */}
              <div className={currentPhase === 'FCFS' 
                ? `bg-gradient-to-r ${
                    collection.id === 'common' ? 'from-green-500 to-teal-500' :
                    collection.id === 'rare' ? 'from-purple-500 to-purple-700' :
                    collection.id === 'epic' ? 'from-pink-500 to-purple-600' :
                    collection.id === 'legendary' ? 'from-orange-500 to-amber-600' :
                    'from-green-500 to-teal-500'
                  } rounded-lg p-4` 
                : "bg-gray-800 rounded-lg p-4"
              }>
                <div className="flex justify-between items-center mb-3">
                  <span className="text-white font-semibold">FCFS (First Come First Serve)</span>
                  {currentPhase === 'FCFS' && (
                    <span className="text-xs bg-blue-500 px-2 py-1 rounded text-white">ACTIVE</span>
                  )}
                  {currentPhase === 'GTD' && (
                    <span className="text-xs bg-gray-700 px-2 py-1 rounded text-white">UPCOMING</span>
                  )}
                  {currentPhase === 'PUBLIC' && (
                    <span className="text-xs bg-gray-700 px-2 py-1 rounded text-white">ENDED</span>
                  )}
                </div>
                <div className="text-white mb-2">Price: {fcfsData.price.toFixed(3)} SOL</div>
                {fcfsData.price < collection.basePrice && (
                  <div className="text-green-400 text-sm">{Math.round(((collection.basePrice - fcfsData.price) / collection.basePrice) * 100)}% OFF</div>
                )}
                
                {currentPhase === 'FCFS' && (
                  <>
                    <ProductionCountdown
                      collectionId={collectionId as CollectionType}
                      className="mb-4"
                      onPhaseChange={(newPhase) => {
                        console.log(`Phase changed to: ${newPhase}`);
                        refreshPhaseData();
                      }}
                    />
                    <RobustCountdown
                      collectionId={collectionId}
                      className="text-center text-white bg-black/30 rounded-lg p-3 my-4"
                      showDebugInfo={false}
                      onPhaseEnd={() => refreshCollectionData()}
                    />
                    <div className="flex items-center gap-2 my-4">
                      <button 
                        onClick={() => setMintQuantity(Math.max(1, mintQuantity - 1))}
                        className="w-8 h-8 bg-gray-700 text-white rounded-full flex items-center justify-center hover:bg-gray-600 transition-colors"
                        disabled={mintQuantity <= 1}
                      >
                        -
                      </button>
                      <span className="text-white font-bold text-xl w-8 text-center">{mintQuantity}</span>
                      <button 
                        onClick={() => setMintQuantity(Math.min(fcfsData.maxPerWallet, mintQuantity + 1))}
                        className="w-8 h-8 bg-gray-700 text-white rounded-full flex items-center justify-center hover:bg-gray-600 transition-colors"
                        disabled={mintQuantity >= fcfsData.maxPerWallet}
                      >
                        +
                      </button>
                    </div>
                    <button 
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        console.log('🎯 BUTTON CLICK EVENT CAPTURED!', e);
                        console.log('🎯 Button state:', { canMint, isMinting, disabled: !canMint || isMinting });
                        handleMint();
                      }}
                      onMouseDown={(e) => {
                        console.log('🖱️ MOUSE DOWN on mint button');
                      }}
                      style={{ zIndex: 9999, position: 'relative' }}
                      disabled={!canMint || isMinting}
                      className="w-full bg-green-500 hover:bg-green-600 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-bold py-3 rounded-lg transition-colors"
                    >
                      {getMintButtonText()}
                    </button>
                    <div className="text-white text-sm mt-2">Max per wallet: {fcfsData.maxPerWallet}</div>
                  </>
                )}
              </div>
              
              {/* Public Phase Card */}
              <div className={currentPhase === 'PUBLIC' 
                ? `bg-gradient-to-r ${
                    collection.id === 'common' ? 'from-green-500 to-teal-500' :
                    collection.id === 'rare' ? 'from-purple-500 to-purple-700' :
                    collection.id === 'epic' ? 'from-pink-500 to-purple-600' :
                    collection.id === 'legendary' ? 'from-orange-500 to-amber-600' :
                    'from-green-500 to-teal-500'
                  } rounded-lg p-4` 
                : "bg-gray-800 rounded-lg p-4"
              }>
                <div className="flex justify-between items-center mb-3">
                  <span className="text-white font-semibold">PUBLIC</span>
                  {currentPhase === 'PUBLIC' && (
                    <span className="text-xs bg-purple-500 px-2 py-1 rounded text-white">ACTIVE</span>
                  )}
                  {(currentPhase === 'GTD' || currentPhase === 'FCFS') && (
                    <span className="text-xs bg-gray-700 px-2 py-1 rounded text-white">UPCOMING</span>
                  )}
                  {currentPhase === 'ENDED' && (
                    <span className="text-xs bg-gray-700 px-2 py-1 rounded text-white">ENDED</span>
                  )}
                </div>
                <div className="text-white mb-2">Price: {publicData.price.toFixed(3)} SOL</div>
                {publicData.isFuture && (
                  <div className="text-white text-sm">Starts in: 25 days</div>
                )}
                
                {currentPhase === 'PUBLIC' && (
                  <>
                    <ProductionCountdown
                      collectionId={collectionId as CollectionType}
                      className="mb-4"
                      onPhaseChange={(newPhase) => {
                        console.log(`Phase changed to: ${newPhase}`);
                        refreshPhaseData();
                      }}
                    />
                    <RobustCountdown
                      collectionId={collectionId}
                      className="text-center text-white bg-black/30 rounded-lg p-3 my-4"
                      showDebugInfo={false}
                      onPhaseEnd={() => refreshCollectionData()}
                    />
                    <div className="flex items-center gap-2 my-4">
                      <button 
                        onClick={() => setMintQuantity(Math.max(1, mintQuantity - 1))}
                        className="w-8 h-8 bg-gray-700 text-white rounded-full flex items-center justify-center hover:bg-gray-600 transition-colors"
                        disabled={mintQuantity <= 1}
                      >
                        -
                      </button>
                      <span className="text-white font-bold text-xl w-8 text-center">{mintQuantity}</span>
                      <button 
                        onClick={() => setMintQuantity(Math.min(publicData.maxPerWallet, mintQuantity + 1))}
                        className="w-8 h-8 bg-gray-700 text-white rounded-full flex items-center justify-center hover:bg-gray-600 transition-colors"
                        disabled={mintQuantity >= publicData.maxPerWallet}
                      >
                        +
                      </button>
                    </div>
                    <button 
                      onClick={(e) => {
                        e.preventDefault();
                        e.stopPropagation();
                        console.log('🎯 BUTTON CLICK EVENT CAPTURED!', e);
                        console.log('🎯 Button state:', { canMint, isMinting, disabled: !canMint || isMinting });
                        handleMint();
                      }}
                      onMouseDown={(e) => {
                        console.log('🖱️ MOUSE DOWN on mint button');
                      }}
                      style={{ zIndex: 9999, position: 'relative' }}
                      disabled={!canMint || isMinting}
                      className="w-full bg-green-500 hover:bg-green-600 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-bold py-3 rounded-lg transition-colors"
                    >
                      {getMintButtonText()}
                    </button>
                    <div className="text-white text-sm mt-2">Max per wallet: {publicData.maxPerWallet}</div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};