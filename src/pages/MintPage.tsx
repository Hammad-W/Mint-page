// frontend/src/pages/MintPage.tsx
import React, { useState, useEffect } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';
import { useApp } from '../contexts/AppProvider';
import { BackendCountdown } from '../components/BackendCountdown';

const CountdownTimer: React.FC<{ targetDate: Date | null; label: string }> = ({ 
  targetDate, 
  label 
}) => {
  const [timeLeft, setTimeLeft] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
  }>({ days: 0, hours: 0, minutes: 0, seconds: 0 });

  useEffect(() => {
    if (!targetDate) return;

    const interval = setInterval(() => {
      const now = new Date().getTime();
      const target = new Date(targetDate).getTime();
      const difference = target - now;

      if (difference > 0) {
        setTimeLeft({
          days: Math.floor(difference / (1000 * 60 * 60 * 24)),
          hours: Math.floor((difference % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
          minutes: Math.floor((difference % (1000 * 60 * 60)) / (1000 * 60)),
          seconds: Math.floor((difference % (1000 * 60)) / 1000),
        });
      } else {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0 });
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [targetDate]);

  if (!targetDate) return null;

  return (
    <div className="text-center">
      <h3 className="text-lg font-semibold text-white mb-4">{label}</h3>
      <div className="grid grid-cols-4 gap-4">
        {Object.entries(timeLeft).map(([unit, value]) => (
          <div key={unit} className="bg-black/30 rounded-lg p-3">
            <div className="text-2xl font-bold text-white">{value.toString().padStart(2, '0')}</div>
            <div className="text-xs text-gray-400 uppercase">{unit}</div>
          </div>
        ))}
      </div>
    </div>
  );
};

const TierCard: React.FC<{
  tier: any;
  isActive: boolean;
  isCurrent: boolean;
  userMintCount: number;
}> = ({ tier, isActive, isCurrent, userMintCount }) => {
  const maxMints = tier.maxWallet - userMintCount;
  const canMint = maxMints > 0 && isActive;

  return (
    <div className={`relative p-6 rounded-xl border transition-all duration-300 ${
      isCurrent 
        ? 'bg-gradient-to-br from-purple-900/50 to-blue-900/50 border-purple-500/50 shadow-lg shadow-purple-500/20' 
        : 'bg-black/20 border-gray-700/50 hover:border-gray-600/50'
    }`}>
      {isCurrent && (
        <div className="absolute -top-2 -right-2">
          <div className="bg-gradient-to-r from-purple-500 to-pink-500 text-white text-xs font-bold px-3 py-1 rounded-full">
            LIVE
          </div>
        </div>
      )}
      
      <div className="text-center">
        <h3 className="text-xl font-bold text-white mb-2">{tier.name}</h3>
        <div className="text-3xl font-bold text-purple-400 mb-4">{tier.price} SOL</div>
        
        <div className="space-y-2 text-sm text-gray-400">
          <div>Max per wallet: {tier.maxWallet}</div>
          <div>Your mints: {userMintCount}</div>
          <div className={`font-semibold ${canMint ? 'text-green-400' : 'text-red-400'}`}>
            {canMint ? `Can mint ${maxMints} more` : 'Limit reached'}
          </div>
        </div>

        {tier.startTime && (
          <div className="mt-4 text-xs text-gray-500">
            Starts: {new Date(tier.startTime).toLocaleString()}
          </div>
        )}
        
        {tier.endTime && (
          <div className="text-xs text-gray-500">
            Ends: {new Date(tier.endTime).toLocaleString()}
          </div>
        )}
      </div>
    </div>
  );
};

const MintControls: React.FC = () => {
  const [mintQuantity, setMintQuantity] = useState(1);
  const { connected } = useWallet();
  const { state, canUserMint, getUserMintCount, addToast } = useApp();

  const handleMint = async () => {
    if (!canUserMint()) {
      addToast({
        type: 'error',
        message: 'Unable to mint. Check your eligibility and try again.',
      });
      return;
    }

    // TODO: Implement actual minting logic
    addToast({
      type: 'info',
      message: 'Minting functionality will be implemented in Phase 4',
    });
  };

  if (!connected) {
    return (
      <div className="text-center p-8">
        <h2 className="text-2xl font-bold text-white mb-4">Connect Your Wallet</h2>
        <p className="text-gray-400 mb-6">Connect your Solana wallet to start minting</p>
        <WalletMultiButton className="!bg-gradient-to-r !from-purple-600 !to-pink-600 hover:!from-purple-700 hover:!to-pink-700 !rounded-lg !font-medium !px-8 !py-3" />
      </div>
    );
  }

  if (state.isPaused) {
    return (
      <div className="text-center p-8">
        <div className="w-16 h-16 bg-red-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 9v6m4-6v6m7-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <h2 className="text-2xl font-bold text-white mb-2">Minting Paused</h2>
        <p className="text-gray-400">Minting is temporarily paused. Please check back later.</p>
      </div>
    );
  }

  if (!state.currentTier) {
    return (
      <div className="text-center p-8">
        <div className="w-16 h-16 bg-yellow-500/20 rounded-full flex items-center justify-center mx-auto mb-4">
          <svg className="w-8 h-8 text-yellow-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <h2 className="text-2xl font-bold text-white mb-2">Mint Not Started</h2>
        <p className="text-gray-400 mb-6">No minting tier is currently active. Check the schedule below.</p>
      </div>
    );
  }

  const maxQuantity = Math.min(
    state.currentTier.maxWallet - getUserMintCount(),
    5 // UI limit
  );

  return (
    <div className="space-y-6">
      <div className="text-center">
        <h2 className="text-3xl font-bold text-white mb-2">Mint Your NFTs</h2>
        <p className="text-gray-400">
          {state.currentTier.name} is now live • {state.currentTier.price} SOL each
        </p>
      </div>

      <div className="bg-black/20 rounded-xl p-6 border border-gray-700/50">
        <div className="flex items-center justify-between mb-4">
          <label className="text-white font-medium">Quantity</label>
          <div className="text-sm text-gray-400">
            Max: {maxQuantity}
          </div>
        </div>
        
        <div className="flex items-center space-x-4 mb-6">
          <button
            onClick={() => setMintQuantity(Math.max(1, mintQuantity - 1))}
            disabled={mintQuantity <= 1}
            className="w-10 h-10 rounded-lg bg-gray-700 hover:bg-gray-600 disabled:bg-gray-800 disabled:text-gray-600 text-white font-bold transition-colors"
          >
            −
          </button>
          
          <div className="flex-1">
            <input
              type="number"
              min="1"
              max={maxQuantity}
              value={mintQuantity}
              onChange={(e) => setMintQuantity(Math.min(maxQuantity, Math.max(1, parseInt(e.target.value) || 1)))}
              className="w-full text-center text-2xl font-bold bg-transparent text-white border-none outline-none"
            />
          </div>
          
          <button
            onClick={() => setMintQuantity(Math.min(maxQuantity, mintQuantity + 1))}
            disabled={mintQuantity >= maxQuantity}
            className="w-10 h-10 rounded-lg bg-gray-700 hover:bg-gray-600 disabled:bg-gray-800 disabled:text-gray-600 text-white font-bold transition-colors"
          >
            +
          </button>
        </div>

        <div className="flex items-center justify-between mb-6 p-4 bg-black/30 rounded-lg">
          <span className="text-gray-400">Total Cost:</span>
          <span className="text-2xl font-bold text-white">
            {(state.currentTier.price * mintQuantity).toFixed(2)} SOL
          </span>
        </div>

        <button
          onClick={handleMint}
          disabled={!canUserMint() || mintQuantity === 0 || state.isMinting}
          className="w-full bg-gradient-to-r from-purple-600 to-pink-600 hover:from-purple-700 hover:to-pink-700 disabled:from-gray-600 disabled:to-gray-700 text-white font-bold py-4 px-6 rounded-lg transition-all duration-200 disabled:cursor-not-allowed"
        >
          {state.isMinting ? (
            <div className="flex items-center justify-center space-x-2">
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin"></div>
              <span>Minting...</span>
            </div>
          ) : (
            `Mint ${mintQuantity} NFT${mintQuantity > 1 ? 's' : ''}`
          )}
        </button>
      </div>
    </div>
  );
};

export const MintPage: React.FC = () => {
  const { state, getUserMintCount } = useApp();
  const userMintCount = getUserMintCount();

  // Find next tier start time for countdown
  const getNextTierStart = () => {
    const now = new Date();
    for (const tier of state.mintTiers) {
      if (tier.startTime && new Date(tier.startTime) > now) {
        return { date: tier.startTime, tierName: tier.name };
      }
    }
    return null;
  };

  const nextTier = getNextTierStart();

  return (
    <div className="min-h-screen bg-gradient-to-br from-purple-900 via-blue-900 to-indigo-900">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        {/* Hero Section */}
        <div className="text-center mb-12">
          <h1 className="text-5xl font-bold text-white mb-4">
            {state.nftMetadata.name}
          </h1>
          <p className="text-xl text-gray-300 mb-8 max-w-2xl mx-auto">
            {state.nftMetadata.description}
          </p>
          
          <div className="flex items-center justify-center space-x-8 text-lg">
            <div className="text-center">
              <div className="text-2xl font-bold text-white">
                {state.nftMetadata.totalSupply - state.nftMetadata.mintedSupply}
              </div>
              <div className="text-gray-400">Remaining</div>
            </div>
            <div className="w-px h-12 bg-gray-600"></div>
            <div className="text-center">
              <div className="text-2xl font-bold text-white">
                {state.nftMetadata.mintedSupply}
              </div>
              <div className="text-gray-400">Minted</div>
            </div>
            <div className="w-px h-12 bg-gray-600"></div>
            <div className="text-center">
              <div className="text-2xl font-bold text-white">
                {((state.nftMetadata.mintedSupply / state.nftMetadata.totalSupply) * 100).toFixed(1)}%
              </div>
              <div className="text-gray-400">Complete</div>
            </div>
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-12">
          {/* Left Column - NFT Preview and Info */}
          <div className="space-y-8">
            <div className="hero-image-container">
              <img
                src={state.nftMetadata.image}
                alt={state.nftMetadata.name}
                className="hero-banner-image"
              />
            </div>

            {/* Mint Tiers Overview */}
            <div>
              <h2 className="text-2xl font-bold text-white mb-6">Minting Tiers</h2>
              <div className="grid gap-4">
                {state.mintTiers.map((tier) => (
                  <TierCard
                    key={tier.id}
                    tier={tier}
                    isActive={tier.isActive}
                    isCurrent={state.currentTier?.id === tier.id}
                    userMintCount={userMintCount}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* Right Column - Mint Controls and Countdown */}
          <div className="space-y-8">
            {/* Real-time Backend Countdown */}
            <div className="bg-black/20 rounded-xl p-6 border border-gray-700/50">
              <BackendCountdown 
                collectionId="common"
                label="Current phase countdown:"
              />
            </div>

            {/* Mint Controls */}
            <div className="bg-black/20 rounded-xl border border-gray-700/50">
              <MintControls />
            </div>

            {/* Progress Bar */}
            <div className="bg-black/20 rounded-xl p-6 border border-gray-700/50">
              <div className="flex justify-between items-center mb-2">
                <span className="text-white font-medium">Mint Progress</span>
                <span className="text-gray-400 text-sm">
                  {state.nftMetadata.mintedSupply} / {state.nftMetadata.totalSupply}
                </span>
              </div>
              <div className="w-full bg-gray-700 rounded-full h-3">
                <div
                  className="bg-gradient-to-r from-purple-500 to-pink-500 h-3 rounded-full transition-all duration-500"
                  style={{
                    width: `${(state.nftMetadata.mintedSupply / state.nftMetadata.totalSupply) * 100}%`,
                  }}
                ></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};