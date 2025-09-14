// Enhanced Whitelist Checker for VNTG NFT Tiered Minting System
// Integrates CSV whitelist, Merkle tree verification, and Candy Machine guard validation

import { Connection, PublicKey } from '@solana/web3.js';
import CSVWhitelistManager, { CSVWhitelistEntry } from './csvWhitelistManager';
import MerkleTreeManager from './merkleTreeManager';
import CandyMachineGuardManager from '../config/candyMachineGuards';
// DEPLOYMENT FIX: Removed centralized phase manager - using unified system
import { CollectionType } from '../config/candy-machines';

export type WhitelistTier = 'gtd' | 'fcfs' | 'public';

export interface WhitelistCheckResult {
  isWhitelisted: boolean;
  tier: WhitelistTier | null;
  priority: number;
  expires?: Date | undefined;
  maxMints?: number | undefined;
  currentMints?: number | undefined;
  canMint: boolean;
  reason?: string | undefined;
  merkleProof?: string[] | null | undefined;
  merkleIndex?: number | null | undefined;
  guardGroupActive?: boolean | undefined;
  phaseActive?: boolean | undefined;
}

export interface ComprehensiveWhitelistResult {
  wallet: string;
  collectionId: CollectionType;
  currentPhase: WhitelistTier | 'ended' | 'not_started';
  phaseMintingActive: boolean;
  whitelistResults: {
    gtd?: WhitelistCheckResult;
    fcfs?: WhitelistCheckResult;
    public?: WhitelistCheckResult;
  };
  bestEligibleTier: WhitelistTier | null;
  canMintInCurrentPhase: boolean;
  nextAvailablePhase?: WhitelistTier | null | undefined;
  nextPhaseStartTime?: Date | null | undefined;
  recommendations: string[];
  errors: string[];
  merkleValidation: {
    gtdValid: boolean;
    fcfsValid: boolean;
    gtdProof?: string[] | null | undefined;
    fcfsProof?: string[] | null | undefined;
  };
  guardStatus: {
    currentGroup: string | null;
    groupActive: boolean;
    guardValidationErrors: string[];
  };
}

export class EnhancedWhitelistChecker {
  private static readonly TIER_PRIORITY = { 'gtd': 3, 'fcfs': 2, 'public': 1 };

  /**
   * Perform comprehensive whitelist check for a wallet and collection
   */
  static async performComprehensiveCheck(
    walletAddress: string,
    collectionId: CollectionType,
    connection?: Connection
  ): Promise<ComprehensiveWhitelistResult> {
    const result: ComprehensiveWhitelistResult = {
      wallet: walletAddress,
      collectionId,
      currentPhase: 'not_started',
      phaseMintingActive: false,
      whitelistResults: {},
      bestEligibleTier: null,
      canMintInCurrentPhase: false,
      recommendations: [],
      errors: [],
      merkleValidation: {
        gtdValid: false,
        fcfsValid: false
      },
      guardStatus: {
        currentGroup: null,
        groupActive: false,
        guardValidationErrors: []
      }
    };

    try {
      // 1. Check current phase status
      // DEPLOYMENT FIX: Phase status checking moved to UnifiedPhaseService
      result.currentPhase = 'not_started';
      result.phaseMintingActive = false;

      // 2. Validate wallet address
      if (!this.isValidSolanaAddress(walletAddress)) {
        result.errors.push('Invalid Solana wallet address');
        return result;
      }

      // 3. Check whitelist status for each tier
      result.whitelistResults.gtd = await this.checkTierWhitelistStatus(walletAddress, 'gtd', collectionId);
      result.whitelistResults.fcfs = await this.checkTierWhitelistStatus(walletAddress, 'fcfs', collectionId);
      result.whitelistResults.public = this.checkPublicTierStatus(walletAddress, collectionId);

      // 4. Determine best eligible tier
      result.bestEligibleTier = this.determineBestEligibleTier(result.whitelistResults);

      // 5. Check if can mint in current phase
      const currentPhaseResult = result.whitelistResults[result.currentPhase as WhitelistTier];
      result.canMintInCurrentPhase = currentPhaseResult?.canMint || false;

      // 6. Get Merkle validation results
      result.merkleValidation = this.getMerkleValidationStatus(walletAddress);

      // 7. Check guard status
      result.guardStatus = this.getGuardStatus(collectionId);

      // 8. Find next available phase
      if (!result.canMintInCurrentPhase) {
        const nextPhase = this.findNextAvailablePhase(result.whitelistResults, null);
        result.nextAvailablePhase = nextPhase.tier;
        result.nextPhaseStartTime = nextPhase.startTime;
      }

      // 9. Generate recommendations
      result.recommendations = this.generateRecommendations(result);

    } catch (error: any) {
      result.errors.push(`Comprehensive check failed: ${error.message}`);
      console.error('Enhanced whitelist check error:', error);
    }

    return result;
  }

