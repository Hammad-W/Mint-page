// frontend/src/components/MintComponent.tsx
// UNIFIED SYSTEM - Uses database-driven phase management

import React, { useEffect, useState, useCallback } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { WalletMultiButton } from '@solana/wallet-adapter-react-ui';
import { useCandyMachine } from '../hooks/useCandyMachine';
import { getCandyMachineConfig } from '../config/candy-machines';
import { useApp } from '../contexts/AppProvider';
import usePhaseData from '../hooks/usePhaseData';
import { CollectionType } from '../config/candy-machines';
import { apiClient } from '../services/apiClient';

interface MintComponentProps {
  collectionId: string;
  className?: string;
}

interface MintingStatus {
  canMint: boolean;
  reason: string;
  tier: string | null;
  maxMints: number;
  currentMints: number;
  remainingMints: number;
  currentPhase: string | null;
  isEmergencyPaused: boolean;
  collectionPaused: boolean;
  whitelistEntry: any;
}

interface UserSession {
  isAuthenticated: boolean;
  token: string | null;
  walletAddress: string | null;
}

export const MintComponent: React.FC<MintComponentProps> = ({ 
  collectionId, 
  className = '' 
}) => {
  const { connected, publicKey, signTransaction } = useWallet();
  const { state, mintNft, loadCandyMachine, checkBalance } = useCandyMachine(collectionId);
  const { addToast } = useApp();
  
  // UNIFIED PHASE MANAGEMENT - Single source of truth
  const phaseData = usePhaseData(collectionId as CollectionType);
  
  // State management
  const [balance, setBalance] = useState<number>(0);
  const [isMinting, setIsMinting] = useState(false);
  // Removed mintResult - using toast system instead
  
  // User session and data state
  const [userSession, setUserSession] = useState<UserSession>({
    isAuthenticated: false,
    token: null,
    walletAddress: null
  });
  const [mintingStatus, setMintingStatus] = useState<MintingStatus | null>(null);
  const [mintCount, setMintCount] = useState<number>(0);
  const [adminSettings, setAdminSettings] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(false);

  const config = getCandyMachineConfig(collectionId);
  const walletAddress = publicKey?.toBase58();

  // ===========================================
  // USER AUTHENTICATION & SESSION MANAGEMENT
  // ===========================================

  /**
   * Authenticate user with database (replaces localStorage auth)
   */
  const authenticateUser = useCallback(async () => {
    if (!walletAddress) return;

    try {
      setIsLoading(true);
      
      // Check if we have a valid session
      const existingToken = localStorage.getItem('user_token');
      if (existingToken) {
        try {
          const verifyResponse = await fetch('/api/users/auth/verify', {
            method: 'POST',
            headers: {
              'Authorization': `Bearer ${existingToken}`,
              'Content-Type': 'application/json'
            }
          });
          
          if (verifyResponse.ok) {
            const verifyData = await verifyResponse.json();
            if (verifyData.success && verifyData.data.wallet_address === walletAddress) {
              setUserSession({
                isAuthenticated: true,
                token: existingToken,
                walletAddress: walletAddress
              });
              return;
            }
          }
        } catch (error) {
          console.log('Session verification failed, creating new session');
        }
      }

      // Create new user session
      const loginResponse = await fetch('/api/users/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          wallet_address: walletAddress,
          device_info: {
            userAgent: navigator.userAgent,
            platform: navigator.platform,
            timestamp: Date.now()
          }
        })
      });

      const loginData = await loginResponse.json();
      
      if (loginData.success) {
        localStorage.setItem('user_token', loginData.data.token);
        setUserSession({
          isAuthenticated: true,
          token: loginData.data.token,
          walletAddress: walletAddress
        });
      }
    } catch (error) {
      console.error('Authentication failed:', error);
      addToast({ 
        type: 'error', 
        message: 'Failed to connect to platform. Please try again.' 
      });
    } finally {
      setIsLoading(false);
    }
  }, [walletAddress]);

  // ===========================================
  // DATA LOADING FROM DATABASE API
  // ===========================================

  /**
   * Load user mint count from database (replaces localStorage: {wallet}_{collection}_minted)
   */
  const loadUserMintCount = useCallback(async () => {
    if (!walletAddress || !userSession.isAuthenticated) return;

    try {
      const response = await fetch(`/api/users/${walletAddress}/mint-count/${collectionId}`, {
        headers: {
          'Authorization': `Bearer ${userSession.token}`
        }
      });
      
      const data = await response.json();
      if (data.success) {
        setMintCount(data.data.mint_count);
      }
    } catch (error) {
      console.error('Failed to load mint count:', error);
      addToast({ 
        type: 'warning', 
        message: 'Could not load your mint history. Please refresh the page.' 
      });
    }
  }, [walletAddress, collectionId, userSession]);

  /**
   * Load comprehensive minting status from database (replaces WhitelistChecker.getMintingStatus)
   */
  const loadMintingStatus = useCallback(async () => {
    if (!walletAddress || !userSession.isAuthenticated) return;

    try {
      const response = await fetch(`/api/users/${walletAddress}/minting-status/${collectionId}`, {
        headers: {
          'Authorization': `Bearer ${userSession.token}`
        }
      });
      
      const data = await response.json();
      if (data.success) {
        setMintingStatus(data.data);
      }
    } catch (error) {
      console.error('Failed to load minting status:', error);
      // Fallback: try to load from admin settings API
      try {
        const adminResponse = await apiClient.getAdminSettings();
        if (adminResponse.data) {
          setMintingStatus({
            canMint: !adminResponse.data.emergency_stop,
            reason: adminResponse.data.emergency_stop ? 'Minting Paused' : 'Status unknown',
            tier: null,
            maxMints: 0,
            currentMints: mintCount,
            remainingMints: 0,
            currentPhase: null,
            isEmergencyPaused: adminResponse.data.emergency_stop || false,
            collectionPaused: false,
            whitelistEntry: null
          });
        }
      } catch (fallbackError) {
        console.error('Fallback status loading failed:', fallbackError);
        addToast({ 
          type: 'error', 
          message: 'Unable to load minting status. Please try again later.' 
        });
      }
    }
  }, [walletAddress, collectionId, userSession, mintCount]);

  /**
   * Load admin settings
   */
  const loadAdminData = useCallback(async () => {
    try {
      const settingsResponse = await apiClient.getAdminSettings();
      setAdminSettings(settingsResponse.data || {});
    } catch (error) {
      console.error('Failed to load admin data:', error);
      // Don't show toast for admin data failures - this is background data
    }
  }, []);

  // ===========================================
  // EFFECT HOOKS FOR DATA LOADING
  // ===========================================

  // Authenticate user when wallet connects
  useEffect(() => {
    if (connected && walletAddress) {
      authenticateUser();
    } else {
      setUserSession({
        isAuthenticated: false,
        token: null,
        walletAddress: null
      });
      setMintingStatus(null);
      setMintCount(0);
    }
  }, [connected, walletAddress, authenticateUser]);

  // Load candy machine data when authenticated
  useEffect(() => {
    if (userSession.isAuthenticated && config) {
      loadCandyMachine();
      updateBalance();
    }
  }, [userSession.isAuthenticated, config, loadCandyMachine]);

  // Load user data when session is established
  useEffect(() => {
    if (userSession.isAuthenticated) {
      loadUserMintCount();
      loadMintingStatus();
    }
  }, [userSession.isAuthenticated, loadUserMintCount, loadMintingStatus]);

  // Load admin data
  useEffect(() => {
    loadAdminData();
    
    // Refresh admin data every 30 seconds
    const interval = setInterval(loadAdminData, 30000);
    return () => clearInterval(interval);
  }, [loadAdminData]);

  const updateBalance = async () => {
    const bal = await checkBalance();
    setBalance(bal);
  };

  // ===========================================
  // MINTING LOGIC WITH DATABASE INTEGRATION
  // ===========================================

  const handleMint = async () => {
    if (!config || !connected || !userSession.isAuthenticated || !signTransaction) return;

    // UNIFIED VALIDATION - Server-side validation through usePhaseData
    if (!phaseData.canMint) {
      addToast({
        type: 'error',
        message: 'Minting is currently disabled'
      });
      return;
    }

    setIsMinting(true);

    try {
      // Check balance
      const currentBalance = await checkBalance();
      // Use phase data pricing (fallback to config price if not available)
      const requiredPrice = phaseData.currentPrice || (mintingStatus?.whitelistEntry?.discount_percentage 
        ? config.price * (1 - mintingStatus?.whitelistEntry?.discount_percentage / 100)
        : config.price);

      if (currentBalance < requiredPrice) {
        addToast({
          type: 'error',
          message: `Insufficient balance. Need ${requiredPrice} SOL, have ${currentBalance.toFixed(3)} SOL`
        });
        setIsMinting(false);
        return;
      }

      // Execute mint
      const result = await mintNft();
      
      if (result.success && result.signature) {
        // Record mint transaction in database (replaces localStorage tracking)
        try {
          await fetch('/api/users/record-mint', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'Authorization': `Bearer ${userSession.token}`
            },
            body: JSON.stringify({
              wallet_address: walletAddress,
              collection_id: collectionId,
              phase_type: mintingStatus?.currentPhase || 'public',
              quantity: 1,
              price_paid: requiredPrice,
              transaction_signature: result.signature,
              metadata: {
                nft_name: result.nft?.name,
                phase_used: mintingStatus?.currentPhase,
                discount_applied: mintingStatus?.whitelistEntry?.discount_percentage || 0
              }
            })
          });

          // Refresh user data after successful mint
          await loadUserMintCount();
          await loadMintingStatus();
          
        } catch (recordError) {
          console.error('Failed to record mint transaction:', recordError);
          // Don't fail the whole operation - mint was successful
        }

        addToast({
          type: 'success',
          message: `Successfully minted ${result.nft?.name || 'NFT'}! Transaction: ${result.signature?.slice(0, 8)}...`
        });
        
        // Update balance and refresh phase data
        updateBalance();
        await phaseData.refreshData();
      } else {
        addToast({
          type: 'error',
          message: result.error || 'Minting failed'
        });
      }
    } catch (error) {
      console.error('Mint error:', error);
      addToast({
        type: 'error',
        message: 'An unexpected error occurred during minting'
      });
    } finally {
      setIsMinting(false);
    }
  };

  // ===========================================
  // RENDER COMPONENT
  // ===========================================

  if (!config) {
    return (
      <div className="text-center p-8">
        <p className="text-red-500">Collection configuration not found</p>
      </div>
    );
  }

  if (!config.isActive) {
    return (
      <div className="text-center p-8">
        <h3 className="text-xl font-bold mb-4">{config.name}</h3>
        <p className="text-yellow-500">This collection is not yet active</p>
      </div>
    );
  }

  return (
    <div className={`bg-gray-900 border border-gray-700 rounded-lg p-6 ${className}`}>
      <div className="text-center mb-6">
        <h3 className="text-2xl font-bold text-white mb-2">{config.name}</h3>
        <p className="text-white">{config.description}</p>
      </div>

      {/* Collection Stats */}
      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="bg-gray-800 rounded-lg p-4 text-center">
          <p className="text-white text-sm">Price</p>
          <p className="text-xl font-bold text-white">
            {mintingStatus?.whitelistEntry?.discount_percentage 
              ? `${(config.price * (1 - mintingStatus.whitelistEntry.discount_percentage / 100)).toFixed(3)} SOL`
              : `${config.price} SOL`}
          </p>
          {mintingStatus?.whitelistEntry?.discount_percentage && (
            <p className="text-green-400 text-xs">
              {mintingStatus.whitelistEntry.discount_percentage}% discount applied
            </p>
          )}
        </div>
        <div className="bg-gray-800 rounded-lg p-4 text-center">
          <p className="text-white text-sm">Remaining</p>
          <p className="text-xl font-bold text-white">
            {state.isLoading ? '...' : `${state.itemsRemaining}/${state.totalItems}`}
          </p>
        </div>
      </div>

      {/* User Status - Database-driven */}
      {userSession.isAuthenticated && mintingStatus && (
        <div className="bg-gray-800 rounded-lg p-4 mb-4">
          <div className="grid grid-cols-2 gap-4 text-center">
            <div>
              <p className="text-gray-400 text-sm">Your Mints</p>
              <p className="text-lg font-semibold text-white">{mintCount}</p>
            </div>
            <div>
              <p className="text-gray-400 text-sm">Remaining</p>
              <p className="text-lg font-semibold text-white">{mintingStatus.remainingMints}</p>
            </div>
          </div>
          {mintingStatus.tier && (
            <div className="mt-2 text-center">
              <p className="text-blue-400 text-sm">
                {mintingStatus.tier.toUpperCase()} tier access
              </p>
            </div>
          )}
        </div>
      )}

      {/* Wallet Connection */}
      {!connected ? (
        <div className="text-center">
          <p className="text-gray-400 mb-4">Connect your wallet to mint</p>
          <WalletMultiButton className="mx-auto" />
        </div>
      ) : isLoading ? (
        <div className="text-center">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-purple-500 mx-auto"></div>
          <p className="text-gray-400 mt-2">Loading your data...</p>
        </div>
      ) : !userSession.isAuthenticated ? (
        <div className="text-center">
          <p className="text-yellow-400">Authenticating with database...</p>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Balance Display */}
          <div className="bg-gray-800 rounded-lg p-4">
            <p className="text-gray-400 text-sm">Your Balance</p>
            <p className="text-lg font-semibold text-white">{balance.toFixed(3)} SOL</p>
          </div>

          {/* Mint Button */}
          <button
            onClick={handleMint}
            disabled={
              isMinting || 
              state.isLoading || 
              !phaseData.canMint ||
              balance < (phaseData.currentPrice || config.price)
            }
            className="w-full bg-purple-600 hover:bg-purple-700 disabled:bg-gray-600 disabled:cursor-not-allowed text-white font-bold py-3 px-6 rounded-lg transition-colors"
          >
            {isMinting ? (
              <span className="flex items-center justify-center">
                <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                </svg>
                Minting...
              </span>
            ) : !phaseData.canMint ? (
              'Minting Paused'
            ) : state.itemsRemaining === 0 ? (
              'Sold Out'
            ) : (
              `Mint for ${(phaseData.currentPrice || config.price).toFixed(3)} SOL`
            )}
          </button>

          {/* Status Message */}
          <p className="text-center text-gray-400 text-sm">
            {!phaseData.canMint ? 'Minting Paused' : 'Ready to mint'}
          </p>
        </div>
      )}

      {/* Mint results now shown via toast notifications */}

      {/* Error Display */}
      {state.error && (
        <div className="mt-4 p-4 bg-red-900 border border-red-700 rounded-lg">
          <p className="text-red-300 text-sm">{state.error}</p>
        </div>
      )}

      {/* Debug Info (Development Only) */}
      {process.env.NODE_ENV === 'development' && (
        <div className="mt-4 p-4 bg-gray-800 rounded-lg">
          <p className="text-gray-400 text-xs">Debug Info:</p>
          <p className="text-gray-400 text-xs">Authenticated: {userSession.isAuthenticated ? 'Yes' : 'No'}</p>
          <p className="text-gray-400 text-xs">Database Mint Count: {mintCount}</p>
          <p className="text-gray-400 text-xs">Hook Current Phase: {phaseData.currentPhase}</p>
          <p className="text-gray-400 text-xs">Hook Can Mint: {phaseData.canMint ? 'Yes' : 'No'}</p>
          <p className="text-gray-400 text-xs">Hook Price: {phaseData.currentPrice} SOL</p>
          <p className="text-gray-400 text-xs">Hook Is Active: {phaseData.isActive ? 'Yes' : 'No'}</p>
          <p className={`text-xs font-bold ${phaseData.isPaused ? 'text-red-400' : 'text-green-400'}`}>
            Hook Is Paused: {phaseData.isPaused ? 'YES - COLLECTION IS ADMIN PAUSED!' : 'No - Collection is ACTIVE'}
          </p>
          <p className={`text-xs font-bold ${phaseData.canMint ? 'text-green-400' : 'text-red-400'}`}>
            Can Mint: {phaseData.canMint ? 'YES - MINTING ENABLED' : 'NO - CHECK REASON ABOVE'}
          </p>
          <p className="text-blue-400 text-xs font-bold">
            Current Validation: {phaseData.isPaused ? '❌ Admin Paused' : phaseData.canMint ? '✅ Ready to Mint' : '❌ Phase Issue'}
          </p>
          <p className="text-gray-400 text-xs">Legacy Can Mint: {mintingStatus?.canMint ? 'Yes' : 'No'}</p>
          <p className="text-gray-400 text-xs">Tier: {mintingStatus?.tier || 'None'}</p>
          <p className="text-gray-400 text-xs">Phase: {mintingStatus?.currentPhase || 'None'}</p>
        </div>
      )}
    </div>
  );
};