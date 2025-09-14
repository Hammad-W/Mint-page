// Single Active Phase UI Component - Implements the recommended solution
import React, { useState } from 'react';
import { Collection, getCurrentTier, getAllPhasePrices } from '../data/collections';
import { realCandyMachineService } from '../services/realCandyMachineService';
import { EnhancedMintButton } from './EnhancedMintButton';

interface ActivePhaseInterfaceProps {
  collection: Collection;
  currentTier: 'gtd' | 'fcfs' | 'public' | null;
  mintingStatus: any;
  candyMachineStats: any;
  onMintSuccess?: () => void;
}

interface CountdownTimerProps {
  targetDate: Date | null;
  label: string;
}

const CountdownTimer: React.FC<CountdownTimerProps> = ({ targetDate, label }) => {
  const [timeLeft, setTimeLeft] = React.useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
  }>({ days: 0, hours: 0, minutes: 0, seconds: 0 });

  React.useEffect(() => {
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

  const formatTime = (value: number) => value.toString().padStart(2, '0');

  return (
    <span className="text-white font-mono">
      {formatTime(timeLeft.days)}d {formatTime(timeLeft.hours)}h {formatTime(timeLeft.minutes)}m
    </span>
  );
};

export const ActivePhaseInterface: React.FC<ActivePhaseInterfaceProps> = ({
  collection,
  currentTier,
  mintingStatus,
  candyMachineStats,
  onMintSuccess
}) => {
  const [mintQuantity, setMintQuantity] = useState(1);
  
  // Get phase data and pricing from centralized phase manager
  const allPhasePrices = getAllPhasePrices(collection.id);
  const activePhase = currentTier ? realCandyMachineService.getActivePhase(collection.id) : null;

  // If no active phase, show waiting state
  if (!currentTier || !activePhase) {
    return (
      <div className="bg-gray-800 rounded-xl p-8 text-center">
        <div className="text-gray-400 mb-4">
          <svg className="w-16 h-16 mx-auto mb-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <h3 className="text-2xl font-bold text-white mb-2">No Active Phase</h3>
        <p className="text-gray-400 mb-6">
          Minting is currently not available. Check back soon for the next phase.
        </p>
        
        {/* Show next phase preview if available */}
        <div className="text-sm text-gray-500">
          <p>Stay tuned for upcoming minting phases</p>
        </div>
      </div>
    );
  }

  // Get current phase data
  const currentPhaseData = collection.tiers[currentTier];
  const phaseNames = {
    'gtd': 'GTD (Guaranteed)',
    'fcfs': 'FCFS (First Come First Serve)',
    'public': 'Public Mint'
  };

  // Get progress data
  const mintedSupply = candyMachineStats?.itemsMinted || collection.mintedSupply;
  const totalSupply = candyMachineStats?.itemsAvailable || collection.totalSupply;
  const progressPercentage = (mintedSupply / totalSupply) * 100;

  // Get next phase info
  const getNextPhaseInfo = () => {
    if (currentTier === 'gtd') {
      return {
        name: 'FCFS',
        startTime: collection.tiers.fcfs.startTime
      };
    } else if (currentTier === 'fcfs') {
      return {
        name: 'PUBLIC',
        startTime: collection.tiers.public.startTime
      };
    }
    return null;
  };

  const nextPhase = getNextPhaseInfo();

  return (
    <div className="space-y-6">
      {/* Active Phase Header */}
      <div className="bg-gradient-to-r from-green-600 to-blue-600 rounded-xl p-6 text-white">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center space-x-3">
            <div className="w-3 h-3 bg-green-400 rounded-full animate-pulse"></div>
            <h2 className="text-2xl font-bold">{phaseNames[currentTier]} - ACTIVE</h2>
          </div>
          <div className="text-right">
            <div className="text-sm opacity-90">Phase Status</div>
            <div className="text-lg font-bold">🟢 LIVE</div>
          </div>
        </div>

        {/* Phase Details */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <div className="text-sm opacity-90">Current Price</div>
            <div className="text-2xl font-bold">{activePhase.price} SOL</div>
            {allPhasePrices[currentTier].discount > 0 && (
              <div className="text-sm text-green-200">
                {allPhasePrices[currentTier].discount}% OFF
              </div>
            )}
          </div>
          
          <div>
            <div className="text-sm opacity-90">Wallet Limit</div>
            <div className="text-2xl font-bold">{currentPhaseData.maxPerWallet}</div>
            <div className="text-sm opacity-90">NFTs per wallet</div>
          </div>
          
          <div>
            <div className="text-sm opacity-90">Phase Ends</div>
            {currentPhaseData.endTime ? (
              <CountdownTimer targetDate={currentPhaseData.endTime} label="" />
            ) : (
              <div className="text-lg font-bold">No End Time</div>
            )}
          </div>
        </div>
      </div>

      {/* Main Minting Interface */}
      <div className="bg-black text-white rounded-xl p-6">
        {/* Collection Progress */}
        <div className="mb-6">
          <div className="flex justify-between items-center mb-2">
            <span className="text-lg font-semibold">Collection Progress</span>
            <span className="text-xl font-bold">{mintedSupply}/{totalSupply}</span>
          </div>
          <div className="w-full bg-gray-700 rounded-full h-4">
            <div
              className="bg-gradient-to-r from-cyan-400 to-blue-500 h-4 rounded-full transition-all duration-500"
              style={{ width: `${progressPercentage}%` }}
            ></div>
          </div>
          <div className="text-sm text-gray-400 mt-1">
            {progressPercentage.toFixed(1)}% minted
          </div>
        </div>

        {/* Mint Controls */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <div className="text-sm text-gray-400">Minting</div>
            <div className="text-2xl font-bold">{phaseNames[currentTier]}</div>
          </div>

          <div className="flex items-center space-x-4">
            {/* Quantity Controls */}
            <div className="flex items-center space-x-3">
              <button
                onClick={() => setMintQuantity(Math.max(1, mintQuantity - 1))}
                className="w-10 h-10 bg-gray-700 hover:bg-gray-600 text-white rounded-lg font-bold"
                disabled={!mintingStatus?.canMint}
              >
                −
              </button>
              <span className="text-2xl font-bold min-w-[3rem] text-center">{mintQuantity}</span>
              <button
                onClick={() => {
                  const maxAllowed = Math.min(
                    currentPhaseData.maxPerWallet,
                    mintingStatus?.remainingMints || 0
                  );
                  setMintQuantity(Math.min(maxAllowed, mintQuantity + 1));
                }}
                className="w-10 h-10 bg-gray-700 hover:bg-gray-600 text-white rounded-lg font-bold"
                disabled={!mintingStatus?.canMint || mintQuantity >= (mintingStatus?.remainingMints || 0)}
              >
                +
              </button>
            </div>

            {/* Enhanced Mint Button */}
            <EnhancedMintButton
              collection={collection}
              quantity={mintQuantity}
              onMintSuccess={() => {
                onMintSuccess?.();
                setMintQuantity(1);
              }}
              onMintError={(error) => {
                console.error('Mint error:', error);
                alert(`Mint failed: ${error}`);
              }}
              className="px-8 py-3"
            />
          </div>
        </div>

        {/* Phase Status Info */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t border-gray-700">
          <div>
            <div className="text-sm text-gray-400">Your Status</div>
            <div className={`text-sm font-medium ${
              mintingStatus?.canMint ? 'text-green-400' : 'text-red-400'
            }`}>
              {mintingStatus?.reason || 'Checking eligibility...'}
            </div>
            {mintingStatus?.tier && (
              <div className="text-xs text-gray-500 mt-1">
                {mintingStatus.currentMints}/{mintingStatus.maxMints} minted
              </div>
            )}
          </div>
          
          <div>
            <div className="text-sm text-gray-400">Total Cost</div>
            <div className="text-lg font-bold">
              {(mintQuantity * activePhase.price).toFixed(3)} SOL
            </div>
            <div className="text-xs text-gray-500">
              + network fees (~0.01 SOL)
            </div>
          </div>
        </div>
      </div>

      {/* Next Phase Preview */}
      {nextPhase && (
        <div className="bg-gray-800 rounded-xl p-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm text-gray-400">Next Phase</div>
              <div className="text-lg font-semibold text-white">{nextPhase.name}</div>
            </div>
            <div className="text-right">
              <div className="text-sm text-gray-400">Starts in</div>
              {nextPhase.startTime && (
                <CountdownTimer targetDate={nextPhase.startTime} label="" />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};