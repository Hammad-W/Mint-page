// src/data/collections.ts - Production-ready collection management
// Robust implementation for mainnet deployment with centralized phase system

import { CollectionType } from '../config/candy-machines';

// Import type to avoid circular dependency issues
type CentralizedPhaseManager = {
  getCollectionPhaseState: (collectionId: CollectionType) => {
    activePhase: { name: 'GTD' | 'FCFS' | 'PUBLIC'; price: number; maxPerWallet: number } | null;
    isPaused: boolean;
    currentPrice: number;
    timeRemaining: string;
  };
};

// DEPLOYMENT FIX: Phase manager moved to UnifiedPhaseService
// Lazy load to prevent circular dependency
let phaseManager: CentralizedPhaseManager | null = null;
const getPhaseManager = (): CentralizedPhaseManager | null => {
  // DEPLOYMENT FIX: Always return null - using unified system
  return null;
  
  /* ORIGINAL CODE DISABLED
  if (!phaseManager) {
    try {
      const { centralizedPhaseManager } = require('../services/centralizedPhaseManager');
      phaseManager = centralizedPhaseManager;
    } catch (error) {
      console.warn('Centralized phase manager not available, using fallback logic');
      return null;
    }
  }
  return phaseManager;
  END ORIGINAL CODE */
};

export interface Collection {
  id: string;
  name: string;
  rarity: 'COMMON' | 'RARE' | 'EPIC' | 'LEGENDARY';
  image: string;
  description: string;
  totalSupply: number;
  mintedSupply: number;
  basePrice: number; // Base price in SOL
  isActive: boolean;
  
  // NFT attributes
  attributes: {
    type: string;
    power: string;
    rarity_boost: number;
  };
  
  // Theme colors
  themeColors: {
    primary: string;
    secondary: string;
    gradient: string;
    background: string;
  };
  
  // Smart contract addresses
  candyMachine?: string;
  collectionMint?: string;
  
  // Tier-specific configuration (GTD -> FCFS -> Public)
  tiers: {
    gtd: {
      price: number;
      startTime: Date | null;
      endTime: Date | null;
      maxPerWallet: number;
      isActive: boolean;
    };
    fcfs: {
      price: number;
      startTime: Date | null;
      endTime: Date | null;
      maxPerWallet: number;
      isActive: boolean;
    };
    public: {
      price: number;
      startTime: Date | null;
      endTime: Date | null;
      maxPerWallet: number;
      isActive: boolean;
    };
  };
  
  // Dynamic status
  isPaused: boolean;
  pauseReason?: string;
  
  // Analytics
  totalVolume: number;
  uniqueHolders: number;
  lastMintTime: Date | null;
}

