// Clean 3-Phase Interface - Single card view with all phases (OPTIMIZED VERSION)
import React, { useState, useEffect } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { CollectionType } from '../config/candy-machines';
import { COLLECTIONS } from '../data/collections';
import { useMintNFT } from '../hooks/useMintNFT';
import { useOptimizedPhaseData } from '../hooks/useOptimizedPhaseData';

// Direct collection color mapping for production stability
const getCollectionColors = (collectionId: string) => {
  const rarity = COLLECTIONS.find(c => c.id === collectionId)?.rarity || 'COMMON';
  switch (rarity.toUpperCase()) {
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

// Sequential Countdown Component for specific phases
interface CountdownDisplayProps {
  phase: PhaseData;
  onPhaseEnd?: () => void;
}

const CountdownDisplay: React.FC<CountdownDisplayProps & { collectionId?: string }> = ({ phase, onPhaseEnd, collectionId = 'common' }) => {
  const [countdown, setCountdown] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: false });

  useEffect(() => {
    const updateCountdown = () => {
      const now = new Date();
      // Only show countdown to end time for active phases
      const targetTime = phase.endTime;
      const difference = Math.max(0, targetTime.getTime() - now.getTime());
      
      const totalSeconds = Math.floor(difference / 1000);
      const days = Math.floor(totalSeconds / (24 * 60 * 60));
      const hours = Math.floor((totalSeconds % (24 * 60 * 60)) / (60 * 60));
      const minutes = Math.floor((totalSeconds % (60 * 60)) / 60);
      const seconds = totalSeconds % 60;
      const isExpired = difference <= 0;

      setCountdown({ days, hours, minutes, seconds, isExpired });

      if (isExpired && onPhaseEnd) {
        onPhaseEnd();
      }
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);
    return () => clearInterval(interval);
  }, [phase, onPhaseEnd]);

  const formatCountdown = () => {
    if (countdown.isExpired) {
      return phase.status === 'active' ? 'Phase Ended!' : 'Phase Starting!';
    }

    const parts = [];
    if (countdown.days > 0) parts.push(`${countdown.days}d`);
    if (countdown.hours > 0 || countdown.days > 0) parts.push(`${countdown.hours}h`);
    if (countdown.minutes >= 0) parts.push(`${countdown.minutes}m`);
    parts.push(`${countdown.seconds}s`);
    
    return parts.join(' ');
  };

  const getLabelText = () => {
    return 'Ends in:'; // Always "Ends in:" since this component is only used for active phases
  };

  const getStatusColor = () => {
    if (countdown.isExpired) return 'text-red-600';
    if (countdown.days === 0 && countdown.hours === 0 && countdown.minutes < 5) return 'text-red-600'; // Less than 5 minutes - urgent
    if (countdown.days === 0 && countdown.hours === 0) return 'text-orange-600'; // Less than 1 hour - warning  
    return 'text-green-600';
  };

  return (
    <div className="flex items-center space-x-2 text-sm">
      <span 
        className={`w-2 h-2 rounded-full ${
          countdown.isExpired ? 'bg-red-500' : 
          phase.status !== 'active' ? 'bg-yellow-500' : ''
        }`}
        style={{
          backgroundColor: phase.status === 'active' && !countdown.isExpired ? getCollectionColors(collectionId).active : undefined
        }}
      ></span>
      
      <span className="font-medium text-gray-700">
        {phase.name} - {getLabelText()}
      </span>
      
      <span className={`font-mono font-bold ${getStatusColor()}`}>
        {formatCountdown()}
      </span>
    </div>
  );
};

interface CleanPhaseInterfaceProps {
  collectionId: CollectionType;
  className?: string;
  livePrice?: number | null;
}

interface PhaseData {
  id: string;
  name: 'GTD' | 'FCFS' | 'PUBLIC';
  displayName: string;
  price: number;
  status: 'ended' | 'active' | 'upcoming';
  startTime: Date;
  endTime: Date;
  maxPerWallet: number;
  icon: string;
  phase_type: string;
  collection_id: string;
  is_active: boolean;
}

