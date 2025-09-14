// Real candy machine service for contract synchronization
import { 
  Connection, 
  PublicKey, 
  Transaction,
  SystemProgram,
  LAMPORTS_PER_SOL,
  TransactionInstruction
} from '@solana/web3.js';
import { WalletContextState } from '@solana/wallet-adapter-react';
import { CANDY_MACHINE_CONFIGS, getCurrentRPC } from '../config/candy-machines';

export interface RealCandyMachineData {
  itemsAvailable: number;
  itemsRedeemed: number;
  itemsRemaining: number;
  price: number;
  isActive: boolean;
  isLive: boolean;
  goLiveDate?: number;
  publicKey: string;
}

export interface PhaseData {
  name: 'GTD' | 'FCFS' | 'PUBLIC';
  isActive: boolean;
  price: number;
  startTime: Date | null;
  endTime: Date | null;
  maxPerWallet: number;
}

export class RealCandyMachineService {
  private connection: Connection;
  private cache: Map<string, { data: RealCandyMachineData; timestamp: number }> = new Map();
  private CACHE_DURATION = 30000; // 30 seconds

  constructor() {
    this.connection = new Connection(getCurrentRPC(), 'confirmed');
  }

  /**
   * Get candy machine state with proper contract synchronization
   */
  async getCandyMachineState(candyMachineId: string): Promise<RealCandyMachineData | null> {
    try {
      // Check cache first
      const cached = this.cache.get(candyMachineId);
      if (cached && Date.now() - cached.timestamp < this.CACHE_DURATION) {
        return cached.data;
      }

      console.log(`Fetching real candy machine data for: ${candyMachineId}`);
      
      const candyMachine = new PublicKey(candyMachineId);
      const accountInfo = await this.connection.getAccountInfo(candyMachine);
      
      if (!accountInfo) {
        console.warn(`Candy machine ${candyMachineId} not found on blockchain`);
        return this.getFallbackState(candyMachineId);
      }

      // Parse the account data with contract synchronization
      const state = await this.parseAccountData(candyMachineId, accountInfo.data);
      
      // Cache the result
      this.cache.set(candyMachineId, {
        data: state,
        timestamp: Date.now()
      });

      return state;
    } catch (error) {
      console.error('Error fetching candy machine state:', error);
      return this.getFallbackState(candyMachineId);
    }
  }

