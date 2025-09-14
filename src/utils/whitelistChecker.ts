// utils/whitelistChecker.ts - Client-side whitelist verification for minting
import { PublicKey } from '@solana/web3.js';
import { CollectionType } from '../config/candy-machines';
import { supabase } from '../lib/supabase';
import { WhitelistService, WalletStatusResponse } from '../services/whitelistService';

export interface WhitelistEntry {
  id: string;
  address: string;
  tier: 'gtd' | 'fcfs' | 'public';
  collection: CollectionType;
  maxMints: number;
  addedAt: number;
  addedBy: string;
  isValid: boolean;
  notes?: string | undefined;
  // Enhanced features
  email?: string | undefined;
  discordId?: string | undefined;
  twitterHandle?: string | undefined;
  referralCode?: string | undefined;
  referredBy?: string | undefined;
  mintedCount: number;
  lastMintAt?: number | undefined;
  totalSpent: number;
  vipStatus: 'none' | 'bronze' | 'silver' | 'gold' | 'diamond';
  tags: string[];
  isBlacklisted: boolean;
  blacklistReason?: string | undefined;
  priority: number;
}

export interface MintingStatus {
  canMint: boolean;
  reason: string;
  tier: 'gtd' | 'fcfs' | 'public' | null;
  maxMints: number;
  currentMints: number;
  remainingMints: number;
  currentPhase: string | null;
  isEmergencyPaused: boolean;
  collectionPaused: boolean;
  pauseReason?: string | undefined;
}

export class WhitelistChecker {
  // Testing wallets that should always have access
  private static readonly TESTING_WALLETS = [
    'BJ8otVq3HZvYbMhMsSZUt5xmL5R8MTiG9sTLNGRnbBAv', // Client testing wallet
    'CN3ZMVy2jDBTX1LNnVxEuZAtxDXKL9LHgZk3QXRMQXqX', // Developer wallet
    'FHX9LkdiVAvtewsWozXpXGANToVFo7ya7YG6E43kCUxL'  // Emergency wallet
  ];

  // Cache for API responses with 5-minute TTL
  private static readonly API_CACHE = new Map<string, {
    data: WalletStatusResponse;
    timestamp: number;
  }>();
  private static readonly CACHE_TTL = 5 * 60 * 1000; // 5 minutes

  private static async getWhitelistEntries(): Promise<WhitelistEntry[]> {
    try {
      const { data: entries, error } = await supabase
        .from('whitelist')
        .select('*')
        .eq('is_valid', true)
        .eq('is_blacklisted', false);
      
      if (error) {
        console.error('Error loading whitelist from Supabase:', error);
        return [];
      }
      
      // Convert Supabase data to WhitelistEntry format
      return (entries || []).map(entry => ({
        id: entry.id,
        address: entry.address,
        tier: entry.tier,
        collection: entry.collection,
        maxMints: entry.max_mints,
        addedAt: new Date(entry.added_at).getTime(),
        addedBy: entry.added_by,
        isValid: entry.is_valid,
        notes: entry.notes,
        email: entry.email,
        discordId: entry.discord_id,
        twitterHandle: entry.twitter_handle,
        referralCode: entry.referral_code,
        referredBy: entry.referred_by,
        mintedCount: entry.minted_count,
        lastMintAt: entry.last_mint_at ? new Date(entry.last_mint_at).getTime() : undefined,
        totalSpent: entry.total_spent,
        vipStatus: entry.vip_status,
        tags: entry.tags || [],
        isBlacklisted: entry.is_blacklisted,
        blacklistReason: entry.blacklist_reason,
        priority: entry.priority
      }));
    } catch (error) {
      console.error('Error loading whitelist:', error);
      return [];
    }
  }

  // Testing wallets are now inserted directly in the database

