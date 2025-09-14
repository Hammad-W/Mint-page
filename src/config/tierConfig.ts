// Enhanced Tier Configuration for VNTG NFT Platform
// Supports GTD → FCFS → PUBLIC with CSV whitelists and supply rollover

export interface TierConfig {
  name: string;
  displayName: string;
  order: number;
  startTime: Date | null;
  duration: number; // minutes
  price: number; // SOL
  discountPercent: number; // 0-100
  maxSupply: number;
  currentSupply: number;
  maxPerWallet: number;
  whitelistType: 'csv' | 'open' | 'none';
  whitelistFile?: string; // CSV filename
  isActive: boolean;
  isConfigurable: boolean;
}

export interface CollectionTierConfig {
  collectionId: string;
  basePrice: number;
  totalSupply: number;
  currentMinted: number;
  tiers: {
    gtd: TierConfig;
    fcfs: TierConfig;
    public: TierConfig;
  };
  supplyRollover: boolean; // Enable supply rollover between tiers
  emergencyPaused: boolean;
  lastUpdated: number;
}

// Default tier configurations
export const DEFAULT_TIER_CONFIG: Omit<CollectionTierConfig, 'collectionId'> = {
  basePrice: 0.15, // Full price
  totalSupply: 1000,
  currentMinted: 0,
  supplyRollover: true,
  emergencyPaused: false,
  lastUpdated: Date.now(),
  tiers: {
    gtd: {
      name: 'gtd',
      displayName: 'GTD (Guaranteed)',
      order: 1,
      startTime: null, // To be configured by admin
      duration: 30, // 30 minutes
      price: 0.10, // 10% discount from 0.15 base
      discountPercent: 33, // (0.15 - 0.10) / 0.15 * 100
      maxSupply: 100,
      currentSupply: 100,
      maxPerWallet: 5,
      whitelistType: 'csv',
      whitelistFile: 'gtd.csv',
      isActive: false,
      isConfigurable: true
    },
    fcfs: {
      name: 'fcfs',
      displayName: 'FCFS (First Come First Serve)',
      order: 2,
      startTime: null, // Auto-calculated: GTD end time
      duration: 30, // 30 minutes
      price: 0.12, // 20% discount from base
      discountPercent: 20, // (0.15 - 0.12) / 0.15 * 100
      maxSupply: 150,
      currentSupply: 150,
      maxPerWallet: 3,
      whitelistType: 'csv',
      whitelistFile: 'fcfs.csv',
      isActive: false,
      isConfigurable: true
    },
    public: {
      name: 'public',
      displayName: 'Public Mint',
      order: 3,
      startTime: null, // Auto-calculated: FCFS end time
      duration: 0, // Until sold out
      price: 0.15, // Full price
      discountPercent: 0,
      maxSupply: 0, // Auto-calculated: remaining supply
      currentSupply: 0,
      maxPerWallet: 2,
      whitelistType: 'open',
      isActive: false,
      isConfigurable: true
    }
  }
};

// Tier management class
export class TierManager {
  
  /**
   * Get tier configuration for a collection
   */
  static getTierConfig(collectionId: string): CollectionTierConfig {
    const stored = localStorage.getItem(`vntg_tier_config_${collectionId}`);
    if (stored) {
      try {
        return JSON.parse(stored);
      } catch (error) {
        console.warn('Failed to parse tier config, using defaults');
      }
    }
    
    return {
      collectionId,
      ...DEFAULT_TIER_CONFIG
    };
  }
  
  /**
   * Save tier configuration
   */
  static saveTierConfig(config: CollectionTierConfig): void {
    config.lastUpdated = Date.now();
    localStorage.setItem(`vntg_tier_config_${config.collectionId}`, JSON.stringify(config));
    
    // Dispatch event for UI updates
    window.dispatchEvent(new CustomEvent('vntg-tier-config-updated', {
      detail: { collectionId: config.collectionId, config }
    }));
  }
  
  /**
   * Get current active tier for a collection
   */
  static getCurrentTier(collectionId: string): TierConfig | null {
    const config = this.getTierConfig(collectionId);
    const now = new Date();
    
    // Check emergency pause
    if (config.emergencyPaused) {
      return null;
    }
    
    // Check tiers in order
    const tierOrder: (keyof typeof config.tiers)[] = ['gtd', 'fcfs', 'public'];
    
    for (const tierName of tierOrder) {
      const tier = config.tiers[tierName];
      
      if (!tier.isActive || !tier.startTime) continue;
      
      const endTime = tier.duration > 0 
        ? new Date(tier.startTime.getTime() + tier.duration * 60 * 1000)
        : null;
      
      // Check if tier is currently active
      if (now >= tier.startTime && (!endTime || now <= endTime)) {
        // Check if tier has supply remaining
        if (tier.currentSupply > 0) {
          return tier;
        }
      }
    }
    
    return null;
  }
  
  /**
   * Calculate supply rollover between tiers
   */
  static rolloverSupply(collectionId: string): void {
    const config = this.getTierConfig(collectionId);
    
    if (!config.supplyRollover) return;
    
    const now = new Date();
    
    // GTD → FCFS rollover
    const gtdTier = config.tiers.gtd;
    if (gtdTier.startTime && gtdTier.duration > 0) {
      const gtdEndTime = new Date(gtdTier.startTime.getTime() + gtdTier.duration * 60 * 1000);
      
      if (now > gtdEndTime && gtdTier.currentSupply > 0) {
        // Roll unsold GTD supply to FCFS
        config.tiers.fcfs.currentSupply += gtdTier.currentSupply;
        config.tiers.gtd.currentSupply = 0;
        
        console.log(`🔄 Rolled ${gtdTier.currentSupply} GTD supply to FCFS`);
      }
    }
    
    // FCFS → PUBLIC rollover
    const fcfsTier = config.tiers.fcfs;
    if (fcfsTier.startTime && fcfsTier.duration > 0) {
      const fcfsEndTime = new Date(fcfsTier.startTime.getTime() + fcfsTier.duration * 60 * 1000);
      
      if (now > fcfsEndTime && fcfsTier.currentSupply > 0) {
        // Roll unsold FCFS supply to PUBLIC
        config.tiers.public.currentSupply += fcfsTier.currentSupply;
        config.tiers.fcfs.currentSupply = 0;
        
        console.log(`🔄 Rolled ${fcfsTier.currentSupply} FCFS supply to PUBLIC`);
      }
    }
    
    this.saveTierConfig(config);
  }
  
