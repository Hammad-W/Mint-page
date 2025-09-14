// frontend/src/config/candy-machines.ts

export interface CandyMachineConfig {
    candyMachineId: string;
    candyMachine: string;  // Alias for candyMachineId (for compatibility)
    collection: string;
    collectionMint: string;
    treasury: string;
    price: number;
    supply: number;
    name: string;
    symbol: string;
    description: string;
    isActive: boolean;
    maxPerWallet: number;
  }
  
  // Type for the collection parameter
  export type CollectionType = 'common' | 'rare' | 'epic' | 'legendary';
  
  export const CANDY_MACHINE_CONFIGS: Record<CollectionType, CandyMachineConfig> = {
    common: {
      candyMachineId: "Khgvmq3tQRVJrzXQDtxe2AJbiKN7WwBufiPf3bd9C3h", // DEPLOYED ON DEVNET
      candyMachine: "Khgvmq3tQRVJrzXQDtxe2AJbiKN7WwBufiPf3bd9C3h",
      collection: "EiuwmGzrhFGvDBPWe4i8rDsE2GNa8YJx3zJrYtved1kx",
      collectionMint: "EiuwmGzrhFGvDBPWe4i8rDsE2GNa8YJx3zJrYtved1kx",
      treasury: "FHX9LkdiVAvtewsWozXpXGANToVFo7ya7YG6E43kCUxL",
      price: 0.594, // FCFS phase price (10% discount from 0.66)
      supply: 100,
      name: "VNTG Common Relic",
      symbol: "VNTGC",
      description: "Servo Motor Control Kit: Basic tools and parts to enhance robot movement capabilities.",
      isActive: true,
      maxPerWallet: 5
    },
    rare: {
      candyMachineId: "EM1XCLFZYQmWLLC64qyKsGEJpNxWfxNbXvsPWhQVghzD", // DEPLOYED ON DEVNET
      candyMachine: "EM1XCLFZYQmWLLC64qyKsGEJpNxWfxNbXvsPWhQVghzD",
      collection: "Etp1mwGuG6d9yJ71taBHML3tAwKefqv5yNKMchrY4goz",
      collectionMint: "Etp1mwGuG6d9yJ71taBHML3tAwKefqv5yNKMchrY4goz",
      treasury: "FHX9LkdiVAvtewsWozXpXGANToVFo7ya7YG6E43kCUxL",
      price: 0.9, // FCFS phase price (10% discount from 1.0)
      supply: 100,
      name: "VNTG Rare Relic",
      symbol: "VNTGR",
      description: "Advanced Sensor Array: Rare components for enhanced robot perception.",
      isActive: true,
      maxPerWallet: 3
    },
    epic: {
      candyMachineId: "AbZ9kuZBc2D2t8WSnoBiUb3NoGHYCg4Tc5ZB3u3DfTAs", // DEPLOYED ON DEVNET
      candyMachine: "AbZ9kuZBc2D2t8WSnoBiUb3NoGHYCg4Tc5ZB3u3DfTAs",
      collection: "4Uug4cpDGBcMnosL3BDGhJk7k66NCD8iBkrr2w5AkQvD",
      collectionMint: "4Uug4cpDGBcMnosL3BDGhJk7k66NCD8iBkrr2w5AkQvD",
      treasury: "FHX9LkdiVAvtewsWozXpXGANToVFo7ya7YG6E43kCUxL",
      price: 1.611, // FCFS phase price (10% discount from 1.79)
      supply: 100,
      name: "VNTG Epic Relic",
      symbol: "VNTGE",
      description: "Quantum Processing Unit: Epic tier technology for superior AI capabilities.",
      isActive: true,
      maxPerWallet: 2
    },
    legendary: {
      candyMachineId: "D82X9QRA1ygBnSivvQTBoaTkWaY8QiKChQN2oXoz345B", // DEPLOYED ON DEVNET
      candyMachine: "D82X9QRA1ygBnSivvQTBoaTkWaY8QiKChQN2oXoz345B",
      collection: "YdFyC1WZUHPZ9fccXsSaAQis9PzNFMdoqytuPqQVeXy",
      collectionMint: "YdFyC1WZUHPZ9fccXsSaAQis9PzNFMdoqytuPqQVeXy",
      treasury: "FHX9LkdiVAvtewsWozXpXGANToVFo7ya7YG6E43kCUxL",
      price: 2.7, // FCFS phase price (10% discount from 3.0)
      supply: 100,
      name: "VNTG Legendary Relic",
      symbol: "VNTGL",
      description: "Neural Matrix Core: Ultimate AI enhancement technology.",
      isActive: true,
      maxPerWallet: 1
    }
  };
  
  // Helper function to get config for a specific collection
  // Now accepts both strict types and general strings
  export const getCandyMachineConfig = (collectionId: string): CandyMachineConfig | undefined => {
    // Convert to lowercase and check if it's a valid collection type
    const id = collectionId.toLowerCase() as CollectionType;
    
    if (id in CANDY_MACHINE_CONFIGS) {
      return CANDY_MACHINE_CONFIGS[id];
    }
    
    return undefined;
  };
  
  // Network configuration
  export const NETWORK = process.env.REACT_APP_SOLANA_NETWORK === 'mainnet' ? 'mainnet-beta' : 'devnet';
  
// RPC endpoints - back to simple configuration
export const RPC_ENDPOINTS = {
  'devnet': 'https://api.devnet.solana.com',
  'mainnet-beta': 'https://api.mainnet-beta.solana.com'
};

export const getCurrentRPC = () => RPC_ENDPOINTS[NETWORK];
  
  // Explorer URLs for viewing transactions
  export const getExplorerUrl = (signature: string) => {
    const cluster = NETWORK === 'devnet' ? '?cluster=devnet' : '';
    return `https://explorer.solana.com/tx/${signature}${cluster}`;
  };
  
  // Get explorer URL for address (candy machine, collection, etc.)
  export const getExplorerAddressUrl = (address: string) => {
    const cluster = NETWORK === 'devnet' ? '?cluster=devnet' : '';
    return `https://explorer.solana.com/address/${address}${cluster}`;
  };
  
  // Mainnet wallet addresses (for production deployment)
  export const MAINNET_WALLETS = {
    treasury: "8KPp3DCjvYRCTCQhFWVK1FEjbXvr16hSKdXQpB8TXsi4",
    creator: "BssdgQR7kqaDzxhnuKMyKv6euApJDg53S8z97iqYktmS"
  };
  
  // Development wallet (for all testing)
  export const DEV_WALLET = "FHX9LkdiVAvtewsWozXpXGANToVFo7ya7YG6E43kCUxL";
  
  // Phase configurations
  export const PHASE_CONFIG = {
    gtd: {
      discount: 0.1, // 10% discount
      duration: 24 * 60 * 60 * 1000, // 24 hours
      requiresWhitelist: true
    },
    fcfs: {
      discount: 0.1, // 10% discount
      duration: 48 * 60 * 60 * 1000, // 48 hours
      requiresWhitelist: false
    },
    public: {
      discount: 0, // No discount
      duration: null, // No end time
      requiresWhitelist: false
    }
  };