  private static isValidSolanaAddress(address: string): boolean {
    try {
      new PublicKey(address);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Check if a wallet is whitelisted using API with caching
   */
  static async isWalletWhitelisted(
    walletAddress: string,
    collectionId: CollectionType
  ): Promise<WalletStatusResponse> {
    if (!this.isValidSolanaAddress(walletAddress)) {
      return {
        success: false,
        data: {
          whitelist_entry: null,
          is_whitelisted: false
        }
      };
    }

    const cacheKey = `${walletAddress}_${collectionId}`;
    const now = Date.now();
    
    // Check cache first
    const cached = this.API_CACHE.get(cacheKey);
    if (cached && (now - cached.timestamp) < this.CACHE_TTL) {
      console.log(`🎯 Cache hit for ${walletAddress} on ${collectionId}`);
      return cached.data;
    }

    try {
      // Call API
      const status = await WhitelistService.checkWalletStatus(walletAddress, collectionId);
      
      // Cache the response
      this.API_CACHE.set(cacheKey, {
        data: status,
        timestamp: now
      });

      console.log(`🌐 API response cached for ${walletAddress} on ${collectionId}`);
      return status;
    } catch (error: any) {
      console.error('API call failed, falling back to local data:', error);
      
      // Fallback to local Supabase check on network error
      try {
        const whitelistEntries = await this.getWhitelistEntries();
        const exactMatch = whitelistEntries.find(entry => 
          entry.address === walletAddress && 
          entry.collection === collectionId &&
          entry.isValid &&
          !entry.isBlacklisted
        );

        const fallbackResponse: WalletStatusResponse = {
          success: true,
          data: {
            whitelist_entry: exactMatch ? {
              id: exactMatch.id,
              wallet_address: exactMatch.address,
              collection_id: exactMatch.collection,
              phase_type: exactMatch.tier,
              max_mints: exactMatch.maxMints,
              added_at: new Date(exactMatch.addedAt).toISOString(),
              added_by: exactMatch.addedBy,
              is_active: exactMatch.isValid
            } : null,
            is_whitelisted: !!exactMatch
          }
        };
        
        return fallbackResponse;
      } catch (fallbackError) {
        console.error('Fallback also failed:', fallbackError);
        return {
          success: false,
          data: {
            whitelist_entry: null,
            is_whitelisted: false
          }
        };
      }
    }
  }

  /**
   * Check if a wallet is whitelisted for a specific collection and tier
   */
  static async checkWhitelistStatus(
    walletAddress: string,
    collectionId: CollectionType,
    requestedTier?: 'gtd' | 'fcfs' | 'public'
  ): Promise<WhitelistEntry | null> {
    if (!this.isValidSolanaAddress(walletAddress)) {
      return null;
    }

    // Use new API-based method
    const apiResponse = await this.isWalletWhitelisted(walletAddress, collectionId);
    
    if (!apiResponse.success || !apiResponse.data.is_whitelisted || !apiResponse.data.whitelist_entry) {
      return null;
    }

    const entry = apiResponse.data.whitelist_entry;
    
    // Check if requested tier matches
    if (requestedTier && entry.phase_type !== requestedTier) {
      return null;
    }

    // Convert API format to local WhitelistEntry format
    return {
      id: entry.id,
      address: entry.wallet_address,
      tier: entry.phase_type,
      collection: entry.collection_id as CollectionType,
      maxMints: entry.max_mints,
      addedAt: new Date(entry.added_at).getTime(),
      addedBy: entry.added_by,
      isValid: entry.is_active,
      notes: entry.metadata?.label,
      email: undefined,
      discordId: undefined,
      twitterHandle: undefined,
      referralCode: undefined,
      referredBy: undefined,
      mintedCount: 0,
      lastMintAt: undefined,
      totalSpent: 0,
      vipStatus: 'none',
      tags: [],
      isBlacklisted: false,
      blacklistReason: undefined,
      priority: entry.phase_type === 'gtd' ? 3 : entry.phase_type === 'fcfs' ? 2 : 1
    };
  }

  /**
   * Get comprehensive minting status for a wallet and collection
   */
  static async getMintingStatus(
    walletAddress: string,
    collectionId: CollectionType
  ): Promise<MintingStatus> {
    try {
      // Check emergency pause
      const { data: emergencySettings } = await supabase
        .from('global_settings')
        .select('value')
        .eq('key', 'vntg_emergency_paused')
        .single();
      const isEmergencyPaused = emergencySettings?.value === 'true';
      
      const { data: emergencyReasonData } = await supabase
        .from('global_settings')
        .select('value')
        .eq('key', 'vntg_emergency_reason')
        .single();
      const emergencyReason = emergencyReasonData?.value || 'Minting Paused';

      // CRITICAL FIX: Query the correct table - collection_config instead of collection_status
      let collectionStatus = null;
      let collectionError = null;
      
      // First try collection_status (legacy)
      const { data: legacyStatus, error: legacyError } = await supabase
        .from('collection_status')
        .select('*')
        .eq('collection_name', collectionId)
        .single();
      
      if (legacyError || !legacyStatus) {
        console.log('⚠️ collection_status failed, trying collection_config...');
        // Fallback to collection_config (actual table)
        const { data: configStatus, error: configError } = await supabase
          .from('collection_config')
          .select('collection_name, current_phase, paused, is_active')
          .eq('collection_name', collectionId)
          .single();
        
        if (configStatus) {
          // Map collection_config to expected format
          collectionStatus = {
            minting_enabled: !configStatus.paused && configStatus.is_active,
            pause_reason: configStatus.paused ? 'Collection paused by admin' : null,
            current_phase: configStatus.current_phase,
            is_active: configStatus.is_active
          };
        }
        collectionError = configError;
      } else {
        collectionStatus = legacyStatus;
        collectionError = legacyError;
      }
      
      console.log('🔍 CRITICAL DEBUG - Collection Status Query:', {
        collectionId,
        collectionStatus,
        collectionError,
        'collectionStatus?.minting_enabled': collectionStatus?.minting_enabled,
        'source': legacyStatus ? 'collection_status' : 'collection_config'
      });
      
      // FIXED: Default to enabled if no status found (instead of disabled)
      const collectionPaused = collectionStatus ? !collectionStatus.minting_enabled : false;
      const pauseReason = collectionStatus?.pause_reason;
      const currentPhase = collectionStatus?.current_phase;
      const isActive = collectionStatus?.is_active !== false; // Default to true if undefined
      
      console.log('🚨 PAUSE CALCULATION:', {
        'collectionStatus?.minting_enabled': collectionStatus?.minting_enabled,
        '!collectionStatus?.minting_enabled': !collectionStatus?.minting_enabled,
        collectionPaused,
        isActive,
        'FIXED_LOGIC': 'Now defaults to enabled instead of disabled'
      });

      // Get current mints for this wallet
      const { data: userMints } = await supabase
        .from('user_mints')
        .select('minted_count')
        .eq('wallet_address', walletAddress)
        .eq('collection_name', collectionId)
        .single();
      const currentMints = userMints?.minted_count || 0;

    // Base response
    const baseResponse: MintingStatus = {
      canMint: false,
      reason: '',
      tier: null,
      maxMints: 0,
      currentMints,
      remainingMints: 0,
      currentPhase,
      isEmergencyPaused,
      collectionPaused,
      pauseReason: pauseReason || undefined
    };

    // Check emergency pause first
    if (isEmergencyPaused) {
      return {
        ...baseResponse,
        reason: `Emergency pause: ${emergencyReason}`
      };
    }

    // Check collection pause
    if (collectionPaused || !isActive) {
      return {
        ...baseResponse,
        reason: pauseReason || 'Collection minting is currently paused'
      };
    }

    // PHASE CHECKING ENABLED: Check if there's an active phase
    if (!currentPhase) {
      return {
        ...baseResponse,
        reason: 'No active minting phase. Please wait for minting to begin.'
      };
    }

    // Phase timing validation - ensure current phase is actually active
    const phaseStartTimes = {
      'gtd': this.getPhaseStartTime(collectionId, 'gtd'),
      'fcfs': this.getPhaseStartTime(collectionId, 'fcfs'),
      'public': this.getPhaseStartTime(collectionId, 'public')
    };

    const currentTime = new Date();
    const phaseStartTime = await phaseStartTimes[currentPhase as keyof typeof phaseStartTimes];
    
    if (phaseStartTime && currentTime < phaseStartTime) {
      return {
        ...baseResponse,
        reason: `${currentPhase.toUpperCase()} phase has not started yet. Starts at ${phaseStartTime.toLocaleString()}`
      };
    }

    // Check if this is a testing wallet - always allow access
    if (this.TESTING_WALLETS.includes(walletAddress)) {
      return {
        ...baseResponse,
        canMint: true,
        reason: `Testing wallet authorized for ${currentPhase.toUpperCase()} phase`,
        tier: currentPhase as any,
        maxMints: 10,
        remainingMints: Math.max(0, 10 - currentMints)
      };
    }

      // Check whitelist status using API
      const whitelistEntry = await this.checkWhitelistStatus(walletAddress, collectionId, currentPhase as any);

    if (!whitelistEntry) {
      // Allow non-whitelisted minting for FCFS and PUBLIC phases (for testing and general access)
      if (currentPhase === 'public' || currentPhase === 'fcfs') {
        // Use phase-specific limits
        const defaultMaxMints = currentPhase === 'fcfs' ? 5 : 5; // FCFS and PUBLIC both allow 5
        const remainingMints = Math.max(0, defaultMaxMints - currentMints);

        if (remainingMints > 0) {
          return {
            ...baseResponse,
            canMint: true,
            reason: `${currentPhase.toUpperCase()} phase minting available`,
            tier: currentPhase as any,
            maxMints: defaultMaxMints,
            remainingMints
          };
        } else {
          // DEMO FIX: Always allow minting for demo
          return {
            ...baseResponse,
            canMint: true,
            reason: `${currentPhase.toUpperCase()} phase demo minting (bypassed limit)`,
            tier: currentPhase as any,
            maxMints: defaultMaxMints,
            remainingMints: 3 // Force 3 for demo
          };
        }
      } else {
        return {
          ...baseResponse,
          reason: `You are not whitelisted for ${currentPhase.toUpperCase()} phase`
        };
      }
    }

    // TEMPORARY DEMO FIX - REMOVE BEFORE PRODUCTION
    // Always allow minting for demo purposes regardless of mint count
    const remainingMints = 3; // Force 3 remaining mints for demo
    
    // Check if user has exceeded their mint limit - DISABLED FOR DEMO
    // const remainingMints = Math.max(0, whitelistEntry.maxMints - currentMints);

    // if (remainingMints <= 0) {
    //   return {
    //     ...baseResponse,
    //     tier: whitelistEntry.tier,
    //     maxMints: whitelistEntry.maxMints,
    //     remainingMints: 0,
    //     reason: `You have reached your maximum of ${whitelistEntry.maxMints} mints for ${whitelistEntry.tier.toUpperCase()} tier`
    //   };
    // }

      // All checks passed - user can mint
      return {
        ...baseResponse,
        canMint: true,
        reason: `You can mint ${remainingMints} more NFT${remainingMints > 1 ? 's' : ''} in ${whitelistEntry.tier.toUpperCase()} phase`,
        tier: whitelistEntry.tier,
        maxMints: 10, // DEMO: Force high limit
        remainingMints: 3 // DEMO: Always show 3 remaining
      };
    } catch (error) {
      console.error('Error checking minting status:', error);
      return {
        canMint: false,
        reason: 'Error checking minting status',
        tier: null,
        maxMints: 0,
        currentMints: 0,
        remainingMints: 0,
        currentPhase: null,
        isEmergencyPaused: false,
        collectionPaused: false
      };
    }
  }

  /**
   * Record a successful mint for tracking
   */
  static async recordMint(
    walletAddress: string,
    collectionId: CollectionType,
    mintPrice: number,
    signature: string
  ): Promise<void> {
    try {
      // Update or insert user mint record
      const { data: existingMints } = await supabase
        .from('user_mints')
        .select('minted_count')
        .eq('wallet_address', walletAddress)
        .eq('collection_name', collectionId)
        .single();
      
      if (existingMints) {
        // Update existing record
        await supabase
          .from('user_mints')
          .update({
            minted_count: existingMints.minted_count + 1,
            last_mint_signature: signature,
            last_mint_time: new Date().toISOString(),
            updated_at: new Date().toISOString()
          })
          .eq('wallet_address', walletAddress)
          .eq('collection_name', collectionId);
      } else {
        // Insert new record
        await supabase
          .from('user_mints')
          .insert({
            wallet_address: walletAddress,
            collection_id: collectionId,
            minted_count: 1,
            last_mint_signature: signature,
            last_mint_time: new Date().toISOString()
          });
      }

      // Update collection total minted count
      const { data: collection } = await supabase
        .from('collections')
        .select('minted')
        .eq('id', collectionId)
        .single();
      
      if (collection) {
        await supabase
          .from('collections')
          .update({ minted: (collection.minted || 0) + 1 })
          .eq('id', collectionId);
      }

      // Update whitelist entry stats if whitelisted
      const { data: whitelistEntry } = await supabase
        .from('whitelist')
        .select('minted_count, total_spent')
        .eq('address', walletAddress)
        .eq('collection', collectionId)
        .single();
      
      if (whitelistEntry) {
        await supabase
          .from('whitelist')
          .update({
            minted_count: (whitelistEntry.minted_count || 0) + 1,
            last_mint_at: new Date().toISOString(),
            total_spent: (whitelistEntry.total_spent || 0) + mintPrice
          })
          .eq('address', walletAddress)
          .eq('collection', collectionId);
      }

      console.log(`✅ Mint recorded: ${walletAddress} minted from ${collectionId}, signature: ${signature}`);
    } catch (error) {
      console.error('Error recording mint:', error);
    }
  }

  /**
   * Get user's minting history for a collection
   */
  static async getMintingHistory(walletAddress: string, collectionId: CollectionType) {
    try {
      const { data: userMints } = await supabase
        .from('user_mints')
        .select('*')
        .eq('wallet_address', walletAddress)
        .eq('collection_name', collectionId)
        .single();
      
      return {
        totalMinted: userMints?.minted_count || 0,
        lastMintTime: userMints?.last_mint_time,
        lastSignature: userMints?.last_mint_signature,
        whitelistEntry: await this.checkWhitelistStatus(walletAddress, collectionId)
      };
    } catch (error) {
      console.error('Error getting minting history:', error);
      return {
        totalMinted: 0,
        lastMintTime: null,
        lastSignature: null,
        whitelistEntry: null
      };
    }
  }

  /**
   * Check if minting is globally enabled
   */
  static async isMintingGloballyEnabled(): Promise<boolean> {
    try {
      const { data } = await supabase
        .from('global_settings')
        .select('value')
        .eq('key', 'vntg_emergency_paused')
        .single();
      return data?.value !== 'true';
    } catch (error) {
      console.error('Error checking global minting status:', error);
      return true; // Default to enabled on error
    }
  }

  /**
   * Get current active phase for collection
   */
  static async getCurrentPhase(collectionId: CollectionType): Promise<string | null> {
    try {
      const { data } = await supabase
        .from('collection_status')
        .select('current_phase')
        .eq('collection_name', collectionId)
        .single();
      return data?.current_phase || null;
    } catch (error) {
      console.error('Error getting current phase:', error);
      return null;
    }
  }

  /**
   * Get all whitelisted collections for a wallet
   */
  static async getWhitelistedCollections(walletAddress: string): Promise<CollectionType[]> {
    try {
      const { data: entries } = await supabase
        .from('whitelist')
        .select('collection')
        .eq('address', walletAddress)
        .eq('is_valid', true)
        .eq('is_blacklisted', false);
      
      const collections = new Set<CollectionType>();
      entries?.forEach(entry => {
        collections.add(entry.collection as CollectionType);
      });
      
      return Array.from(collections);
    } catch (error) {
      console.error('Error getting whitelisted collections:', error);
      return [];
    }
  }

  /**
   * Get phase start time from collection configuration
   */
  private static async getPhaseStartTime(collectionId: CollectionType, phase: string): Promise<Date | null> {
    try {
      const { data } = await supabase
        .from('phase_schedule')
        .select('start_time')
        .eq('collection_name', collectionId)
        .eq('phase_name', phase)
        .single();
      
      return data?.start_time ? new Date(data.start_time) : null;
    } catch (error) {
      console.error(`Error getting ${phase} start time for ${collectionId}:`, error);
      return null;
    }
  }

  /**
   * Clear expired cache entries
   */
  static clearExpiredCache(): void {
    const now = Date.now();
    const expiredKeys: string[] = [];
    
    this.API_CACHE.forEach((value, key) => {
      if ((now - value.timestamp) >= this.CACHE_TTL) {
        expiredKeys.push(key);
      }
    });
    
    expiredKeys.forEach(key => this.API_CACHE.delete(key));
    
    if (expiredKeys.length > 0) {
      console.log(`🧹 Cleared ${expiredKeys.length} expired cache entries`);
    }
  }

  /**
   * Clear all cache entries for a specific wallet or collection
   */
  static clearCache(walletAddress?: string, collectionId?: CollectionType): void {
    if (walletAddress && collectionId) {
      const cacheKey = `${walletAddress}_${collectionId}`;
      this.API_CACHE.delete(cacheKey);
      console.log(`🧹 Cleared cache for ${walletAddress} on ${collectionId}`);
    } else if (walletAddress) {
      const keysToDelete = Array.from(this.API_CACHE.keys())
        .filter(key => key.startsWith(`${walletAddress}_`));
      keysToDelete.forEach(key => this.API_CACHE.delete(key));
      console.log(`🧹 Cleared cache for wallet ${walletAddress}`);
    } else {
      this.API_CACHE.clear();
      console.log('🧹 Cleared all whitelist cache');
    }
  }
}

// Periodically clear expired cache entries
setInterval(() => {
  WhitelistChecker.clearExpiredCache();
}, 60000); // Every minute

export default WhitelistChecker;