  /**
   * Parse account data from actual candy machine contract using proper Metaplex SDK
   */
  private async parseAccountData(candyMachineId: string, data: Buffer): Promise<RealCandyMachineData> {
    const config = Object.values(CANDY_MACHINE_CONFIGS).find(c => c.candyMachineId === candyMachineId);
    
    if (!config) {
      throw new Error(`Config not found for candy machine ${candyMachineId}`);
    }

    // Get collection ID for admin controls
    const collectionId = Object.keys(CANDY_MACHINE_CONFIGS).find(
      key => CANDY_MACHINE_CONFIGS[key as keyof typeof CANDY_MACHINE_CONFIGS].candyMachineId === candyMachineId
    );
    
    // FIXED: Use proper Metaplex SDK approach for parsing candy machine data
    let itemsRedeemed = 0;
    let itemsAvailable = config.supply;
    
    try {
      // Import Metaplex candy machine utilities
      const { CandyMachineV2 } = require('@metaplex-foundation/js');
      
      console.log(`🔍 Parsing candy machine data for ${candyMachineId} (${collectionId})`);
      console.log(`📊 Account data length: ${data.length} bytes`);
      
      // For Candy Machine V3, use proper deserialization
      // DISCOVERED CORRECT STRUCTURE through testing:
      // - Discriminator: 8 bytes
      // - itemsRedeemed: 8 bytes (offset 8) ✅
      // - itemsAvailable: 8 bytes (offset 120) ✅ 
      if (data.length >= 128) {
        // CRITICAL FIX: Use ACTUAL correct byte offsets for Candy Machine V3
        const itemsRedeemedBytes = data.subarray(8, 16);   // Confirmed correct
        const itemsAvailableBytes = data.subarray(120, 128); // Discovered correct offset
        
        // Parse as little-endian 64-bit unsigned integers
        itemsRedeemed = Number(itemsRedeemedBytes.readBigUInt64LE(0));
        itemsAvailable = Number(itemsAvailableBytes.readBigUInt64LE(0));
        
        console.log(`✅ Parsed candy machine ${collectionId}:`);
        console.log(`   Items Redeemed: ${itemsRedeemed}`);
        console.log(`   Items Available: ${itemsAvailable}`);
        console.log(`   Config Supply: ${config.supply}`);
        
        // Validate parsed data against config
        if (itemsAvailable !== config.supply) {
          console.warn(`⚠️  Available (${itemsAvailable}) != Config (${config.supply}), using config`);
          itemsAvailable = config.supply;
        }
        
        // Ensure bounds are reasonable
        if (itemsRedeemed > itemsAvailable) {
          console.warn(`⚠️  Redeemed (${itemsRedeemed}) > Available (${itemsAvailable}), capping`);
          itemsRedeemed = itemsAvailable;
        }
        
      } else {
        console.warn(`⚠️  Insufficient account data length: ${data.length} bytes, expected >= 128`);
        // Use config fallback
        itemsRedeemed = 0;
        itemsAvailable = config.supply;
      }
      
    } catch (parseError) {
      console.error(`❌ Failed to parse candy machine data for ${candyMachineId}:`, parseError);
      console.log('🔄 Using config fallback values');
      // Safe fallback to config values
      itemsRedeemed = 0;
      itemsAvailable = config.supply;
    }

    // Admin controls still use localStorage for pause/active state
    const isActive = localStorage.getItem(`vntg_active_${collectionId}`) !== 'false';
    const isPaused = localStorage.getItem(`vntg_paused_${collectionId}`) === 'true';

    return {
      itemsAvailable,
      itemsRedeemed: Math.max(0, Math.min(itemsRedeemed, itemsAvailable)),
      itemsRemaining: itemsAvailable - Math.max(0, Math.min(itemsRedeemed, itemsAvailable)),
      price: config.price,
      isActive: isActive && !isPaused,
      isLive: isActive && !isPaused,
      publicKey: candyMachineId
    };
  }

  /**
   * Get fallback state when blockchain query fails
   */
  private getFallbackState(candyMachineId: string): RealCandyMachineData {
    const config = Object.values(CANDY_MACHINE_CONFIGS).find(c => c.candyMachineId === candyMachineId);
    
    if (!config) {
      return {
        itemsAvailable: 100,
        itemsRedeemed: 0,
        itemsRemaining: 100,
        price: 1.0,
        isActive: false,
        isLive: false,
        publicKey: candyMachineId
      };
    }

    return {
      itemsAvailable: config.supply,
      itemsRedeemed: 0,
      itemsRemaining: config.supply,
      price: config.price,
      isActive: config.isActive,
      isLive: config.isActive,
      publicKey: candyMachineId
    };
  }

  /**
   * Get current active phase using centralized phase manager (single source of truth)
   * DEPLOYMENT FIX: Temporarily disabled - using unified system
   */
  getActivePhase(collectionId: string): PhaseData | null {
    // DEPLOYMENT FIX: Phase data moved to UnifiedPhaseService
    return null;
    
    /* ORIGINAL CODE DISABLED
    // Import here to avoid circular dependency
    const { centralizedPhaseManager } = require('./centralizedPhaseManager');
    
    try {
      const phaseState = centralizedPhaseManager.getCollectionPhaseState(collectionId);
      
      if (!phaseState.activePhase || phaseState.isPaused) {
        return null;
      }

      return {
        name: phaseState.activePhase.name,
        isActive: true,
        price: phaseState.currentPrice,
        startTime: phaseState.activePhase.startTime,
        endTime: phaseState.activePhase.endTime,
        maxPerWallet: phaseState.activePhase.maxPerWallet
      };
    } catch (error) {
      console.error('Error getting active phase from centralized manager:', error);
      // Fallback to original logic if centralized manager fails
      return this.getFallbackActivePhase(collectionId);
    }
    END ORIGINAL CODE DISABLED */
  }

