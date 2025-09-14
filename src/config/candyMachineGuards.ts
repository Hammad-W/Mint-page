// Enhanced Candy Machine Guard Configuration for VNTG Tiered Minting System
// Supports GTD → FCFS → PUBLIC phases with Merkle tree whitelists and time-based controls

import { PublicKey } from '@solana/web3.js';
import { LAMPORTS_PER_SOL } from '@solana/web3.js';

export interface CandyMachineGuardConfig {
  // Core guard settings
  botTax?: {
    lamports: number;
    lastInstruction: boolean;
  };
  solPayment?: {
    lamports: number;
    destination: PublicKey;
  };
  tokenPayment?: {
    amount: number;
    mint: PublicKey;
    destinationAta: PublicKey;
  };
  startDate?: {
    date: number; // Unix timestamp in seconds
  };
  endDate?: {
    date: number; // Unix timestamp in seconds
  };
  thirdPartySigner?: {
    signerKey: PublicKey;
  };
  tokenGate?: {
    amount: number;
    mint: PublicKey;
  };
  gatekeeper?: {
    gatekeeperNetwork: PublicKey;
    expireOnUse: boolean;
  };
  endSettings?: {
    endSettingType: 'amount' | 'date';
    number: number;
  };
  allowList?: {
    merkleRoot: number[]; // 32-byte array
  };
  mintLimit?: {
    id: number;
    limit: number;
  };
  nftPayment?: {
    requiredCollection: PublicKey;
    destination: PublicKey;
  };
  redeemedAmount?: {
    maximum: number;
  };
  addressGate?: {
    address: PublicKey;
  };
  nftGate?: {
    requiredCollection: PublicKey;
  };
  nftBurn?: {
    requiredCollection: PublicKey;
  };
  tokenBurn?: {
    amount: number;
    mint: PublicKey;
  };
  freezeSolPayment?: {
    lamports: number;
    destination: PublicKey;
  };
  freezeTokenPayment?: {
    amount: number;
    mint: PublicKey;
    destinationAta: PublicKey;
  };
  programGate?: {
    additional: PublicKey[];
  };
  allocation?: {
    id: number;
    limit: number;
  };
  token2022Payment?: {
    amount: number;
    mint: PublicKey;
    destinationAta: PublicKey;
  };
}

export interface TierGuardGroup {
  label: string;
  tier: 'gtd' | 'fcfs' | 'public';
  guards: CandyMachineGuardConfig;
  startTime: Date;
  endTime?: Date;
  isActive: boolean;
  merkleRoot?: string;
  maxSupply: number;
  currentSupply: number;
}

export interface CollectionGuardConfiguration {
  collectionId: string;
  treasury: PublicKey;
  basePrice: number; // in SOL
  groups: TierGuardGroup[];
  defaultGroup?: string | undefined;
  createdAt: number;
  updatedAt: number;
}

export class CandyMachineGuardManager {
  private static readonly GUARD_STORAGE_KEY = 'vntg_candy_machine_guards';
  
  /**
   * Create guard configuration for GTD tier
   */
  static createGTDGuardGroup(
    collectionId: string,
    basePrice: number,
    treasury: PublicKey,
    merkleRoot: string,
    startTime: Date,
    duration: number, // minutes
    maxSupply: number = 100
  ): TierGuardGroup {
    const endTime = new Date(startTime.getTime() + duration * 60 * 1000);
    const discountedPrice = basePrice * 0.9; // 10% discount
    
    return {
      label: `${collectionId}_gtd`,
      tier: 'gtd',
      guards: {
        botTax: {
          lamports: LAMPORTS_PER_SOL * 0.01, // 0.01 SOL bot tax
          lastInstruction: true
        },
        solPayment: {
          lamports: Math.floor(discountedPrice * LAMPORTS_PER_SOL),
          destination: treasury
        },
        startDate: {
          date: Math.floor(startTime.getTime() / 1000)
        },
        endDate: {
          date: Math.floor(endTime.getTime() / 1000)
        },
        allowList: {
          merkleRoot: this.hexStringToByteArray(merkleRoot)
        },
        mintLimit: {
          id: 1, // GTD limit ID
          limit: 5 // Max 5 per wallet for GTD
        },
        endSettings: {
          endSettingType: 'amount',
          number: maxSupply
        }
      },
      startTime,
      endTime,
      isActive: true,
      merkleRoot,
      maxSupply,
      currentSupply: maxSupply
    };
  }