  /**
   * Check whitelist status for a specific tier
   */
  private static async checkTierWhitelistStatus(
    walletAddress: string,
    tier: 'gtd' | 'fcfs',
    collectionId: CollectionType
  ): Promise<WhitelistCheckResult> {
    // Check CSV whitelist
    const csvValidation = await CSVWhitelistManager.validateWhitelistEntry(walletAddress, tier);
    
    // Get current mints for this wallet
    const currentMints = this.getCurrentMints(walletAddress, collectionId);
    
    // Check phase timing
    // DEPLOYMENT FIX: Phase timing checks moved to UnifiedPhaseService
    const phaseActive = false;

    // Check guard group status
    const guardConfig = CandyMachineGuardManager.getGuardConfiguration(collectionId);
    const guardGroup = guardConfig?.groups.find(g => g.tier === tier);
    const guardGroupActive = guardGroup?.isActive || false;

    const maxMints = csvValidation.entry?.maxMints || 0;
    const remainingMints = Math.max(0, maxMints - currentMints);
    const canMint = csvValidation.canMint && 
                   remainingMints > 0 && 
                   phaseActive && 
                   guardGroupActive;

    let reason = '';
    if (!csvValidation.isWhitelisted) {
      reason = `Not whitelisted for ${tier.toUpperCase()} tier`;
    } else if (!csvValidation.merkleValidation.isValid) {
      reason = `Merkle proof validation failed: ${csvValidation.merkleValidation.errorMessage}`;
    } else if (remainingMints <= 0) {
      reason = `Maximum mints reached for ${tier.toUpperCase()} tier`;
    } else if (!phaseActive) {
      reason = `${tier.toUpperCase()} phase is not active`;
    } else if (!guardGroupActive) {
      reason = `${tier.toUpperCase()} guard group is not active`;
    } else {
      reason = `Eligible for ${tier.toUpperCase()} tier minting`;
    }

    return {
      isWhitelisted: csvValidation.isWhitelisted,
      tier,
      priority: this.TIER_PRIORITY[tier],
      maxMints,
      currentMints,
      canMint,
      reason,
      merkleProof: csvValidation.merkleValidation.proof,
      merkleIndex: csvValidation.merkleValidation.index,
      guardGroupActive,
      phaseActive,
      expires: undefined
    };
  }

  /**
   * Check public tier status (no whitelist required)
   */
  private static checkPublicTierStatus(
    walletAddress: string,
    collectionId: CollectionType
  ): WhitelistCheckResult {
    const currentMints = this.getCurrentMints(walletAddress, collectionId);
    const maxMints = 2; // Default public tier limit
    const remainingMints = Math.max(0, maxMints - currentMints);

    // Check phase timing
    // DEPLOYMENT FIX: Phase timing checks moved to UnifiedPhaseService
    const phaseActive = false;

    // Check guard group status
    const guardConfig = CandyMachineGuardManager.getGuardConfiguration(collectionId);
    const guardGroup = guardConfig?.groups.find(g => g.tier === 'public');
    const guardGroupActive = guardGroup?.isActive || false;

    const canMint = remainingMints > 0 && phaseActive && guardGroupActive;

    let reason = '';
    if (remainingMints <= 0) {
      reason = 'Maximum mints reached for public tier';
    } else if (!phaseActive) {
      reason = 'Public phase is not active';
    } else if (!guardGroupActive) {
      reason = 'Public guard group is not active';
    } else {
      reason = 'Eligible for public tier minting';
    }

    return {
      isWhitelisted: true, // Public tier doesn't require whitelist
      tier: 'public',
      priority: this.TIER_PRIORITY['public'],
      maxMints,
      currentMints,
      canMint,
      reason,
      guardGroupActive,
      phaseActive,
      expires: undefined
    };
  }

  /**
   * Determine the best eligible tier for a wallet
   */
  private static determineBestEligibleTier(
    whitelistResults: { [key in WhitelistTier]?: WhitelistCheckResult }
  ): WhitelistTier | null {
    const eligibleTiers = Object.values(whitelistResults)
      .filter(result => result?.canMint)
      .sort((a, b) => (b?.priority || 0) - (a?.priority || 0));

    return eligibleTiers[0]?.tier || null;
  }