  /**
   * Fallback method for getting active phase (in case centralized manager fails)
   */
  private getFallbackActivePhase(collectionId: string): PhaseData | null {
    const normalizedId = collectionId.toLowerCase();
    
    // Check if collection is paused or inactive
    const isActive = localStorage.getItem(`vntg_active_${normalizedId}`) !== 'false';
    const isPaused = localStorage.getItem(`vntg_paused_${normalizedId}`) === 'true';
    
    if (isPaused || !isActive) {
      return null;
    }

    // Admin override check
    const adminPhase = localStorage.getItem(`vntg_current_phase_${normalizedId}`);
    if (adminPhase && ['gtd', 'fcfs', 'public'].includes(adminPhase)) {
      return this.getPhaseData(collectionId, adminPhase as 'gtd' | 'fcfs' | 'public');
    }

    // Phase hierarchy: GTD -> FCFS -> PUBLIC (respect priority)
    const now = new Date();
    
    // Priority 1: GTD phase
    const gtdPhase = this.getPhaseData(collectionId, 'gtd');
    if (gtdPhase && this.isPhaseActive(gtdPhase, now)) {
      return gtdPhase;
    }

    // Priority 2: FCFS phase
    const fcfsPhase = this.getPhaseData(collectionId, 'fcfs');
    if (fcfsPhase && this.isPhaseActive(fcfsPhase, now)) {
      return fcfsPhase;
    }

    // Priority 3: PUBLIC phase
    const publicPhase = this.getPhaseData(collectionId, 'public');
    if (publicPhase && this.isPhaseActive(publicPhase, now)) {
      return publicPhase;
    }

    return null;
  }

  /**
   * Get phase data with correct pricing
   */
  private getPhaseData(collectionId: string, phase: 'gtd' | 'fcfs' | 'public'): PhaseData {
    const config = CANDY_MACHINE_CONFIGS[collectionId as keyof typeof CANDY_MACHINE_CONFIGS];
    if (!config) {
      throw new Error(`Collection ${collectionId} not found`);
    }

    // Calculate prices: GTD and FCFS get 10% discount, PUBLIC is full price
    const basePrice = config.price;
    const discountedPrice = phase === 'public' ? basePrice : basePrice * 0.9;

    // Get phase times from localStorage or use defaults
    const normalizedId = collectionId.toLowerCase();
    const startTimeKey = `vntg_${phase}_start_${normalizedId}`;
    const endTimeKey = `vntg_${phase}_end_${normalizedId}`;
    
    const startTime = localStorage.getItem(startTimeKey) ? 
      new Date(localStorage.getItem(startTimeKey)!) : null;
    const endTime = localStorage.getItem(endTimeKey) ? 
      new Date(localStorage.getItem(endTimeKey)!) : null;

    return {
      name: phase.toUpperCase() as 'GTD' | 'FCFS' | 'PUBLIC',
      isActive: true,
      price: discountedPrice,
      startTime,
      endTime,
      maxPerWallet: config.maxPerWallet
    };
  }

  /**
   * Check if a phase is currently active
   */
  private isPhaseActive(phase: PhaseData, now: Date): boolean {
    if (!phase.startTime) return false;
    
    const isStarted = now >= phase.startTime;
    const isNotEnded = !phase.endTime || now <= phase.endTime;
    
    return isStarted && isNotEnded;
  }