  /**
   * Create guard configuration for FCFS tier
   */
  static createFCFSGuardGroup(
    collectionId: string,
    basePrice: number,
    treasury: PublicKey,
    merkleRoot: string,
    startTime: Date,
    duration: number, // minutes
    maxSupply: number = 150
  ): TierGuardGroup {
    const endTime = new Date(startTime.getTime() + duration * 60 * 1000);
    const discountedPrice = basePrice * 0.8; // 20% discount
    
    return {
      label: `${collectionId}_fcfs`,
      tier: 'fcfs',
      guards: {
        botTax: {
          lamports: LAMPORTS_PER_SOL * 0.01,
          lastInstruction: true
        },
        solPayment: {
          lamports: Math.floor(discountedPrice * LAMPORTS_PER_SOL),
          destination: treasury
        },
        startDate: {
          date: Math.floor(startTime.getTime() / 1000)
        },
        endDate: {
          date: Math.floor(endTime.getTime() / 1000)
        },
        allowList: {
          merkleRoot: this.hexStringToByteArray(merkleRoot)
        },
        mintLimit: {
          id: 2, // FCFS limit ID
          limit: 3 // Max 3 per wallet for FCFS
        },
        endSettings: {
          endSettingType: 'amount',
          number: maxSupply
        }
      },
      startTime,
      endTime,
      isActive: true,
      merkleRoot,
      maxSupply,
      currentSupply: maxSupply
    };
  }

  /**
   * Create guard configuration for Public tier
   */
  static createPublicGuardGroup(
    collectionId: string,
    basePrice: number,
    treasury: PublicKey,
    startTime: Date,
    maxSupply: number = 750
  ): TierGuardGroup {
    return {
      label: `${collectionId}_public`,
      tier: 'public',
      guards: {
        botTax: {
          lamports: LAMPORTS_PER_SOL * 0.01,
          lastInstruction: true
        },
        solPayment: {
          lamports: Math.floor(basePrice * LAMPORTS_PER_SOL),
          destination: treasury
        },
        startDate: {
          date: Math.floor(startTime.getTime() / 1000)
        },
        mintLimit: {
          id: 3, // Public limit ID
          limit: 2 // Max 2 per wallet for public
        },
        endSettings: {
          endSettingType: 'amount',
          number: maxSupply
        }
      },
      startTime,
      isActive: true,
      maxSupply,
      currentSupply: maxSupply
    };
  }

  /**
   * Create complete guard configuration for a collection
   */
  static createCollectionGuardConfiguration(
    collectionId: string,
    basePrice: number,
    treasury: string,
    gtdMerkleRoot: string,
    fcfsMerkleRoot: string,
    gtdStartTime: Date,
    tierDurations: { gtd: number; fcfs: number }, // in minutes
    supplyAllocation: { gtd: number; fcfs: number; public: number }
  ): CollectionGuardConfiguration {
    const treasuryPubkey = new PublicKey(treasury);
    const fcfsStartTime = new Date(gtdStartTime.getTime() + tierDurations.gtd * 60 * 1000);
    const publicStartTime = new Date(fcfsStartTime.getTime() + tierDurations.fcfs * 60 * 1000);

    const groups: TierGuardGroup[] = [];

    // Create GTD group
    if (gtdMerkleRoot && supplyAllocation.gtd > 0) {
      groups.push(this.createGTDGuardGroup(
        collectionId,
        basePrice,
        treasuryPubkey,
        gtdMerkleRoot,
        gtdStartTime,
        tierDurations.gtd,
        supplyAllocation.gtd
      ));
    }

    // Create FCFS group
    if (fcfsMerkleRoot && supplyAllocation.fcfs > 0) {
      groups.push(this.createFCFSGuardGroup(
        collectionId,
        basePrice,
        treasuryPubkey,
        fcfsMerkleRoot,
        fcfsStartTime,
        tierDurations.fcfs,
        supplyAllocation.fcfs
      ));
    }

    // Create Public group
    if (supplyAllocation.public > 0) {
      groups.push(this.createPublicGuardGroup(
        collectionId,
        basePrice,
        treasuryPubkey,
        publicStartTime,
        supplyAllocation.public
      ));
    }

    const config: CollectionGuardConfiguration = {
      collectionId,
      treasury: treasuryPubkey,
      basePrice,
      groups,
      defaultGroup: groups[0]?.label,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };

    this.saveGuardConfiguration(collectionId, config);
    return config;
  }

