// Comprehensive Phase Indicator - Shows all three phases with status and countdown




import React, { useState, useEffect } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { CollectionType } from '../config/candy-machines';
import { COLLECTIONS } from '../data/collections';
import { useMintNFT } from '../hooks/useMintNFT';
import { usePhaseData } from '../hooks/usePhaseData';

interface ComprehensivePhaseIndicatorProps {
  collectionId: CollectionType;
  className?: string;
  compact?: boolean;
  showMintButton?: boolean;
}

interface PhaseDisplay {
  name: 'GTD' | 'FCFS' | 'PUBLIC';
  displayName: string;
  status: 'ended' | 'active' | 'upcoming';
  startTime: Date;
  endTime: Date;
  price: number;
  discount: number;
  timeRemaining?: string;
  maxPerWallet: number;
}

export const ComprehensivePhaseIndicator: React.FC<ComprehensivePhaseIndicatorProps> = ({
  collectionId,
  className = '',
  compact = false,
  showMintButton = true
}) => {
  const { connected, publicKey } = useWallet();
  const { mintNFT, isLoading: isMinting } = useMintNFT();
  const [currentTime, setCurrentTime] = useState(new Date());
  const [mintQuantity, setMintQuantity] = useState(1);

  // Use unified phase data hook
  const {
    currentPhase,
    canMint,
    currentPrice,
    isLoading,
    error
  } = usePhaseData(collectionId);

  // Update current time every second for countdown
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(timer);
  }, []);

  // Create phase displays based on hook data
  const phases: PhaseDisplay[] = React.useMemo(() => {
    if (!currentPhase) return [];

    // Get base price for the collection
    const basePrices = {
      'common': 0.66,
      'rare': 1.0,
      'epic': 1.79,
      'legendary': 3.0
    };
    const basePrice = basePrices[collectionId] || 1.0;

    // Create a simple phase display showing the current phase
    return [{
      name: currentPhase.toUpperCase() as 'GTD' | 'FCFS' | 'PUBLIC',
      displayName: currentPhase.toUpperCase(),
      status: 'active' as 'ended' | 'active' | 'upcoming',
      startTime: new Date(),
      endTime: new Date(Date.now() + 24 * 60 * 60 * 1000),
      price: currentPrice || basePrice,
      discount: 0,
      timeRemaining: 'Active',
      maxPerWallet: 2
    }];
  }, [currentPhase, currentPrice, collectionId]);

  const formatCountdown = (now: Date, endTime: Date): string => {
    const diff = endTime.getTime() - now.getTime();
    
    if (diff <= 0) return '00:00:00';

    const hours = Math.floor(diff / (1000 * 60 * 60));
    const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((diff % (1000 * 60)) / 1000);

    return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  const getStatusColor = (status: string) => {
    switch (status) {
      case 'ended': return 'bg-gray-400 text-gray-600';
      case 'active': return 'bg-green-500 text-white';
      case 'upcoming': return 'bg-blue-500 text-white';
      default: return 'bg-gray-400 text-gray-600';
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case 'ended': return '✓';
      case 'active': return '🔥';
      case 'upcoming': return '⏰';
      default: return '•';
    }
  };

  const handleMint = async () => {
    if (!connected || !publicKey) {
      alert('Please connect your wallet first');
      return;
    }

    // Check if minting is allowed using hook data
    if (!canMint) {
      alert('Minting is not currently allowed');
      return;
    }

    // Check quantity limits (simplified validation)
    if (mintQuantity > 2) {
      alert(`You can only mint 2 more NFT(s)`);
      return;
    }

    const collection = COLLECTIONS.find(c => c.id === collectionId);
    if (!collection) {
      alert('Collection not found');
      return;
    }

    try {
      // PRODUCTION FIX: Use collectionId string instead of collection object
      const result = await mintNFT(collectionId, 'PUBLIC'); // Default to PUBLIC phase
      if (result.success) {
        alert(`Successfully minted 1 NFT! Transaction: ${result.signature}`);
        // Trigger phase data refresh through the hook
        if (currentPhase) {
          // Hook will handle the refresh
        }
      } else {
        alert(`Minting failed: ${result.error}`);
      }
    } catch (error) {
      console.error('Mint error:', error);
      alert('Minting failed. Please try again.');
    }
  };

  // Handle loading and error states
  if (isLoading) {
    return (
      <div className={`${className} animate-pulse space-y-3`}>
        <div className="h-4 bg-gray-200 rounded w-24"></div>
        <div className="h-12 bg-gray-200 rounded"></div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={`${className} p-4 bg-red-100 border border-red-300 rounded-lg`}>
        <p className="text-red-800">Error loading phase data: {error}</p>
      </div>
    );
  }

  if (compact) {
    // Compact view - show only active phase with countdown
    const activePhase = phases.find(p => p.status === 'active');
    if (!activePhase) return (
      <div className={`${className} flex items-center justify-center space-x-2`}>
        <span className="text-gray-400 text-sm">No Active Phase</span>
      </div>
    );

    return (
      <div className={`${className} flex items-center justify-center space-x-2 text-center`}>
        <span className="text-green-400 font-bold text-sm">🔥 {activePhase.name}</span>
        {activePhase.timeRemaining && (
          <span className="bg-red-500 text-white px-2 py-1 rounded text-xs font-mono animate-pulse">
            {activePhase.timeRemaining}
          </span>
        )}
      </div>
    );
  }

  return (
    <div className={`${className} space-y-3`}>
      <h3 className="text-lg font-bold text-white mb-3">Phase Timeline</h3>
      
      {phases.map((phase, index) => (
        <div 
          key={phase.name}
          className={`border rounded-lg p-4 transition-all duration-300 ${
            phase.status === 'active' 
              ? 'border-green-500 bg-green-900/30 shadow-lg' 
              : phase.status === 'ended'
              ? 'border-gray-500 bg-gray-800/30 opacity-75'
              : 'border-blue-500 bg-blue-900/30'
          }`}
        >
          {/* Phase Header */}
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center space-x-2">
              <span className="text-lg">{getStatusIcon(phase.status)}</span>
              <h4 className={`font-semibold ${
                phase.status === 'ended' ? 'text-gray-400' : 'text-white'
              }`}>
                {phase.displayName}
              </h4>
              <span className={`px-2 py-1 rounded-full text-xs font-bold ${getStatusColor(phase.status)}`}>
                {phase.status.toUpperCase()}
              </span>
            </div>
            
            {/* Countdown for active phase */}
            {phase.status === 'active' && phase.timeRemaining && (
              <div className="flex items-center space-x-2">
                <span className="text-sm text-gray-300">Ends in:</span>
                <span className="bg-red-500 text-white px-3 py-1 rounded font-mono text-lg font-bold animate-pulse">
                  {phase.timeRemaining}
                </span>
              </div>
            )}
          </div>

          {/* Phase Details */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 text-sm">
            <div>
              <span className="text-gray-400">Price:</span>
              <div className="font-bold text-lg text-white">
                {phase.price.toFixed(3)} SOL
                {phase.discount > 0 && (
                  <span className="ml-2 text-green-400 text-sm">
                    ({phase.discount}% OFF)
                  </span>
                )}
              </div>
            </div>
            
            <div>
              <span className="text-gray-400">Max per Wallet:</span>
              <div className="font-bold text-white">{phase.maxPerWallet}</div>
            </div>
            
            <div>
              <span className="text-gray-400">Start Time:</span>
              <div className="font-medium text-gray-200">
                {phase.startTime.toLocaleDateString()} {phase.startTime.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
              </div>
            </div>
            
            <div>
              <span className="text-gray-400">End Time:</span>
              <div className="font-medium text-gray-200">
                {phase.endTime.toLocaleDateString()} {phase.endTime.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
              </div>
            </div>
          </div>

          {/* Progress bar for ended phases */}
          {phase.status === 'ended' && (
            <div className="mt-3">
              <div className="w-full bg-gray-600 rounded-full h-2">
                <div className="bg-gray-400 h-2 rounded-full w-full"></div>
              </div>
              <span className="text-xs text-gray-400 mt-1 block">Phase Completed</span>
            </div>
          )}

          {/* Progress bar for active phases */}
          {phase.status === 'active' && (
            <div className="mt-3">
              <div className="w-full bg-green-900 rounded-full h-2">
                <div className="bg-green-500 h-2 rounded-full animate-pulse" style={{
                  width: `${Math.min(100, ((currentTime.getTime() - phase.startTime.getTime()) / (phase.endTime.getTime() - phase.startTime.getTime())) * 100)}%`
                }}></div>
              </div>
              <span className="text-xs text-green-400 mt-1 block">Phase Active - Mint Now!</span>
              
              {/* Mint Controls for Active Phase */}
              {showMintButton && connected && (
                <div className="mt-4 p-4 bg-green-50 rounded-lg border border-green-200">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="font-semibold text-green-800">Mint NFTs</h4>
                    <div className="flex items-center space-x-2">
                      <label className="text-sm text-green-700">Quantity:</label>
                      <select 
                        value={mintQuantity}
                        onChange={(e) => setMintQuantity(Number(e.target.value))}
                        className="border border-green-300 rounded px-2 py-1 text-sm"
                        disabled={isMinting}
                      >
                        {[...Array(Math.min(phase.maxPerWallet, 10))].map((_, i) => (
                          <option key={i + 1} value={i + 1}>{i + 1}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                  
                  <div className="flex items-center justify-between">
                    <div className="text-sm text-green-700">
                      <div>Price: {(phase.price * mintQuantity).toFixed(3)} SOL</div>
                      <div>Max per wallet: {phase.maxPerWallet}</div>
                    </div>
                    
                    <button
                      onClick={handleMint}
                      disabled={isMinting || !canMint}
                      className={`px-4 py-2 rounded-lg font-bold text-white transition-all ${
                        isMinting || !canMint
                          ? 'bg-gray-400 cursor-not-allowed' 
                          : 'bg-green-600 hover:bg-green-700 hover:shadow-lg transform hover:scale-105'
                      }`}
                    >
                      {isMinting ? 'Minting...' : `Mint ${mintQuantity} NFT${mintQuantity > 1 ? 's' : ''}`}
                    </button>
                  </div>
                </div>
              )}
              
              {/* Connect Wallet Message */}
              {showMintButton && !connected && (
                <div className="mt-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
                  <p className="text-blue-800 text-sm text-center">
                    🔗 Connect your wallet to mint NFTs
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      ))}
      
      {/* Emergency status */}
      {/* DEPLOYMENT FIX: Emergency status checking moved to UnifiedPhaseService */}
      {false && (
        <div className="border border-red-500 bg-red-50 rounded-lg p-4">
          <div className="flex items-center space-x-2">
            <span className="text-red-500 text-lg">🚨</span>
            <span className="font-bold text-red-700">Emergency Pause Active</span>
          </div>
          <p className="text-red-600 text-sm mt-1">All minting has been temporarily paused by administrators.</p>
        </div>
      )}
    </div>
  );
};