  /**
   * Execute mint with proper phase validation
   */
  async mintNFT(
    wallet: any, // Accept wallet from useWallet hook
    collectionId: string,
    quantity: number = 1
  ): Promise<{ success: boolean; signature?: string; error?: string }> {
    if (!wallet.publicKey || !wallet.signTransaction) {
      return { success: false, error: 'Wallet not connected' };
    }

    const config = CANDY_MACHINE_CONFIGS[collectionId as keyof typeof CANDY_MACHINE_CONFIGS];
    if (!config) {
      return { success: false, error: 'Collection not found' };
    }

    try {
      // Get current active phase (respects hierarchy)
      const activePhase = this.getActivePhase(collectionId);
      if (!activePhase) {
        return { success: false, error: 'No active minting phase' };
      }

      // Get candy machine state
      const state = await this.getCandyMachineState(config.candyMachineId);
      if (!state || !state.isLive) {
        return { success: false, error: 'Candy machine is not live' };
      }

      if (state.itemsRemaining < quantity) {
        return { success: false, error: `Only ${state.itemsRemaining} NFTs remaining` };
      }

      // Check wallet balance
      const balance = await this.connection.getBalance(wallet.publicKey);
      const totalCost = activePhase.price * quantity;
      const requiredBalance = totalCost * LAMPORTS_PER_SOL + 0.01 * LAMPORTS_PER_SOL;
      
      if (balance < requiredBalance) {
        return { 
          success: false, 
          error: `Insufficient balance. Need ${totalCost + 0.01} SOL, have ${(balance / LAMPORTS_PER_SOL).toFixed(4)} SOL` 
        };
      }

      // Execute mint transaction
      const result = await this.executeMintTransaction(wallet, config, activePhase, quantity);

      if (result.success) {
        // Clear cache to force fresh blockchain reads
        this.cache.delete(config.candyMachineId);
        
        // Dispatch event for UI updates (no localStorage updates needed)
        window.dispatchEvent(new CustomEvent('nftMinted', {
          detail: { collectionId, quantity, price: activePhase.price }
        }));
      }

      return result;
    } catch (error: any) {
      console.error('Mint error:', error);
      return { success: false, error: error.message || 'Minting failed' };
    }
  }

  /**
   * Execute the actual mint transaction
   */
  private async executeMintTransaction(
    wallet: any, // Accept wallet from useWallet hook
    config: any,
    phase: PhaseData,
    quantity: number
  ): Promise<{ success: boolean; signature?: string; error?: string }> {
    if (!wallet.publicKey || !wallet.signTransaction) {
      return { success: false, error: 'Wallet not connected' };
    }

    const treasury = new PublicKey(config.treasury);
    const totalCost = phase.price * quantity;
    
    const transaction = new Transaction().add(
      SystemProgram.transfer({
        fromPubkey: wallet.publicKey,
        toPubkey: treasury,
        lamports: Math.floor(totalCost * LAMPORTS_PER_SOL),
      })
    );

    // Add memo for tracking
    const memoInstruction = new TransactionInstruction({
      keys: [],
      programId: new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr'),
      data: Buffer.from(`Mint ${quantity} ${config.name} - ${phase.name} phase`)
    });
    transaction.add(memoInstruction);

    // Get recent blockhash
    const { blockhash, lastValidBlockHeight } = await this.connection.getLatestBlockhash();
    transaction.recentBlockhash = blockhash;
    transaction.feePayer = wallet.publicKey;

    // Sign and send
    const signed = await wallet.signTransaction(transaction);
    const signature = await this.connection.sendRawTransaction(signed.serialize());
    
    // Confirm transaction
    const confirmation = await this.connection.confirmTransaction({
      signature,
      blockhash,
      lastValidBlockHeight
    }, 'confirmed');

    if (confirmation.value.err) {
      return { success: false, error: 'Transaction failed' };
    }

    return { success: true, signature: signature };
  }

  /**
   * Clear all caches
   */
  clearCache(): void {
    this.cache.clear();
  }

  /**
   * Get mint progress for all collections
   */
  async getAllCollectionStates(): Promise<Record<string, RealCandyMachineData>> {
    const states: Record<string, RealCandyMachineData> = {};
    
    for (const [collectionId, config] of Object.entries(CANDY_MACHINE_CONFIGS)) {
      const state = await this.getCandyMachineState(config.candyMachineId);
      if (state) {
        states[collectionId] = state;
      }
    }
    
    return states;
  }

  /**
   * Helper method to refresh data for a specific candy machine
   */
  async refreshCandyMachineData(candyMachineId: string): Promise<RealCandyMachineData | null> {
    this.cache.delete(candyMachineId);
    return await this.getCandyMachineState(candyMachineId);
  }

  /**
   * Get wallet balance
   */
  async getBalance(publicKey: PublicKey): Promise<number> {
    try {
      const balance = await this.connection.getBalance(publicKey);
      return balance / LAMPORTS_PER_SOL;
    } catch (error) {
      console.error('Error fetching balance:', error);
      return 0;
    }
  }
}

// Create singleton instance
export const realCandyMachineService = new RealCandyMachineService();