  /**
   * Start a specific tier
   */
  static startTier(collectionId: string, tierName: keyof CollectionTierConfig['tiers']): void {
    const config = this.getTierConfig(collectionId);
    const tier = config.tiers[tierName];
    
    tier.isActive = true;
    tier.startTime = new Date();
    
    // Auto-calculate next tier start times
    if (tierName === 'gtd' && tier.duration > 0) {
      const fcfsStartTime = new Date(tier.startTime.getTime() + tier.duration * 60 * 1000);
      config.tiers.fcfs.startTime = fcfsStartTime;
      
      if (config.tiers.fcfs.duration > 0) {
        const publicStartTime = new Date(fcfsStartTime.getTime() + config.tiers.fcfs.duration * 60 * 1000);
        config.tiers.public.startTime = publicStartTime;
      }
    }
    
    this.saveTierConfig(config);
    
    console.log(`🚀 Started ${tier.displayName} for ${collectionId}`);
  }
  
  /**
   * Update tier pricing
   */
  static updateTierPricing(
    collectionId: string, 
    tierName: keyof CollectionTierConfig['tiers'], 
    price: number, 
    discountPercent?: number
  ): void {
    const config = this.getTierConfig(collectionId);
    const tier = config.tiers[tierName];
    
    tier.price = price;
    
    if (discountPercent !== undefined) {
      tier.discountPercent = discountPercent;
      // Auto-calculate base price if needed
      if (discountPercent > 0) {
        config.basePrice = price / (1 - discountPercent / 100);
      }
    }
    
    this.saveTierConfig(config);
    
    console.log(`💰 Updated ${tier.displayName} price to ${price} SOL (${tier.discountPercent}% discount)`);
  }
  
  /**
   * Pause a specific collection
   */
  static pauseCollection(collectionId: string, reason: string = 'Admin pause'): void {
    const config = this.getTierConfig(collectionId);
    config.emergencyPaused = true;
    
    // Log the pause
    localStorage.setItem(`vntg_pause_reason_${collectionId}`, reason);
    localStorage.setItem(`vntg_pause_time_${collectionId}`, Date.now().toString());
    
    this.saveTierConfig(config);
    
    console.log(`⏸️ Collection paused: ${collectionId} - ${reason}`);
  }
  
  /**
   * Resume a specific collection
   */
  static resumeCollection(collectionId: string): void {
    const config = this.getTierConfig(collectionId);
    config.emergencyPaused = false;
    
    // Clear pause data
    localStorage.removeItem(`vntg_pause_reason_${collectionId}`);
    localStorage.removeItem(`vntg_pause_time_${collectionId}`);
    
    this.saveTierConfig(config);
    
    console.log(`▶️ Collection resumed: ${collectionId}`);
  }

  /**
   * Emergency pause all tiers
   */
  static emergencyPause(collectionId: string, reason: string = 'Emergency pause'): void {
    const config = this.getTierConfig(collectionId);
    config.emergencyPaused = true;
    
    // Log the pause
    localStorage.setItem(`vntg_pause_reason_${collectionId}`, reason);
    localStorage.setItem(`vntg_pause_time_${collectionId}`, Date.now().toString());
    
    this.saveTierConfig(config);
    
    console.log(`🚨 Emergency pause activated for ${collectionId}: ${reason}`);
  }
  
  /**
   * Resume from emergency pause
   */
  static emergencyResume(collectionId: string): void {
    const config = this.getTierConfig(collectionId);
    config.emergencyPaused = false;
    
    // Clear pause data
    localStorage.removeItem(`vntg_pause_reason_${collectionId}`);
    localStorage.removeItem(`vntg_pause_time_${collectionId}`);
    
    this.saveTierConfig(config);
    
    console.log(`✅ Emergency pause lifted for ${collectionId}`);
  }
  
  /**
   * Record a mint transaction
   */
  static recordMint(collectionId: string, walletAddress: string, quantity: number, txHash: string): void {
    const config = this.getTierConfig(collectionId);
    const currentTier = this.getCurrentTier(collectionId);
    
    if (!currentTier) return;
    
    // Decrease current tier supply
    const tierKey = currentTier.name as keyof typeof config.tiers;
    config.tiers[tierKey].currentSupply = Math.max(0, config.tiers[tierKey].currentSupply - quantity);
    
    // Increase total minted
    config.currentMinted += quantity;
    
    // Save mint record
    const mintRecord = {
      walletAddress,
      quantity,
      tier: currentTier.name,
      price: currentTier.price,
      txHash,
      timestamp: Date.now()
    };
    
    const existingMints = JSON.parse(localStorage.getItem(`vntg_mints_${collectionId}`) || '[]');
    existingMints.push(mintRecord);
    localStorage.setItem(`vntg_mints_${collectionId}`, JSON.stringify(existingMints));
    
    this.saveTierConfig(config);
    
    console.log(`✅ Recorded mint: ${quantity} NFTs for ${walletAddress} in ${currentTier.displayName}`);
  }
}

// Export for easy access
export default TierManager;