// Production-ready collection definitions
export const COLLECTIONS: Collection[] = [
  {
    id: 'common',
    name: 'VNTG Common Relic',
    rarity: 'COMMON',
    image: '/images/common.jpg',
    description: 'Servo Motor Control Kit: Basic tools and parts to enhance robot movement capabilities.',
    totalSupply: 100,
    mintedSupply: 0,
    basePrice: 0.66, // Base public price
    isActive: true,
    
    attributes: {
      type: 'Servo Motor Kit',
      power: 'Basic Enhancement',
      rarity_boost: 5
    },
    
    themeColors: {
      primary: '#10B981',    // green-500
      secondary: '#065F46',  // green-800  
      gradient: 'from-green-400 to-green-600',
      background: 'bg-green-50'
    },
    
    candyMachine: 'Khgvmq3tQRVJrzXQDtxe2AJbiKN7WwBufiPf3bd9C3h',
    collectionMint: 'EiuwmGzrhFGvDBPWe4i8rDsE2GNa8YJx3zJrYtved1kx',
    
    tiers: {
      gtd: {
        price: 0.594,      // 10% discount
        startTime: null,
        endTime: null,
        maxPerWallet: 3,
        isActive: false
      },
      fcfs: {
        price: 0.594,      // 10% discount  
        startTime: null,
        endTime: null,
        maxPerWallet: 3,
        isActive: false
      },
      public: {
        price: 0.66,       // Full price
        startTime: null,
        endTime: null,
        maxPerWallet: 5,
        isActive: true
      }
    },
    
    isPaused: false,
    totalVolume: 0,
    uniqueHolders: 0,
    lastMintTime: null
  },
  
  {
    id: 'rare',
    name: 'VNTG Rare Relic',
    rarity: 'RARE',
    image: '/images/rare.jpg',
    description: 'Advanced Sensor Array: Rare components for enhanced robot perception.',
    totalSupply: 100,
    mintedSupply: 0,
    basePrice: 1.0,
    isActive: true,
    
    attributes: {
      type: 'Sensor Array',
      power: 'Advanced Perception',
      rarity_boost: 15
    },
    
    themeColors: {
      primary: '#3B82F6',    // blue-500
      secondary: '#1E3A8A',  // blue-800
      gradient: 'from-blue-400 to-blue-600',
      background: 'bg-blue-50'
    },
    
    candyMachine: 'EM1XCLFZYQmWLLC64qyKsGEJpNxWfxNbXvsPWhQVghzD',
    collectionMint: 'Etp1mwGuG6d9yJ71taBHML3tAwKefqv5yNKMchrY4goz',
    
    tiers: {
      gtd: {
        price: 0.9,        // 10% discount
        startTime: null,
        endTime: null,
        maxPerWallet: 2,
        isActive: false
      },
      fcfs: {
        price: 0.9,        // 10% discount
        startTime: null,
        endTime: null,
        maxPerWallet: 2,
        isActive: false
      },
      public: {
        price: 1.0,        // Full price
        startTime: null,
        endTime: null,
        maxPerWallet: 3,
        isActive: true
      }
    },
    
    isPaused: false,
    totalVolume: 0,
    uniqueHolders: 0,
    lastMintTime: null
  },
  
  {
    id: 'epic',
    name: 'VNTG Epic Relic',
    rarity: 'EPIC',
    image: '/images/epic.jpg',
    description: 'Quantum Processing Unit: Epic tier technology for superior AI capabilities.',
    totalSupply: 100,
    mintedSupply: 0,
    basePrice: 1.79,
    isActive: true,
    
    attributes: {
      type: 'Quantum Processing Unit',
      power: 'Superior AI',
      rarity_boost: 35
    },
    
    themeColors: {
      primary: '#8B5CF6',    // violet-500
      secondary: '#5B21B6',  // violet-800
      gradient: 'from-violet-400 to-violet-600',
      background: 'bg-violet-50'
    },
    
    candyMachine: 'AbZ9kuZBc2D2t8WSnoBiUb3NoGHYCg4Tc5ZB3u3DfTAs',
    collectionMint: '4Uug4cpDGBcMnosL3BDGhJk7k66NCD8iBkrr2w5AkQvD',
    
    tiers: {
      gtd: {
        price: 1.611,      // 10% discount
        startTime: null,
        endTime: null,
        maxPerWallet: 2,
        isActive: false
      },
      fcfs: {
        price: 1.611,      // 10% discount
        startTime: null,
        endTime: null,
        maxPerWallet: 2,
        isActive: false
      },
      public: {
        price: 1.79,       // Full price
        startTime: null,
        endTime: null,
        maxPerWallet: 2,
        isActive: true
      }
    },
    
    isPaused: false,
    totalVolume: 0,
    uniqueHolders: 0,
    lastMintTime: null
  },
  
  {
    id: 'legendary',
    name: 'VNTG Legendary Relic',
    rarity: 'LEGENDARY',
    image: '/images/legendary.jpg',
    description: 'Neural Matrix Core: Ultimate AI enhancement technology.',
    totalSupply: 100,
    mintedSupply: 0,
    basePrice: 3.0,
    isActive: true,
    
    attributes: {
      type: 'Neural Matrix Core',
      power: 'Ultimate AI',
      rarity_boost: 100
    },
    
    themeColors: {
      primary: '#F59E0B',    // amber-500
      secondary: '#92400E',  // amber-800
      gradient: 'from-amber-400 to-amber-600',
      background: 'bg-amber-50'
    },
    
    candyMachine: 'D82X9QRA1ygBnSivvQTBoaTkWaY8QiKChQN2oXoz345B',
    collectionMint: 'YdFyC1WZUHPZ9fccXsSaAQis9PzNFMdoqytuPqQVeXy',
    
    tiers: {
      gtd: {
        price: 2.7,        // 10% discount
        startTime: null,
        endTime: null,
        maxPerWallet: 1,
        isActive: false
      },
      fcfs: {
        price: 2.7,        // 10% discount
        startTime: null,
        endTime: null,
        maxPerWallet: 1,
        isActive: false
      },
      public: {
        price: 3.0,        // Full price
        startTime: null,
        endTime: null,
        maxPerWallet: 1,
        isActive: true
      }
    },
    
    isPaused: false,
    totalVolume: 0,
    uniqueHolders: 0,
    lastMintTime: null
  }
];