  /**
   * Get guard configuration for collection
   */
  static getGuardConfiguration(collectionId: string): CollectionGuardConfiguration | null {
    try {
      const stored = localStorage.getItem(`${this.GUARD_STORAGE_KEY}_${collectionId}`);
      return stored ? JSON.parse(stored) : null;
    } catch (error) {
      console.error('Error loading guard configuration:', error);
      return null;
    }
  }

  /**
   * Save guard configuration
   */
  static saveGuardConfiguration(collectionId: string, config: CollectionGuardConfiguration): void {
    try {
      config.updatedAt = Date.now();
      localStorage.setItem(`${this.GUARD_STORAGE_KEY}_${collectionId}`, JSON.stringify(config));
      
      // Dispatch event for UI updates
      window.dispatchEvent(new CustomEvent('vntg-guard-config-updated', {
        detail: { collectionId, config }
      }));
      
      console.log(`✅ Saved guard configuration for ${collectionId}`);
    } catch (error) {
      console.error('Error saving guard configuration:', error);
    }
  }

  /**
   * Get current active guard group for a collection
   */
  static getCurrentActiveGuardGroup(collectionId: string): TierGuardGroup | null {
    const config = this.getGuardConfiguration(collectionId);
    if (!config) return null;

    const now = new Date();
    
    // Find the active group based on current time
    for (const group of config.groups) {
      if (!group.isActive) continue;
      
      if (now >= group.startTime && (!group.endTime || now <= group.endTime)) {
        return group;
      }
    }

    return null;
  }

  /**
   * Update guard group timing
   */
  static updateGuardGroupTiming(
    collectionId: string,
    tier: 'gtd' | 'fcfs' | 'public',
    startTime: Date,
    duration?: number
  ): boolean {
    const config = this.getGuardConfiguration(collectionId);
    if (!config) return false;

    const group = config.groups.find(g => g.tier === tier);
    if (!group) return false;

    group.startTime = startTime;
    if (duration && tier !== 'public') {
      group.endTime = new Date(startTime.getTime() + duration * 60 * 1000);
    }

    // Update guards
    group.guards.startDate = {
      date: Math.floor(startTime.getTime() / 1000)
    };

    if (group.endTime) {
      group.guards.endDate = {
        date: Math.floor(group.endTime.getTime() / 1000)
      };
    }

    this.saveGuardConfiguration(collectionId, config);
    return true;
  }

  /**
   * Update guard group supply
   */
  static updateGuardGroupSupply(
    collectionId: string,
    tier: 'gtd' | 'fcfs' | 'public',
    maxSupply: number,
    currentSupply?: number
  ): boolean {
    const config = this.getGuardConfiguration(collectionId);
    if (!config) return false;

    const group = config.groups.find(g => g.tier === tier);
    if (!group) return false;

    group.maxSupply = maxSupply;
    if (currentSupply !== undefined) {
      group.currentSupply = currentSupply;
    }

    // Update end settings
    if (group.guards.endSettings) {
      group.guards.endSettings.number = maxSupply;
    }

    this.saveGuardConfiguration(collectionId, config);
    return true;
  }

  /**
   * Update Merkle root for a tier
   */
  static updateMerkleRoot(
    collectionId: string,
    tier: 'gtd' | 'fcfs',
    merkleRoot: string
  ): boolean {
    const config = this.getGuardConfiguration(collectionId);
    if (!config) return false;

    const group = config.groups.find(g => g.tier === tier);
    if (!group) return false;

    group.merkleRoot = merkleRoot;
    
    // Update allowList guard
    if (group.guards.allowList) {
      group.guards.allowList.merkleRoot = this.hexStringToByteArray(merkleRoot);
    }

    this.saveGuardConfiguration(collectionId, config);
    return true;
  }

  /**
   * Pause/resume a specific guard group
   */
  static toggleGuardGroup(
    collectionId: string,
    tier: 'gtd' | 'fcfs' | 'public',
    isActive: boolean
  ): boolean {
    const config = this.getGuardConfiguration(collectionId);
    if (!config) return false;

    const group = config.groups.find(g => g.tier === tier);
    if (!group) return false;

    group.isActive = isActive;
    this.saveGuardConfiguration(collectionId, config);
    
    console.log(`${isActive ? '▶️' : '⏸️'} ${tier.toUpperCase()} tier ${isActive ? 'activated' : 'paused'} for ${collectionId}`);
    return true;
  }

