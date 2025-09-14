// Enhanced Mint Button with proper phase hierarchy
import React, { useState, useEffect } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { Collection, getCurrentTier, getAllPhasePrices, getMintButtonState } from '../data/collections';
import { realCandyMachineService } from '../services/realCandyMachineService';
import { getExplorerUrl } from '../config/candy-machines';

interface EnhancedMintButtonProps {
  collection: Collection;
  quantity?: number;
  onMintSuccess?: (signature: string, quantity: number, cost: number) => void;
  onMintError?: (error: string) => void;
  className?: string;
  disabled?: boolean;
}


export const EnhancedMintButton: React.FC<EnhancedMintButtonProps> = ({
  collection,
  quantity = 1,
  onMintSuccess,
  onMintError,
  className = '',
  disabled = false
}) => {
  const wallet = useWallet();
  const [isMinting, setIsMinting] = useState(false);
  const [candyMachineState, setCandyMachineState] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [notificationSet, setNotificationSet] = useState(false);

  // Get current phase and pricing info with proper hierarchy
  const currentTier = getCurrentTier(collection);
  const allPhasePrices = getAllPhasePrices(collection.id);
  const buttonState = getMintButtonState(collection.id);
  const activePhase = currentTier ? realCandyMachineService.getActivePhase(collection.id) : null;

  // Load candy machine state with contract synchronization
  useEffect(() => {
    const loadCandyMachineState = async () => {
      if (collection.candyMachine && wallet.connected) {
        setIsLoading(true);
        try {
          const state = await realCandyMachineService.getCandyMachineState(collection.candyMachine);
          setCandyMachineState(state);
        } catch (error) {
          console.error('Error loading candy machine state:', error);
        } finally {
          setIsLoading(false);
        }
      }
    };

    loadCandyMachineState();
    
    // Refresh state every 30 seconds for contract sync
    const interval = setInterval(loadCandyMachineState, 30000);
    return () => clearInterval(interval);
  }, [collection.candyMachine, wallet.connected]);

  // Check notification state
  useEffect(() => {
    const notificationKey = `vntg_notify_${collection.id}`;
    setNotificationSet(localStorage.getItem(notificationKey) === 'true');
  }, [collection.id]);

  // Get current price based on active phase (CRITICAL: respects hierarchy)
  const getCurrentPrice = (): number => {
    if (!currentTier || !activePhase) {
      return collection.basePrice;
    }
    
    // Always use the price from the currently active phase
    return activePhase.price;
  };

  const handleNotifyClick = () => {
    const notificationKey = `vntg_notify_${collection.id}`;
    localStorage.setItem(notificationKey, 'true');
    setNotificationSet(true);
    alert('✅ You\'ll be notified when minting resumes!');
  };

  // Get button text based on current state with phase hierarchy
  const getButtonText = (): string => {
    if (!wallet.connected) {
      return 'Connect Wallet';
    }
    
    if (isMinting) {
      return 'Minting...';
    }
    
    if (isLoading) {
      return 'Loading...';
    }
    
    if (!buttonState.canMint) {
      if (buttonState.reason === 'Minting paused') {
        return 'Paused';
      } else if (buttonState.reason === 'Collection inactive') {
        return 'Not Active';
      } else if (buttonState.reason === 'No active phase') {
        return 'Not Started';
      }
      return 'Not Available';
    }
    
    if (!candyMachineState?.isLive) {
      return 'Not Live';
    }
    
    if (candyMachineState?.itemsRemaining === 0) {
      return 'Sold Out';
    }
    
    const currentPrice = getCurrentPrice();
    const totalCost = currentPrice * quantity;
    
    return `Mint ${quantity} for ${totalCost.toFixed(3)} SOL`;
  };

  // Handle mint action with phase validation
  const handleMint = async () => {
    if (!wallet.connected || !wallet.publicKey || !buttonState.canMint) {
      return;
    }
    
    if (!collection.candyMachine) {
      onMintError?.('Collection not deployed yet');
      return;
    }

    if (!activePhase) {
      onMintError?.('No active minting phase');
      return;
    }

    setIsMinting(true);
    
    try {
      const result = await realCandyMachineService.mintNFT(
        wallet,
        collection.id,
        quantity
      );

      if (result.success && result.signature) {
        const totalCost = getCurrentPrice() * quantity;
        onMintSuccess?.(result.signature, quantity, totalCost);
        
        // Refresh candy machine state
        const newState = await realCandyMachineService.getCandyMachineState(collection.candyMachine!);
        setCandyMachineState(newState);
        
        // Show success notification
        showSuccessNotification(result.signature, quantity, totalCost);
      } else {
        onMintError?.(result.error || 'Minting failed');
      }
    } catch (error: any) {
      console.error('Mint error:', error);
      onMintError?.(error.message || 'Minting failed');
    } finally {
      setIsMinting(false);
    }
  };

  // Show success notification
  const showSuccessNotification = (signature: string, quantity: number, cost: number) => {
    const explorerUrl = getExplorerUrl(signature);
    
    // Create and show notification
    const notification = document.createElement('div');
    notification.innerHTML = `
      <div class="fixed top-4 right-4 bg-green-500 text-white p-4 rounded-lg shadow-lg z-50 max-w-sm">
        <h3 class="font-bold mb-2">🎉 Mint Successful!</h3>
        <p class="mb-1">Minted ${quantity} ${collection.name}</p>
        <p class="mb-1">Cost: ${cost.toFixed(3)} SOL</p>
        <p class="mb-2">Phase: ${currentTier?.toUpperCase()}</p>
        <a href="${explorerUrl}" target="_blank" class="text-green-200 hover:text-white underline text-sm">
          View Transaction →
        </a>
      </div>
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
      if (document.body.contains(notification)) {
        document.body.removeChild(notification);
      }
    }, 8000);
  };

  // Determine button state and styling with phase hierarchy
  const isButtonDisabled = disabled || 
    !wallet.connected || 
    isMinting || 
    isLoading || 
    !buttonState.canMint || 
    !candyMachineState?.isLive || 
    candyMachineState?.itemsRemaining === 0;

  const getButtonStyling = (): string => {
    if (isButtonDisabled) {
      return 'bg-gray-600 text-gray-400 cursor-not-allowed';
    }
    
    // Different styling based on current phase (hierarchy respected)
    if (currentTier === 'gtd') {
      return 'bg-gradient-to-r from-green-500 to-emerald-600 hover:from-green-600 hover:to-emerald-700 text-white shadow-lg hover:shadow-xl';
    } else if (currentTier === 'fcfs') {
      return 'bg-gradient-to-r from-blue-500 to-cyan-600 hover:from-blue-600 hover:to-cyan-700 text-white shadow-lg hover:shadow-xl';
    } else if (currentTier === 'public') {
      return 'bg-gradient-to-r from-purple-500 to-pink-600 hover:from-purple-600 hover:to-pink-700 text-white shadow-lg hover:shadow-xl';
    }
    
    return 'bg-gradient-to-r from-gray-500 to-gray-600 hover:from-gray-600 hover:to-gray-700 text-white';
  };

  // Render paused state
  if (!buttonState.canMint) {
    return (
      <div className={`space-y-3 ${className}`}>
        {/* Paused Button */}
        <button
          disabled
          className="font-bold py-3 px-8 rounded-lg transition-all duration-200 w-full bg-gray-600 cursor-not-allowed text-gray-300"
        >
          {getButtonText()}
        </button>
        
        {/* Pause Reason */}
        <div className="text-center p-3 bg-orange-100 border border-orange-300 rounded-lg">
          <p className="text-orange-800 text-sm font-medium">
            {buttonState.reason}
          </p>
        </div>
        
        {/* Notification Button */}
        {!notificationSet ? (
          <button
            onClick={handleNotifyClick}
            className="w-full py-2 px-4 rounded-lg font-medium text-white bg-blue-600 hover:bg-blue-700 transition-all duration-200 text-sm"
          >
            🔔 Notify When Available
          </button>
        ) : (
          <div className="w-full py-2 px-4 rounded-lg bg-green-100 border border-green-300 text-center">
            <span className="text-green-800 text-sm font-medium">
              ✅ Notification Set - We'll email you when minting resumes
            </span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {/* Phase Info */}
      {currentTier && activePhase && (
        <div className="text-xs text-gray-600 text-center">
          <span className="font-medium">{activePhase.name} Phase</span>
          {allPhasePrices[currentTier].discount > 0 && (
            <span className="ml-2 text-green-600">
              ({allPhasePrices[currentTier].discount}% OFF)
            </span>
          )}
        </div>
      )}
      
      {/* Mint Button */}
      <button
        onClick={handleMint}
        disabled={isButtonDisabled}
        className={`
          w-full py-3 px-6 rounded-lg font-bold transition-all duration-200
          ${getButtonStyling()}
          ${className}
        `}
      >
        {getButtonText()}
      </button>
      
      {/* Supply Info */}
      {candyMachineState && (
        <div className="text-xs text-gray-500 text-center">
          {candyMachineState.itemsRemaining} / {candyMachineState.itemsAvailable} remaining
        </div>
      )}
      
      {/* Error State */}
      {!buttonState.canMint && (
        <div className="text-xs text-red-500 text-center">
          {buttonState.reason}
        </div>
      )}
    </div>
  );
};