// Helper function to get collection by ID
export const getCollection = (collectionId: string): Collection | undefined => {
  return COLLECTIONS.find((c: Collection) => c.id === collectionId);
};

// Get current active tier for a collection
export const getCurrentTier = (collection: Collection): 'gtd' | 'fcfs' | 'public' | null => {
  try {
    // Check centralized phase manager first
    const manager = getPhaseManager();
    if (manager) {
      const state = manager.getCollectionPhaseState(collection.id as CollectionType);
      if (state.activePhase) {
        return state.activePhase.name.toLowerCase() as 'gtd' | 'fcfs' | 'public';
      }
    }
    
    // Fallback logic - check each tier in order
    if (collection.tiers.gtd.isActive) {
      return 'gtd';
    }
    if (collection.tiers.fcfs.isActive) {
      return 'fcfs';
    }
    if (collection.tiers.public.isActive) {
      return 'public';
    }
    
    return null;
  } catch (error) {
    console.error('Error getting current tier:', error);
    return 'public'; // Safe fallback
  }
};

// Get active tier data
export const getActiveTierData = (collection: Collection): any => {
  const currentTier = getCurrentTier(collection);
  
  if (!currentTier) {
    return null;
  }
  
  return {
    tier: currentTier,
    ...collection.tiers[currentTier]
  };
};

// Get current phase price (accepts both Collection object and string ID)
export const getCurrentPhasePrice = (collectionOrId: Collection | string): number => {
  try {
    let collection: Collection | undefined;
    
    if (typeof collectionOrId === 'string') {
      collection = getCollection(collectionOrId);
    } else {
      collection = collectionOrId;
    }
    
    if (!collection) {
      return 0;
    }
    
    // Check centralized phase manager first
    const manager = getPhaseManager();
    if (manager) {
      const state = manager.getCollectionPhaseState(collection.id as CollectionType);
      return state.currentPrice;
    }
    
    // Fallback logic
    const currentTier = getCurrentTier(collection);
    if (currentTier) {
      return collection.tiers[currentTier].price;
    }
    
    return collection.basePrice;
  } catch (error) {
    console.error('Error getting current phase price:', error);
    if (typeof collectionOrId === 'string') {
      const collection = getCollection(collectionOrId);
      return collection ? collection.basePrice : 0;
    }
    return collectionOrId.basePrice;
  }
};

// Get all phase prices (accepts both Collection object and string ID)
export const getAllPhasePrices = (collectionOrId: Collection | string): any => {
  let collection: Collection | undefined;
  
  if (typeof collectionOrId === 'string') {
    collection = getCollection(collectionOrId);
  } else {
    collection = collectionOrId;
  }
  
  if (!collection) {
    return {
      gtd: 0,
      fcfs: 0,
      public: 0
    };
  }
  
  return {
    gtd: collection.tiers.gtd.price,
    fcfs: collection.tiers.fcfs.price,
    public: collection.tiers.public.price
  };
};