  /**
   * Get Merkle tree validation status
   */
  private static getMerkleValidationStatus(walletAddress: string): {
    gtdValid: boolean;
    fcfsValid: boolean;
    gtdProof?: string[] | null;
    fcfsProof?: string[] | null;
  } {
    const gtdValidation = MerkleTreeManager.validateWalletWithProof(walletAddress, 'gtd');
    const fcfsValidation = MerkleTreeManager.validateWalletWithProof(walletAddress, 'fcfs');

    return {
      gtdValid: gtdValidation.isValid,
      fcfsValid: fcfsValidation.isValid,
      gtdProof: gtdValidation.proof,
      fcfsProof: fcfsValidation.proof
    };
  }

  /**
   * Get current guard status for collection
   */
  private static getGuardStatus(collectionId: CollectionType): {
    currentGroup: string | null;
    groupActive: boolean;
    guardValidationErrors: string[];
  } {
    const guardConfig = CandyMachineGuardManager.getGuardConfiguration(collectionId);
    const currentGroup = CandyMachineGuardManager.getCurrentActiveGuardGroup(collectionId);
    
    const errors: string[] = [];
    
    if (!guardConfig) {
      errors.push('No guard configuration found');
    } else {
      const validation = CandyMachineGuardManager.validateGuardConfiguration(guardConfig);
      errors.push(...validation.errors);
    }

    return {
      currentGroup: currentGroup?.label || null,
      groupActive: currentGroup?.isActive || false,
      guardValidationErrors: errors
    };
  }

  /**
   * Find next available phase for a wallet
   */
  private static findNextAvailablePhase(
    whitelistResults: { [key in WhitelistTier]?: WhitelistCheckResult },
    phaseStatus: any
  ): { tier: WhitelistTier | null; startTime: Date | null } {
    const now = new Date();
    
    // DEPLOYMENT FIX: Phase checking moved to UnifiedPhaseService
    // Check if wallet is eligible for any upcoming phases

    return { tier: null, startTime: null };
  }

  /**
   * Generate recommendations for the user
   */
  private static generateRecommendations(result: ComprehensiveWhitelistResult): string[] {
    const recommendations: string[] = [];

    if (result.canMintInCurrentPhase) {
      recommendations.push(`✅ You can mint in the current ${result.currentPhase.toUpperCase()} phase!`);
      return recommendations;
    }

    // Check if user is whitelisted but phase is not active
    if (result.bestEligibleTier && !result.canMintInCurrentPhase) {
      const tierResult = result.whitelistResults[result.bestEligibleTier];
      if (tierResult?.isWhitelisted && !tierResult.phaseActive) {
        recommendations.push(`⏰ You're whitelisted for ${result.bestEligibleTier.toUpperCase()} tier. Wait for phase to begin.`);
      }
    }

    // Check for next available phase
    if (result.nextAvailablePhase && result.nextPhaseStartTime) {
      const timeUntil = 'Calculating...';
      recommendations.push(`⏳ Next eligible phase: ${result.nextAvailablePhase.toUpperCase()} in ${timeUntil}`);
    }

    // Check Merkle validation issues
    if (!result.merkleValidation.gtdValid && result.whitelistResults.gtd?.isWhitelisted) {
      recommendations.push(`⚠️ GTD whitelist entry found but Merkle proof invalid. Contact support.`);
    }
    if (!result.merkleValidation.fcfsValid && result.whitelistResults.fcfs?.isWhitelisted) {
      recommendations.push(`⚠️ FCFS whitelist entry found but Merkle proof invalid. Contact support.`);
    }

    // General recommendations
    if (!result.bestEligibleTier) {
      recommendations.push(`ℹ️ You're not currently whitelisted. Public minting may be available later.`);
    }

    if (result.errors.length > 0) {
      recommendations.push(`🔧 Technical issues detected. Please refresh and try again.`);
    }

    return recommendations;
  }

  /**
   * Get current mint count for wallet and collection
   */
  private static getCurrentMints(walletAddress: string, collectionId: CollectionType): number {
    return parseInt(localStorage.getItem(`${walletAddress}_${collectionId}_minted`) || '0');
  }

