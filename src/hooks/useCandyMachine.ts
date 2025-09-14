// frontend/src/hooks/useCandyMachine.ts
import { useState, useCallback, useEffect } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { PublicKey } from '@solana/web3.js';
import { getCandyMachineConfig } from '../config/candy-machines';
import { realCandyMachineService } from '../services/realCandyMachineService';

export interface MintResult {
  success: boolean;
  signature?: string;
  error?: string;
  nft?: {
    name: string;
    image: string;
    mint: string;
  };
}

export interface CandyMachineState {
  isLoading: boolean;
  itemsRemaining: number;
  totalItems: number;
  itemsMinted: number;
  price: number;
  isActive: boolean;
  error: string | null;
}

export const useCandyMachine = (collectionId: string) => {
  const wallet = useWallet();
  const [state, setState] = useState<CandyMachineState>({
    isLoading: false,
    itemsRemaining: 0,
    totalItems: 0,
    itemsMinted: 0,
    price: 0,
    isActive: false,
    error: null
  });

  // Load Candy Machine state
  const loadCandyMachine = useCallback(async () => {
    const config = getCandyMachineConfig(collectionId);
    
    if (!config || !config.candyMachineId || config.candyMachineId === "") {
      setState(prev => ({ 
        ...prev, 
        error: 'This collection is not yet deployed',
        isActive: false 
      }));
      return;
    }

    setState(prev => ({ ...prev, isLoading: true, error: null }));

    try {
      const cmState = await realCandyMachineService.getCandyMachineState(config.candyMachineId);
      
      if (cmState) {
        setState({
          isLoading: false,
          itemsRemaining: cmState.itemsRemaining,
          totalItems: cmState.itemsAvailable,
          itemsMinted: cmState.itemsRedeemed,
          price: config.price,
          isActive: config.isActive && cmState.isActive,
          error: null
        });
      } else {
        setState(prev => ({
          ...prev,
          isLoading: false,
          error: 'Failed to load candy machine'
        }));
      }
    } catch (error) {
      console.error('Error loading candy machine:', error);
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: 'Failed to connect to candy machine'
      }));
    }
  }, [collectionId]);

  // Auto-load when wallet connects
  useEffect(() => {
    if (wallet.publicKey) {
      loadCandyMachine();
    }
  }, [wallet.publicKey, loadCandyMachine]);

  // EMERGENCY FIX: Disabled 30-second auto-refresh to prevent database overload
  // useEffect(() => {
  //   if (wallet.publicKey && state.isActive) {
  //     const interval = setInterval(() => {
  //       loadCandyMachine();
  //     }, 30000);
  //     return () => clearInterval(interval);
  //   }
  //   return undefined;
  // }, [wallet.publicKey, state.isActive, loadCandyMachine]);

  // Mint NFT function
  const mintNft = useCallback(async (quantity: number = 1): Promise<MintResult> => {
    const config = getCandyMachineConfig(collectionId);
    
    if (!config || !config.candyMachineId) {
      return { success: false, error: 'Collection not configured' };
    }

    if (!config.isActive) {
      return { success: false, error: 'Minting is not active for this collection' };
    }

    if (!wallet.publicKey) {
      return { success: false, error: 'Please connect your wallet' };
    }

    // Check quantity limit
    if (quantity > config.maxPerWallet) {
      return { success: false, error: `Maximum ${config.maxPerWallet} NFTs allowed per wallet` };
    }

    if (quantity > state.itemsRemaining) {
      return { success: false, error: `Only ${state.itemsRemaining} NFTs remaining` };
    }

    setState(prev => ({ ...prev, isLoading: true, error: null }));

    try {
      // Mint NFTs (one at a time for now)
      let lastSignature = '';
      
      for (let i = 0; i < quantity; i++) {
        console.log(`Minting NFT ${i + 1} of ${quantity}...`);
        
        const result = await realCandyMachineService.mintNFT(
          wallet,
          collectionId,
          1  // quantity - realCandyMachineService uses different signature
        );
        
        if (!result.success) {
          setState(prev => ({ 
            ...prev, 
            isLoading: false,
            error: result.error || 'Minting failed'
          }));
          
          // If we minted some but not all, still return partial success
          if (i > 0) {
            return {
              success: true,
              signature: lastSignature,
              error: `Partially minted ${i} of ${quantity} NFTs`
            };
          }
          
          return result;
        }
        
        lastSignature = result.signature!;
        
        // Update state after each successful mint
        setState(prev => ({ 
          ...prev,
          itemsRemaining: Math.max(0, prev.itemsRemaining - 1),
          itemsMinted: prev.itemsMinted + 1
        }));
        
        // Small delay between multiple mints
        if (i < quantity - 1) {
          await new Promise(resolve => setTimeout(resolve, 1500));
        }
      }
      
      setState(prev => ({ ...prev, isLoading: false }));
      
      // Reload state after minting
      setTimeout(() => loadCandyMachine(), 2000);
      
      return {
        success: true,
        signature: lastSignature,
        nft: {
          name: `${config.name} #${state.itemsMinted + quantity}`,
          image: '/api/placeholder/400/400',
          mint: 'mint-address-placeholder'
        }
      };

    } catch (error: any) {
      console.error('Mint error:', error);
      setState(prev => ({
        ...prev,
        isLoading: false,
        error: error.message || 'An unexpected error occurred'
      }));
      return { success: false, error: error.message || 'Minting failed' };
    }
  }, [collectionId, wallet, state.itemsMinted, state.itemsRemaining, loadCandyMachine]);

  // Check wallet balance
  const checkBalance = useCallback(async (): Promise<number> => {
    if (!wallet.publicKey) return 0;
    try {
      return await realCandyMachineService.getBalance(wallet.publicKey);
    } catch {
      return 0;
    }
  }, [wallet.publicKey]);

  // Refresh function
  const refresh = useCallback(() => {
    loadCandyMachine();
  }, [loadCandyMachine]);

  return {
    state,
    mintNft,
    loadCandyMachine,
    refresh,
    checkBalance,
    isConnected: !!wallet.publicKey,
    walletAddress: wallet.publicKey?.toString()
  };
};