// Get comprehensive phase info for PhaseIndicator component (legacy compatibility)
export const getPhaseInfo = (collectionOrId: Collection | string): any => {
  let collection: Collection | undefined;
  
  if (typeof collectionOrId === 'string') {
    collection = getCollection(collectionOrId);
  } else {
    collection = collectionOrId;
  }
  
  if (!collection) {
    return {
      price: 0,
      phase: 'public',
      phaseName: 'Public',
      originalPrice: 0,
      discount: 0,
      isActive: false
    };
  }
  
  const currentTier = getCurrentTier(collection);
  const price = getCurrentPhasePrice(collection);
  
  if (!currentTier) {
    return {
      price: collection.basePrice,
      phase: 'public',
      phaseName: 'Public',
      originalPrice: collection.basePrice,
      discount: 0,
      isActive: false
    };
  }
  
  const tierData = collection.tiers[currentTier];
  const discountPercent = Math.round(((collection.basePrice - price) / collection.basePrice) * 100);
  
  return {
    price: price,
    phase: currentTier,
    phaseName: currentTier.toUpperCase(),
    originalPrice: collection.basePrice,
    discount: discountPercent,
    isActive: tierData.isActive
  };
};

// Get mint button state (accepts both Collection object and string ID)
export const getMintButtonState = (collectionOrId: Collection | string): any => {
  try {
    let collection: Collection | undefined;
    
    if (typeof collectionOrId === 'string') {
      collection = getCollection(collectionOrId);
    } else {
      collection = collectionOrId;
    }
    
    if (!collection) {
      return {
        disabled: true,
        text: 'Collection Not Found',
        reason: 'Collection does not exist'
      };
    }
    
    const currentTier = getCurrentTier(collection);
    
    if (collection.isPaused) {
      return {
        disabled: true,
        text: 'Minting Paused',
        reason: collection.pauseReason || 'Temporarily paused'
      };
    }
    
    if (!currentTier) {
      return {
        disabled: true,
        text: 'No Active Phase',
        reason: 'No minting phase is currently active'
      };
    }
    
    if (!collection.isActive) {
      return {
        disabled: true,
        text: 'Collection Inactive',
        reason: 'This collection is not currently available for minting'
      };
    }
    
    const tierData = collection.tiers[currentTier];
    const price = getCurrentPhasePrice(collection);
    
    return {
      disabled: false,
      text: `Mint ${currentTier.toUpperCase()} - ${price} SOL`,
      tier: currentTier,
      price: price,
      maxPerWallet: tierData.maxPerWallet
    };
  } catch (error: any) {
    console.error('Error getting mint button state:', error);
    return {
      disabled: true,
      text: 'Error',
      reason: 'Unable to determine minting status'
    };
  }
};

// Update collection mint count
export const updateMintedSupply = (collectionId: string, newSupply: number): void => {
  const collection = COLLECTIONS.find((c: Collection) => c.id === collectionId);
  if (collection) {
    collection.mintedSupply = newSupply;
    collection.lastMintTime = new Date();
  }
};

// Toggle collection pause state
export const toggleCollectionPause = (collectionId: string, reason?: string): boolean => {
  const collection = COLLECTIONS.find((c: Collection) => c.id === collectionId);
  if (collection) {
    collection.isPaused = !collection.isPaused;
    if (reason !== undefined) {
      collection.pauseReason = reason;
    } else {
      delete collection.pauseReason;
    }

    return collection.isPaused;
  }
  return false;
};

// Calculate total stats
export const getTotalStats = (): any => {
  return COLLECTIONS.reduce((stats: any, collection: Collection) => {
    stats.totalSupply += collection.totalSupply;
    stats.totalMinted += collection.mintedSupply;
    stats.totalVolume += collection.totalVolume;
    stats.uniqueHolders += collection.uniqueHolders;
    return stats;
  }, {
    totalSupply: 0,
    totalMinted: 0,
    totalVolume: 0,
    uniqueHolders: 0
  });
};