  /**
   * Validate Solana wallet address
   */
  private static isValidSolanaAddress(address: string): boolean {
    try {
      new PublicKey(address);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Quick check if wallet can mint in current phase
   */
  static async canMintInCurrentPhase(
    walletAddress: string,
    collectionId: CollectionType
  ): Promise<{ canMint: boolean; reason: string; tier: WhitelistTier | null }> {
    const result = await this.performComprehensiveCheck(walletAddress, collectionId);
    
    return {
      canMint: result.canMintInCurrentPhase,
      reason: result.canMintInCurrentPhase 
        ? `Can mint in ${result.currentPhase.toUpperCase()} phase`
        : result.recommendations[0] || 'Cannot mint in current phase',
      tier: result.bestEligibleTier
    };
  }

  /**
   * Get whitelist proof for Candy Machine transaction
   */
  static getWhitelistProofForMinting(
    walletAddress: string,
    tier: 'gtd' | 'fcfs'
  ): { proof: string[] | null; index: number | null; root: string | null } {
    const validation = MerkleTreeManager.validateWalletWithProof(walletAddress, tier);
    
    return {
      proof: validation.proof,
      index: validation.index,
      root: MerkleTreeManager.getMerkleRoot(tier)
    };
  }

  /**
   * Record successful mint
   */
  static recordSuccessfulMint(
    walletAddress: string,
    collectionId: CollectionType,
    tier: WhitelistTier,
    txSignature: string,
    mintPrice: number
  ): void {
    try {
      // Update local mint count
      const currentMints = this.getCurrentMints(walletAddress, collectionId);
      localStorage.setItem(`${walletAddress}_${collectionId}_minted`, (currentMints + 1).toString());
      
      // Update last mint info
      localStorage.setItem(`${walletAddress}_${collectionId}_last_signature`, txSignature);
      localStorage.setItem(`${walletAddress}_${collectionId}_last_mint_time`, Date.now().toString());
      localStorage.setItem(`${walletAddress}_${collectionId}_last_tier`, tier);
      
      // Update guard group supply (get current max supply first)
      const guardConfig = CandyMachineGuardManager.getGuardConfiguration(collectionId);
      const guardGroup = guardConfig?.groups.find(g => g.tier === tier);
      if (guardGroup) {
        CandyMachineGuardManager.updateGuardGroupSupply(
          collectionId,
          tier,
          guardGroup.maxSupply, // Keep existing max supply
          undefined  // Current supply will be calculated separately
        );
      }
      
      console.log(`✅ Recorded mint: ${walletAddress} minted 1 ${collectionId} in ${tier.toUpperCase()} tier`);
      
      // Dispatch event for UI updates
      window.dispatchEvent(new CustomEvent('vntg-mint-recorded', {
        detail: { walletAddress, collectionId, tier, txSignature, mintPrice }
      }));
      
    } catch (error) {
      console.error('Error recording mint:', error);
    }
  }

  /**
   * Get comprehensive minting statistics for a wallet
   */
  static getMintingStatistics(walletAddress: string): {
    totalMinted: number;
    collectionsMinted: CollectionType[];
    tierBreakdown: { [key in WhitelistTier]: number };
    totalSpent: number;
    lastMintTime: number | null;
  } {
    const collections: CollectionType[] = ['common', 'rare', 'epic', 'legendary'];
    let totalMinted = 0;
    const collectionsMinted: CollectionType[] = [];
    const tierBreakdown: { [key in WhitelistTier]: number } = {
      gtd: 0,
      fcfs: 0,
      public: 0
    };
    let totalSpent = 0;
    let lastMintTime: number | null = null;

    collections.forEach(collectionId => {
      const minted = this.getCurrentMints(walletAddress, collectionId);
      if (minted > 0) {
        totalMinted += minted;
        collectionsMinted.push(collectionId);
        
        const lastTier = localStorage.getItem(`${walletAddress}_${collectionId}_last_tier`) as WhitelistTier;
        if (lastTier && tierBreakdown.hasOwnProperty(lastTier)) {
          tierBreakdown[lastTier] += minted;
        }
        
        const mintTime = localStorage.getItem(`${walletAddress}_${collectionId}_last_mint_time`);
        if (mintTime) {
          const time = parseInt(mintTime);
          if (!lastMintTime || time > lastMintTime) {
            lastMintTime = time;
          }
        }
      }
    });

    return {
      totalMinted,
      collectionsMinted,
      tierBreakdown,
      totalSpent, // TODO: Calculate from transaction history
      lastMintTime
    };
  }
}

export default EnhancedWhitelistChecker;