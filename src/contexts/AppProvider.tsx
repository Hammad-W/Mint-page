// frontend/src/contexts/AppProvider.tsx
import React, { createContext, useContext, useReducer, useEffect } from 'react';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { PublicKey } from '@solana/web3.js';

// Types
interface MintTier {
  id: 'gtd' | 'fcfs' | 'public';
  name: string;
  price: number;
  startTime: Date | null;
  endTime: Date | null;
  maxWallet: number;
  isActive: boolean;
}

interface NFTMetadata {
  name: string;
  symbol: string;
  description: string;
  image: string;
  totalSupply: number;
  mintedSupply: number;
}

interface AppState {
  // NFT Collection Data
  nftMetadata: NFTMetadata;
  candyMachineId: PublicKey | null;
  
  // Minting Tiers
  mintTiers: MintTier[];
  currentTier: MintTier | null;
  
  // User Data
  userMints: any[];
  userWhitelistTier: string | null;
  
  // UI State
  isMinting: boolean;
  isPaused: boolean;
  isEmergencyPaused: boolean;
  pausedCollections: string[];
  toasts: Toast[];
}

interface Toast {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  message: string;
  duration?: number;
}

type AppAction = 
  | { type: 'SET_CANDY_MACHINE_ID'; payload: PublicKey }
  | { type: 'SET_NFT_METADATA'; payload: NFTMetadata }
  | { type: 'SET_MINT_TIERS'; payload: MintTier[] }
  | { type: 'SET_CURRENT_TIER'; payload: MintTier | null }
  | { type: 'SET_USER_MINTS'; payload: any[] }
  | { type: 'SET_USER_WHITELIST_TIER'; payload: string | null }
  | { type: 'SET_IS_MINTING'; payload: boolean }
  | { type: 'SET_IS_PAUSED'; payload: boolean }
  | { type: 'SET_EMERGENCY_PAUSED'; payload: boolean }
  | { type: 'SET_PAUSED_COLLECTIONS'; payload: string[] }
  | { type: 'ADD_TOAST'; payload: Toast }
  | { type: 'REMOVE_TOAST'; payload: string }
  | { type: 'UPDATE_SUPPLY'; payload: number };

const initialState: AppState = {
  nftMetadata: {
    name: 'Epic NFT Collection',
    symbol: 'EPIC',
    description: 'A unique collection of 5,000 epic NFTs',
    image: '/api/placeholder/400/400',
    totalSupply: 5000,
    mintedSupply: 0,
  },
  candyMachineId: null,
  mintTiers: [
    {
      id: 'gtd',
      name: 'Guaranteed (GTD)',
      price: 0.5,
      startTime: null,
      endTime: null,
      maxWallet: 3,
      isActive: false,
    },
    {
      id: 'fcfs',
      name: 'First Come First Serve',
      price: 0.8,
      startTime: null,
      endTime: null,
      maxWallet: 2,
      isActive: false,
    },
    {
      id: 'public',
      name: 'Public Mint',
      price: 1.0,
      startTime: null,
      endTime: null,
      maxWallet: 5,
      isActive: false,
    },
  ],
  currentTier: null,
  userMints: [],
  userWhitelistTier: null,
  isMinting: false,
  isPaused: false,
  isEmergencyPaused: false,
  pausedCollections: [],
  toasts: [],
};

const appReducer = (state: AppState, action: AppAction): AppState => {
  switch (action.type) {
    case 'SET_CANDY_MACHINE_ID':
      return { ...state, candyMachineId: action.payload };
    
    case 'SET_NFT_METADATA':
      return { ...state, nftMetadata: action.payload };
    
    case 'SET_MINT_TIERS':
      return { ...state, mintTiers: action.payload };
    
    case 'SET_CURRENT_TIER':
      return { ...state, currentTier: action.payload };
    
    case 'SET_USER_MINTS':
      return { ...state, userMints: action.payload };
    
    case 'SET_USER_WHITELIST_TIER':
      return { ...state, userWhitelistTier: action.payload };
    
    case 'SET_IS_MINTING':
      return { ...state, isMinting: action.payload };
    
    case 'SET_IS_PAUSED':
      return { ...state, isPaused: action.payload };
    
    case 'SET_EMERGENCY_PAUSED':
      return { ...state, isEmergencyPaused: action.payload };
    
    case 'SET_PAUSED_COLLECTIONS':
      return { ...state, pausedCollections: action.payload };
    
    case 'ADD_TOAST':
      return { ...state, toasts: [...state.toasts, action.payload] };
    
    case 'REMOVE_TOAST':
      return { 
        ...state, 
        toasts: state.toasts.filter(toast => toast.id !== action.payload) 
      };
    
    case 'UPDATE_SUPPLY':
      return {
        ...state,
        nftMetadata: {
          ...state.nftMetadata,
          mintedSupply: action.payload,
        },
      };
    
    default:
      return state;
  }
};