export const CleanPhaseInterface: React.FC<CleanPhaseInterfaceProps> = ({
  collectionId,
  className = '',
  livePrice
}) => {
  const { connected, publicKey } = useWallet();
  const { mintNFT, mintMultipleNFTs, isLoading: isMinting, checkCollectionStatus } = useMintNFT();
  const [mintQuantity, setMintQuantity] = useState(1);
  const [mintProgress, setMintProgress] = useState<{
    current: number;
    total: number;
    isActive: boolean;
  }>({ current: 0, total: 0, isActive: false });
  
  // Use optimized hook - replaces all manual API calls
  const {
    phases,
    isCollectionPaused,
    userMintedCount,
    isLoading: isLoadingPhases,
    error: phaseError,
    refreshData
  } = useOptimizedPhaseData(collectionId);

  // Show loading state
  if (isLoadingPhases) {
    return (
      <div className={`${className} flex items-center justify-center py-8`}>
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading phase data...</p>
        </div>
      </div>
    );
  }

  // Show error state
  if (phaseError) {
    return (
      <div className={`${className} text-center py-8`}>
        <div className="text-red-500 mb-4">⚠️ Failed to load phase data</div>
        <p className="text-gray-600 mb-4">{phaseError}</p>
        <button
          onClick={refreshData}
          className="px-4 py-2 text-white rounded-lg"
          style={{ backgroundColor: getCollectionColors(collectionId).button }}
        >
          Retry
        </button>
      </div>
    );
  }


  // TASK 3: FIX PRICE DISPLAY BUG - Use live Supabase price when available
  const formatPrice = (price: number): string => {
    return parseFloat(price.toString()).toFixed(3);
  };
  
  // FIXED: Get effective price - respect phase-specific pricing (discounts)
  const getEffectivePrice = (phasePrice: number): number => {
    // Always use the phase-specific price which includes discounts for GTD/FCFS
    // livePrice is the base price and should not override discounted phase prices
    return phasePrice;
  };

  // Remove the old countdown formatting function as we now use RobustCountdown component


  // TASK 6: IMPLEMENT MINT QUANTITY SELECTOR
  const handleQuantityChange = (change: number) => {
    const activePhase = phases.find(p => p.status === 'active');
    if (!activePhase) return;
    
    const remainingMints = Math.max(0, activePhase.maxPerWallet - userMintedCount);
    const newQuantity = Math.max(1, Math.min(mintQuantity + change, remainingMints));
    setMintQuantity(newQuantity);
  };

  // Custom wrapper for mintMultipleNFTs with progress tracking
  const mintMultipleNFTsWithProgress = async (
    collectionId: string,
    quantity: number,
    userPhase: 'GTD' | 'FCFS' | 'PUBLIC' = 'PUBLIC'
  ) => {
    const successfulMints: any[] = [];
    const failedMints: { error: string; index: number }[] = [];
    const signatures: string[] = [];
    const explorerUrls: string[] = [];

    console.log(`🚀 Starting progress-tracked batch mint: ${quantity} NFTs from ${collectionId}`);

    try {
      // Execute individual transactions sequentially with progress updates
      for (let i = 0; i < quantity; i++) {
        console.log(`⚙️ Minting NFT ${i + 1}/${quantity}...`);
        setMintProgress({ current: i, total: quantity, isActive: true });
        
        try {
          const result = await mintNFT(collectionId, userPhase);
          
          if (result.success && result.signature) {
            successfulMints.push(result);
            signatures.push(result.signature);
            if (result.explorerUrl) {
              explorerUrls.push(result.explorerUrl);
            }
            console.log(`✅ NFT ${i + 1} minted successfully: ${result.signature}`);
            setMintProgress({ current: i + 1, total: quantity, isActive: true });
          } else {
            failedMints.push({ error: result.error || 'Unknown error', index: i });
            console.log(`❌ NFT ${i + 1} failed: ${result.error}`);
            // Stop minting on failure to prevent further issues
            break;
          }
          
          // Small delay between transactions to avoid congestion
          if (i < quantity - 1) {
            await new Promise(resolve => setTimeout(resolve, 1000));
          }
          
        } catch (error: any) {
          failedMints.push({ error: error.message || 'Transaction failed', index: i });
          console.log(`❌ NFT ${i + 1} failed with exception:`, error.message);
          // Stop on exception
          break;
        }
      }

      return {
        totalRequested: quantity,
        successfulMints,
        failedMints,
        signatures,
        explorerUrls
      };

    } catch (error) {
      console.error('Error in progress-tracked batch mint:', error);
      throw error;
    }
  };

  const handleMint = async () => {
    console.log('🎯 Mint button clicked for quantity:', mintQuantity);
    console.log('Connected:', connected, 'PublicKey:', publicKey?.toBase58());
    
    if (!connected || !publicKey) {
      console.log('❌ Wallet not connected');
      showToast('Please connect your wallet first', 'error');
      return;
    }

    const collection = COLLECTIONS.find(c => c.id === collectionId);
    console.log('Collection found:', collection?.id);
    if (!collection) {
      console.log('❌ Collection not found for ID:', collectionId);
      showToast('Collection not found', 'error');
      return;
    }

    // Get the active phase to use correct phase type
    const activePhase = phases.find(p => p.status === 'active');
    const phaseType = activePhase?.name || 'PUBLIC';
    console.log('Active phase:', activePhase?.name, 'Using phase type:', phaseType);

    try {
      // Initialize progress tracking
      setMintProgress({ current: 0, total: mintQuantity, isActive: true });

      let result: any;
      
      if (mintQuantity === 1) {
        // Single NFT - use mintNFT for simplicity
        console.log('🚀 Minting single NFT');
        result = await mintNFT(collectionId, phaseType);
        
        if (result.success) {
          setMintProgress({ current: 1, total: 1, isActive: false });
          const totalCost = activePhase ? formatPrice(getEffectivePrice(activePhase.price)) : '0.000';
          
          showToast(
            `✅ Mint Successful!\nVNTG ${collection.rarity} Relic minted\nCost: ${totalCost} SOL`,
            'success',
            result.signature
          );
        } else {
          setMintProgress({ current: 0, total: 0, isActive: false });
          showToast(result.error || 'Minting failed. Please try again.', 'error');
        }
      } else {
        // Multiple NFTs - use mintMultipleNFTs with progress tracking
        console.log(`🚀 Minting ${mintQuantity} NFTs sequentially`);
        
        // Show initial toast about multiple transactions
        showToast(
          `Starting batch mint of ${mintQuantity} NFTs.\nEach NFT requires separate wallet approval.`,
          'success'
        );

        // Create a custom wrapper to track progress
        result = await mintMultipleNFTsWithProgress(collectionId, mintQuantity, phaseType);
        setMintProgress({ current: 0, total: 0, isActive: false });
        
        if (result.successfulMints.length > 0) {
          const totalSuccessful = result.successfulMints.length;
          const totalFailed = result.failedMints.length;
          const actualCost = activePhase ? 
            formatPrice(getEffectivePrice(activePhase.price) * totalSuccessful) : '0.000';
          
          // Create success message with all transaction links
          let successMessage = `✅ Batch Mint Complete!\n${totalSuccessful}/${mintQuantity} NFTs minted successfully\nTotal Cost: ${actualCost} SOL`;
          
          if (totalFailed > 0) {
            successMessage += `\n${totalFailed} NFTs failed to mint`;
          }

          // Show success toast with first transaction link
          showToast(
            successMessage,
            totalFailed > 0 ? 'error' : 'success',
            result.signatures[0] // First transaction
          );

          // Show individual transaction links if multiple
          if (result.signatures.length > 1) {
            setTimeout(() => {
              result.signatures.forEach((signature: string, index: number) => {
                setTimeout(() => {
                  showToast(
                    `Transaction ${index + 1}/${result.signatures.length} completed`,
                    'success',
                    signature
                  );
                }, index * 500); // Stagger toast notifications
              });
            }, 1000);
          }
        } else {
          showToast('All NFT mints failed. Please try again.', 'error');
        }
      }
      
      refreshData(); // Refresh data after mint
      setMintQuantity(1); // Reset quantity
      
    } catch (error) {
      console.error('Mint error:', error);
      setMintProgress({ current: 0, total: 0, isActive: false });
      showToast('Minting failed. Please try again.', 'error');
    }
  };

  // Simple toast notification function
  const showToast = (message: string, type: 'success' | 'error', signature?: string) => {
    const toast = document.createElement('div');
    toast.className = `fixed top-4 right-4 p-4 rounded-lg shadow-lg z-50 max-w-sm transition-all duration-300 ${
      type === 'success' ? 'bg-green-500 text-white' : 'bg-red-500 text-white'
    }`;
    
    const lines = message.split('\n');
    toast.innerHTML = `
      <div class="flex justify-between items-start">
        <div class="flex-1">
          ${lines.map(line => `<div class="${lines.indexOf(line) === 0 ? 'font-bold mb-1' : 'text-sm'}">${line}</div>`).join('')}
          ${signature ? `<a href="https://explorer.solana.com/tx/${signature}?cluster=devnet" target="_blank" class="text-blue-200 hover:text-blue-100 underline text-xs mt-2 block">View Transaction →</a>` : ''}
        </div>
        <button onclick="this.parentElement.parentElement.remove()" class="ml-2 text-white hover:text-gray-200 font-bold text-lg leading-none">×</button>
      </div>
    `;
    
    document.body.appendChild(toast);
    
    // Auto-remove after 8 seconds
    setTimeout(() => {
      if (toast.parentElement) {
        toast.style.opacity = '0';
        toast.style.transform = 'translateX(100%)';
        setTimeout(() => {
          if (toast.parentElement) {
            document.body.removeChild(toast);
          }
        }, 300);
      }
    }, 8000);
  };

  // Phase styling now handled by CSS classes

  const getStatusText = (phase: PhaseData): string => {
    switch (phase.status) {
      case 'ended':
        return 'Phase Ended';
      case 'active':
        return 'ACTIVE';
      case 'upcoming':
        return 'UPCOMING';
      default:
        return 'Unknown';
    }
  };

  const getDiscountPercentage = (originalPrice: number, discountedPrice: number): number => {
    return Math.round(((originalPrice - discountedPrice) / originalPrice) * 100);
  };

  const collection = COLLECTIONS.find(c => c.id === collectionId);
  const basePrice = collection?.basePrice || 1.0;

  return (
    <div 
      className={`${className}`}
      style={{
        width: '420px',
        background: 'linear-gradient(145deg, rgba(30, 32, 64, 0.95) 0%, rgba(45, 47, 90, 0.9) 100%)',
        borderRadius: '16px',
        padding: '1.5rem',
        backdropFilter: 'blur(20px)',
        border: '1px solid rgba(255, 255, 255, 0.08)',
        boxShadow: '0 6px 24px rgba(0, 0, 0, 0.25)'
      }}
    >
      <h2 className="mb-4" style={{ color: 'white', fontSize: '1.375rem', fontWeight: '600', letterSpacing: '-0.025em' }}>
        VNTG RELIC BOX: {collection?.rarity || 'Common'}
      </h2>
      
      <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', maxWidth: '400px', width: '100%' }}>
        {phases.map((phase, index) => {
          const effectivePhasePrice = getEffectivePrice(phase.price);
          const discount = getDiscountPercentage(basePrice, effectivePhasePrice);
          
          return (
            <div 
              key={phase.name}
              className={`rounded-xl transition-all duration-300 ${
                phase.status === 'active' ? 'mb-2' : 'mb-2'
              }`}
              style={{
                background: phase.status === 'active' 
                  ? `linear-gradient(135deg, ${getCollectionColors(collectionId).active} 0%, ${getCollectionColors(collectionId).button} 100%)`
                  : phase.status === 'upcoming'
                  ? 'rgba(55, 65, 81, 0.8)'
                  : 'rgba(45, 55, 72, 0.6)',
                minHeight: phase.status === 'active' ? '200px' : '65px',
                maxHeight: phase.status !== 'active' ? '65px' : 'auto',
                padding: phase.status === 'active' ? '1.25rem' : '0.875rem',
                color: 'white',
                opacity: phase.status === 'active' ? 1 : 0.8,
                boxShadow: phase.status === 'active' 
                  ? `0 10px 30px rgba(0, 0, 0, 0.3), 0 0 0 1px rgba(255, 255, 255, 0.15)`
                  : '0 2px 8px rgba(0, 0, 0, 0.15)',
                border: phase.status === 'active' 
                  ? '1px solid rgba(255, 255, 255, 0.25)'
                  : '1px solid rgba(255, 255, 255, 0.08)'
              }}
            >
              {/* Phase Header */}
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center space-x-3">
                  <span 
                    className="w-3 h-3 rounded-full"
                    style={{
                      backgroundColor: phase.status === 'active' ? 'white' : phase.status === 'upcoming' ? '#facc15' : '#6b7280'
                    }}
                  ></span>
                  <h3 
                    className="font-semibold"
                    style={{ 
                      color: phase.status === 'active' ? 'white' : 'rgba(255,255,255,0.9)',
                      fontSize: phase.status === 'active' ? '1.125rem' : '0.875rem',
                      fontWeight: phase.status === 'active' ? '600' : '500'
                    }}
                  >
                    {phase.displayName}
                  </h3>
                  <span 
                    className="px-2 py-1 rounded text-xs font-medium uppercase"
                    style={{ 
                      backgroundColor: phase.status === 'active' ? 'rgba(255,255,255,0.15)' : 'rgba(255,255,255,0.1)',
                      color: phase.status === 'active' ? 'white' : 'rgba(255,255,255,0.7)',
                      fontSize: '0.75rem',
                      letterSpacing: '0.5px'
                    }}
                  >
                    {getStatusText(phase)}
                  </span>
                </div>
              </div>

              {/* Phase Details */}
              <div className="space-y-2">
                <div>
                  <div className="flex items-center justify-between">
                    <span 
                      className="text-sm font-medium" 
                      style={{ 
                        color: phase.status === 'active' ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.7)',
                        fontSize: phase.status === 'active' ? '0.875rem' : '0.75rem'
                      }}
                    >
                      Price:
                    </span>
                    <div className="text-right">
                      <span 
                        className="font-bold"
                        style={{ 
                          color: phase.status === 'active' ? 'white' : 'rgba(255,255,255,0.8)',
                          fontSize: phase.status === 'active' ? '1.25rem' : '0.875rem',
                          fontWeight: '700'
                        }}
                      >
                        {formatPrice(effectivePhasePrice)} SOL
                      </span>
                      {discount > 0 && phase.status === 'active' && (
                        <span className="ml-2 text-white text-sm opacity-80">({discount}% OFF)</span>
                      )}
                    </div>
                  </div>
                  
                  {/* Countdown Display - ONLY for active phase */}
                  {phase.status === 'active' && (
                    <div className="mt-2">
                      <CountdownDisplay
                        phase={phase}
                        collectionId={collectionId}
                        onPhaseEnd={() => {
                          console.log(`Phase ${phase.name} ended, refreshing data`);
                          refreshData();
                        }}
                      />
                    </div>
                  )}
                  
                  {/* Status Display - for upcoming/ended phases */}
                  {phase.status === 'upcoming' && (
                    <div className="mt-2 text-sm" style={{ color: '#9CA3AF' }}>
                      <span className="w-2 h-2 rounded-full bg-yellow-500 inline-block mr-2"></span>
                      UPCOMING
                    </div>
                  )}
                  
                  {phase.status === 'ended' && (
                    <div className="mt-2 text-sm" style={{ color: '#6B7280' }}>
                      <span className="w-2 h-2 rounded-full bg-gray-400 inline-block mr-2"></span>
                      COMPLETED
                    </div>
                  )}
                </div>

                {/* Mint Controls for Active Phase */}
                {phase.status === 'active' && connected && (
                  <div className="mt-4 p-3 bg-white/10 rounded-lg">
                    <div className="flex items-center justify-between mb-3">
                      <span className="text-white font-medium">Quantity:</span>
                      <div className="flex items-center space-x-3">
                        <button
                          onClick={() => handleQuantityChange(-1)}
                          disabled={mintQuantity <= 1 || isMinting}
                          className="w-8 h-8 bg-white/20 hover:bg-white/30 rounded-full flex items-center justify-center text-white font-bold disabled:opacity-50"
                        >
                          -
                        </button>
                        <span className="text-white font-bold text-lg min-w-[2rem] text-center">
                          {mintQuantity}
                        </span>
                        <button
                          onClick={() => handleQuantityChange(1)}
                          disabled={mintQuantity >= Math.max(0, phase.maxPerWallet - userMintedCount) || isMinting}
                          className="w-8 h-8 bg-white/20 hover:bg-white/30 rounded-full flex items-center justify-center text-white font-bold disabled:opacity-50"
                        >
                          +
                        </button>
                      </div>
                    </div>
                    
                    <button
                      onClick={handleMint}
                      disabled={isMinting || isCollectionPaused || mintProgress.isActive}
                      className={`w-full py-3.5 px-4 rounded-xl font-semibold text-white transition-all duration-200 ${
                        (isMinting || isCollectionPaused || mintProgress.isActive)
                          ? 'bg-gray-500 cursor-not-allowed opacity-60' 
                          : 'hover:shadow-2xl transform hover:scale-[1.02] active:scale-[0.98]'
                      }`}
                      style={{
                        backgroundColor: (isMinting || isCollectionPaused || mintProgress.isActive) 
                          ? undefined 
                          : getCollectionColors(collectionId).button,
                        fontSize: '1rem',
                        fontWeight: '600',
                        letterSpacing: '0.025em'
                      }}
                      onMouseEnter={(e) => {
                        if (!(isMinting || isCollectionPaused || mintProgress.isActive)) {
                          e.currentTarget.style.backgroundColor = getCollectionColors(collectionId).buttonHover;
                          e.currentTarget.style.transform = 'scale(1.02)';
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!(isMinting || isCollectionPaused || mintProgress.isActive)) {
                          e.currentTarget.style.backgroundColor = getCollectionColors(collectionId).button;
                          e.currentTarget.style.transform = 'scale(1)';
                        }
                      }}
                    >
                      {isCollectionPaused ? (
                        'Collection Paused'
                      ) : mintProgress.isActive ? (
                        mintQuantity > 1 ? 
                          `Minting ${mintProgress.current}/${mintProgress.total} NFTs...` :
                          'Minting...'
                      ) : isMinting ? (
                        'Minting...'
                      ) : (
                        `Mint ${mintQuantity} for ${formatPrice(effectivePhasePrice * mintQuantity)} SOL`
                      )}
                    </button>
                    
                    {/* Progress indicator for multi-NFT minting */}
                    {mintProgress.isActive && mintQuantity > 1 && (
                      <div className="mt-3 bg-white/10 rounded-lg p-3">
                        <div className="flex justify-between text-white text-sm mb-2">
                          <span>Progress: {mintProgress.current}/{mintProgress.total}</span>
                          <span>{Math.round((mintProgress.current / mintProgress.total) * 100)}%</span>
                        </div>
                        <div className="w-full bg-white/20 rounded-full h-2">
                          <div 
                            className="h-2 rounded-full transition-all duration-300"
                            style={{ 
                              backgroundColor: getCollectionColors(collectionId).active,
                              width: `${(mintProgress.current / mintProgress.total) * 100}%`
                            }}
                          ></div>
                        </div>
                        <div className="text-white/70 text-xs mt-2 text-center">
                          {mintProgress.current < mintProgress.total ? 
                            'Approve each transaction in your wallet' : 
                            'Almost done...'}
                        </div>
                      </div>
                    )}

                    {/* Information about multiple NFTs */}
                    {mintQuantity > 1 && !mintProgress.isActive && !isMinting && (
                      <div 
                        className="mt-3 rounded-lg p-3"
                        style={{ backgroundColor: `${getCollectionColors(collectionId).active}20` }}
                      >
                        <div 
                          className="text-sm text-center"
                          style={{ color: getCollectionColors(collectionId).active }}
                        >
                          ℹ️ Minting {mintQuantity} NFTs will create {mintQuantity} separate transactions.
                          <br />
                          Each transaction requires wallet approval.
                        </div>
                      </div>
                    )}

                    {isCollectionPaused ? (
                      <div className="text-center text-red-300 text-sm mt-2">
                        ⏸️ Collection minting is currently paused
                      </div>
                    ) : (
                      <div className="text-center text-white/80 text-sm mt-2">
                        Remaining: {Math.max(0, phase.maxPerWallet - userMintedCount)}/{phase.maxPerWallet} NFTs
                      </div>
                    )}
                  </div>
                )}

                {/* Connect Wallet Message */}
                {phase.status === 'active' && !connected && (
                  <div 
                    className="mt-4 p-3 rounded-lg"
                    style={{ backgroundColor: `${getCollectionColors(collectionId).active}20` }}
                  >
                    <p 
                      className="text-sm text-center"
                      style={{ color: getCollectionColors(collectionId).active }}
                    >
                      🔗 Connect your wallet to mint
                    </p>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};