  /**
   * Export guard configuration for Candy Machine deployment
   */
  static exportCandyMachineGuardConfig(collectionId: string): {
    groups: any[];
    guards: any;
  } | null {
    const config = this.getGuardConfiguration(collectionId);
    if (!config) return null;

    const groups = config.groups.map(group => ({
      label: group.label,
      guards: this.convertGuardsForCandyMachine(group.guards)
    }));

    return {
      groups,
      guards: config.groups[0] ? this.convertGuardsForCandyMachine(config.groups[0].guards) : {}
    };
  }

  /**
   * Get guard configuration summary
   */
  static getGuardConfigurationSummary(collectionId: string): {
    totalGroups: number;
    activeGroups: number;
    currentTier: string | null;
    nextTierStart: Date | null;
    totalSupply: number;
    remainingSupply: number;
  } | null {
    const config = this.getGuardConfiguration(collectionId);
    if (!config) return null;

    const activeGroups = config.groups.filter(g => g.isActive).length;
    const currentGroup = this.getCurrentActiveGuardGroup(collectionId);
    const totalSupply = config.groups.reduce((sum, g) => sum + g.maxSupply, 0);
    const remainingSupply = config.groups.reduce((sum, g) => sum + g.currentSupply, 0);

    // Find next tier start time
    const now = new Date();
    const nextGroup = config.groups
      .filter(g => g.startTime > now)
      .sort((a, b) => a.startTime.getTime() - b.startTime.getTime())[0];

    return {
      totalGroups: config.groups.length,
      activeGroups,
      currentTier: currentGroup?.tier || null,
      nextTierStart: nextGroup?.startTime || null,
      totalSupply,
      remainingSupply
    };
  }

  // Private utility methods

  /**
   * Convert hex string to byte array for Merkle root
   */
  private static hexStringToByteArray(hexString: string): number[] {
    // Remove '0x' prefix if present
    const cleanHex = hexString.replace(/^0x/, '');
    
    // Ensure even length
    const paddedHex = cleanHex.length % 2 === 0 ? cleanHex : '0' + cleanHex;
    
    const result: number[] = [];
    for (let i = 0; i < paddedHex.length; i += 2) {
      result.push(parseInt(paddedHex.substr(i, 2), 16));
    }
    
    // Ensure 32 bytes
    while (result.length < 32) {
      result.unshift(0);
    }
    
    return result.slice(0, 32);
  }

  /**
   * Convert guards to Candy Machine format
   */
  private static convertGuardsForCandyMachine(guards: CandyMachineGuardConfig): any {
    const converted: any = {};

    Object.entries(guards).forEach(([key, value]) => {
      if (value !== undefined && value !== null) {
        converted[key] = value;
      }
    });

    return converted;
  }

  /**
   * Validate guard configuration
   */
  static validateGuardConfiguration(config: CollectionGuardConfiguration): {
    isValid: boolean;
    errors: string[];
    warnings: string[];
  } {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Check for overlapping time periods
    const sortedGroups = config.groups
      .filter(g => g.isActive)
      .sort((a, b) => a.startTime.getTime() - b.startTime.getTime());

    for (let i = 0; i < sortedGroups.length - 1; i++) {
      const current = sortedGroups[i];
      const next = sortedGroups[i + 1];
      
      if (current?.endTime && next?.startTime && current.endTime && next.startTime < current.endTime) {
        errors.push(`Overlapping time periods: ${current.tier} and ${next.tier}`);
      }
    }

    // Check supply allocation
    const totalSupply = config.groups.reduce((sum, g) => sum + g.maxSupply, 0);
    if (totalSupply === 0) {
      errors.push('Total supply cannot be zero');
    }

    // Check treasury
    try {
      new PublicKey(config.treasury);
    } catch {
      errors.push('Invalid treasury public key');
    }

    // Check Merkle roots for whitelist tiers
    config.groups.forEach(group => {
      if ((group.tier === 'gtd' || group.tier === 'fcfs') && !group.merkleRoot) {
        warnings.push(`${group.tier.toUpperCase()} tier missing Merkle root`);
      }
    });

    return {
      isValid: errors.length === 0,
      errors,
      warnings
    };
  }
}

export default CandyMachineGuardManager;