interface AppContextType {
  state: AppState;
  dispatch: React.Dispatch<AppAction>;
  
  // Helper functions
  addToast: (toast: Omit<Toast, 'id'>) => void;
  removeToast: (id: string) => void;
  getCurrentTier: () => MintTier | null;
  canUserMint: () => boolean;
  getUserMintCount: () => number;
  isCollectionPaused: (collectionId: string) => boolean;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};

interface AppProviderProps {
  children: React.ReactNode;
}

export const AppProvider: React.FC<AppProviderProps> = ({ children }) => {
  const [state, dispatch] = useReducer(appReducer, initialState);
  const { connection } = useConnection();
  const { publicKey, connected } = useWallet();

  // Helper function to add toast notifications
  const addToast = (toast: Omit<Toast, 'id'>) => {
    const id = Math.random().toString(36).substring(7);
    dispatch({ type: 'ADD_TOAST', payload: { ...toast, id } });
    
    // Auto-remove toast after duration
    setTimeout(() => {
      dispatch({ type: 'REMOVE_TOAST', payload: id });
    }, toast.duration || 5000);
  };

  const removeToast = (id: string) => {
    dispatch({ type: 'REMOVE_TOAST', payload: id });
  };

  // Get current active tier based on time
  const getCurrentTier = (): MintTier | null => {
    const now = new Date();
    
    for (const tier of state.mintTiers) {
      if (tier.startTime && tier.endTime && 
          now >= tier.startTime && now <= tier.endTime) {
        return tier;
      }
    }
    
    return null;
  };

  // Check if user can mint (single source of truth)
  const canUserMint = (): boolean => {
    if (!connected || !publicKey) return false;
    if (state.isEmergencyPaused) return false;
    if (state.isPaused) return false;
    
    const currentTier = getCurrentTier();
    if (!currentTier) return false;
    
    const userMintCount = getUserMintCount();
    return userMintCount < currentTier.maxWallet;
  };

  // Check if collection is paused
  const isCollectionPaused = (collectionId: string): boolean => {
    return state.pausedCollections.includes(collectionId);
  };

  // Get user's mint count
  const getUserMintCount = (): number => {
    return state.userMints.length;
  };

  // Initialize candy machine ID from environment
  useEffect(() => {
    const candyMachineId = process.env.REACT_APP_CANDY_MACHINE_ID;
    if (candyMachineId) {
      try {
        const publicKey = new PublicKey(candyMachineId);
        dispatch({ type: 'SET_CANDY_MACHINE_ID', payload: publicKey });
      } catch (error) {
        console.error('Invalid candy machine ID in environment:', error);
      }
    }
  }, []);

  // Update current tier efficiently - FIXED: No more 1-second polling!
  useEffect(() => {
    // Initial tier calculation
    const updateCurrentTier = () => {
      const currentTier = getCurrentTier();
      dispatch({ type: 'SET_CURRENT_TIER', payload: currentTier });
    };

    updateCurrentTier();

    // Calculate next tier change time and set precise timeout
    const calculateNextTierChange = (): number => {
      const now = new Date().getTime();
      let nextChangeTime = Infinity;

      state.mintTiers.forEach(tier => {
        if (tier.startTime) {
          const startTime = new Date(tier.startTime).getTime();
          if (startTime > now) {
            nextChangeTime = Math.min(nextChangeTime, startTime - now);
          }
        }
        if (tier.endTime) {
          const endTime = new Date(tier.endTime).getTime();
          if (endTime > now) {
            nextChangeTime = Math.min(nextChangeTime, endTime - now);
          }
        }
      });

      return nextChangeTime === Infinity ? 60000 : nextChangeTime; // Default 1min if no change
    };

    // Set timeout for next tier change instead of constant polling
    const nextChange = calculateNextTierChange();
    const timeout = setTimeout(() => {
      updateCurrentTier();
      // Recalculate for next change
    }, Math.min(nextChange, 60000)); // Max 1 minute timeout

    return () => clearTimeout(timeout);
  }, [state.mintTiers]);

  // Load user data when wallet connects
  useEffect(() => {
    if (connected && publicKey) {
      // TODO: Load user's mint history and whitelist status
      // This will be implemented when we add the backend API calls
    }
  }, [connected, publicKey]);

  const contextValue: AppContextType = {
    state,
    dispatch,
    addToast,
    removeToast,
    getCurrentTier,
    canUserMint,
    getUserMintCount,
    isCollectionPaused,
  };

  return (
    <AppContext.Provider value={contextValue}>
      {children}
    </AppContext.Provider>
  );
};