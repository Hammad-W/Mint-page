// Enhanced CSV Whitelist Manager for VNTG NFT Platform
// Handles GTD and FCFS whitelist CSV uploads with Merkle tree integration
// API-based version - no localStorage dependencies

import MerkleTreeManager, { WhitelistValidationResult } from './merkleTreeManager';
import WhitelistService from '../services/whitelistService';

export interface CSVWhitelistEntry {
  walletAddress: string;
  tier: 'gtd' | 'fcfs' | 'public';
  maxMints: number;
  label?: string | undefined;
  addedAt: number;
  merkleProof?: string[] | undefined;
  merkleIndex?: number | undefined;
}

export interface WhitelistStats {
  gtdCount: number;
  fcfsCount: number;
  publicCount: number;
  totalCount: number;
  lastUpdated: number;
  merkleTreesGenerated: boolean;
  gtdMerkleRoot?: string | undefined;
  fcfsMerkleRoot?: string | undefined;
  publicMerkleRoot?: string | undefined;
}

export interface CSVProcessingResult {
  success: boolean;
  entries: CSVWhitelistEntry[];
  errors: string[];
  stats: { 
    added: number; 
    updated: number; 
    invalid: number;
    duplicates: number;
  };
  merkleTreeGenerated: boolean;
  merkleRoot?: string | undefined;
}

export class CSVWhitelistManager {
  
  /**
   * Parse CSV content and validate wallet addresses
   */
  static parseCSV(csvContent: string, tier: 'gtd' | 'fcfs' | 'public'): CSVWhitelistEntry[] {
    const lines = csvContent.trim().split('\n');
    const entries: CSVWhitelistEntry[] = [];
    const errors: string[] = [];
    
    // Skip header row if it exists
    const startIndex = lines[0]?.toLowerCase().includes('wallet') ? 1 : 0;
    
    for (let i = startIndex; i < lines.length; i++) {
      const line = lines[i]?.trim();
      if (!line) continue;
      
      const columns = line.split(',').map(col => col.trim());
      const walletAddress = columns[0];
      const maxMints = parseInt(columns[1] || '') || this.getDefaultMaxMints(tier);
      const label = columns[2] || '';
      
      // Validate wallet address
      if (!walletAddress || !this.isValidSolanaAddress(walletAddress)) {
        errors.push(`Line ${i + 1}: Invalid wallet address "${walletAddress}"`);
        continue;
      }
      
      entries.push({
        walletAddress,
        tier,
        maxMints,
        label,
        addedAt: Date.now()
      });
    }
    
    if (errors.length > 0) {
      console.warn('CSV parsing errors:', errors);
    }
    
    return entries;
  }
  
  /**
   * Upload and process CSV file for tier with Merkle tree generation
   */
  static async uploadCSVFile(file: File, tier: 'gtd' | 'fcfs' | 'public', collection: string = 'common'): Promise<CSVProcessingResult> {
    try {
      const csvContent = await this.readFileContent(file);
      const entries = this.parseCSV(csvContent, tier);
      
      const stats = { added: 0, updated: 0, invalid: 0, duplicates: 0 };
      const errors: string[] = [];
      
      // Upload directly to API using WhitelistService
      if (entries.length === 0) {
        return {
          success: false,
          entries: [],
          errors: ['No valid entries found in CSV'],
          stats,
          merkleTreeGenerated: false
        };
      }

      // Upload to API using the correct CSV upload endpoint
      const response = await WhitelistService.uploadCSV(file, collection, tier, false);
      
      if (!response.success) {
        throw new Error(response.message || 'API upload failed');
      }

      // Generate Merkle tree for the tier
      let merkleTreeGenerated = false;
      let merkleRoot: string | undefined;
      
      try {
        const tierAddresses = entries.map(entry => entry.walletAddress);
          
        if (tierAddresses.length > 0) {
          const merkleData = MerkleTreeManager.generateMerkleTree(tierAddresses, tier);
          merkleTreeGenerated = true;
          merkleRoot = merkleData.merkleRoot;
          
          // Update entries with Merkle proofs
          entries.forEach(entry => {
            const proof = MerkleTreeManager.getProofForWallet(entry.walletAddress, tier);
            if (proof) {
              entry.merkleProof = proof.proof;
              entry.merkleIndex = proof.index;
            }
          });
          
          console.log(`✅ Generated Merkle tree for ${tier.toUpperCase()}: ${tierAddresses.length} addresses`);
        }
      } catch (merkleError: any) {
        errors.push(`Merkle tree generation failed: ${merkleError.message}`);
        console.error('Merkle tree generation error:', merkleError);
      }
      
      // Log upload (API-based logging)
      await this.logWhitelistUpdate(tier, file.name, { 
        added: response.data?.results?.added || 0, 
        updated: response.data?.results?.updated || 0, 
        invalid: response.data?.processing_summary?.invalid_entries || 0, 
        duplicates: response.data?.processing_summary?.duplicate_entries || 0, 
        merkleTreeGenerated 
      });
      
      return {
        success: true,
        entries,
        errors,
        stats: { 
          added: response.data?.results?.added || 0, 
          updated: response.data?.results?.updated || 0, 
          invalid: response.data?.processing_summary?.invalid_entries || 0, 
          duplicates: response.data?.processing_summary?.duplicate_entries || 0 
        },
        merkleTreeGenerated,
        merkleRoot
      };
      
    } catch (error: any) {
      console.error('CSV upload error:', error);
      return {
        success: false,
        entries: [],
        errors: [error.message],
        stats: { added: 0, updated: 0, invalid: 0, duplicates: 0 },
        merkleTreeGenerated: false
      };
    }
  }
  
  /**
   * Check if wallet is whitelisted for tier with Merkle verification (API-based)
   */
  static async isWhitelisted(walletAddress: string, tier: 'gtd' | 'fcfs' | 'public', collection: string = 'common'): Promise<boolean> {
    try {
      // Check via API
      const response = await WhitelistService.checkWalletStatus(walletAddress, collection);
      
      if (!response.success || !response.data.whitelist_entry) {
        return false;
      }

      // Verify the tier matches and is active
      const entry = response.data.whitelist_entry;
      const isCorrectTier = entry.phase_type === tier;
      const isActive = entry.is_active;

      if (isCorrectTier && isActive) {
        // Also verify with Merkle tree if available
        const merkleValidation = MerkleTreeManager.validateWalletWithProof(walletAddress, tier);
        return merkleValidation.isValid;
      }

      return false;
    } catch (error) {
      console.error('Error checking whitelist status:', error);
      return false;
    }
  }

  /**
   * Enhanced whitelist check with detailed validation (API-based)
   */
  static async validateWhitelistEntry(walletAddress: string, tier: 'gtd' | 'fcfs' | 'public', collection: string = 'common'): Promise<{
    isWhitelisted: boolean;
    entry: CSVWhitelistEntry | null;
    merkleValidation: WhitelistValidationResult;
    canMint: boolean;
    errorMessage?: string;
  }> {
    try {
      // Check via API
      const response = await WhitelistService.checkWalletStatus(walletAddress, collection);
      
      let apiEntry: CSVWhitelistEntry | null = null;
      let isWhitelisted = false;

      if (response.success && response.data.whitelist_entry) {
        const entry = response.data.whitelist_entry;
        if (entry.phase_type === tier && entry.is_active) {
          apiEntry = {
            walletAddress: entry.wallet_address,
            tier: entry.phase_type as 'gtd' | 'fcfs' | 'public',
            maxMints: entry.max_mints,
            label: entry.metadata?.label || '',
            addedAt: new Date(entry.added_at).getTime()
          };
          isWhitelisted = true;
        }
      }

      const merkleValidation = MerkleTreeManager.validateWalletWithProof(walletAddress, tier);
      const finalWhitelisted = isWhitelisted && merkleValidation.isValid;
      const canMint = finalWhitelisted && (apiEntry?.maxMints || 0) > 0;

      let errorMessage: string | undefined;
      if (!apiEntry) {
        errorMessage = `Wallet not found in ${tier.toUpperCase()} whitelist`;
      } else if (!merkleValidation.isValid) {
        errorMessage = `Merkle proof validation failed: ${merkleValidation.errorMessage || 'Unknown validation error'}`;
      } else if (!canMint) {
        errorMessage = 'Maximum mints reached for this wallet';
      }

      const result = {
        isWhitelisted: finalWhitelisted,
        entry: apiEntry,
        merkleValidation,
        canMint
      };

      if (errorMessage) {
        return { ...result, errorMessage };
      }

      return result;
    } catch (error: any) {
      console.error('Error validating whitelist entry:', error);
      return {
        isWhitelisted: false,
        entry: null,
        merkleValidation: { isValid: false, tier: null, errorMessage: error.message, proof: null, index: null },
        canMint: false,
        errorMessage: `Validation error: ${error.message}`
      };
    }
  }
  
  /**
   * Get whitelist entry for wallet and tier (API-based)
   */
  static async getWhitelistEntry(walletAddress: string, tier: 'gtd' | 'fcfs' | 'public', collection: string = 'common'): Promise<CSVWhitelistEntry | null> {
    try {
      const response = await WhitelistService.checkWalletStatus(walletAddress, collection);
      
      if (response.success && response.data.whitelist_entry) {
        const entry = response.data.whitelist_entry;
        if (entry.phase_type === tier && entry.is_active) {
          return {
            walletAddress: entry.wallet_address,
            tier: entry.phase_type as 'gtd' | 'fcfs' | 'public',
            maxMints: entry.max_mints,
            label: entry.metadata?.label || '',
            addedAt: new Date(entry.added_at).getTime()
          };
        }
      }

      return null;
    } catch (error) {
      console.error('Error getting whitelist entry:', error);
      return null;
    }
  }
  
  /**
   * Get all whitelist entries from API
   */
  static async getWhitelist(): Promise<CSVWhitelistEntry[]> {
    try {
      // Since we can't get all entries at once from the current API,
      // we'll return an empty array and rely on individual checks
      // This is a limitation of the current API design
      console.warn('getWhitelist() - API does not support bulk retrieval. Use individual wallet checks instead.');
      return [];
    } catch (error) {
      console.error('Error loading whitelist from API:', error);
      return [];
    }
  }
  
  /**
   * Save whitelist entries using API (use addWallets for batch operations)
   */
  static async saveWhitelist(whitelist: CSVWhitelistEntry[]): Promise<boolean> {
    try {
      if (whitelist.length === 0) {
        return true;
      }

      // Group by tier and collection for batch operations
      const groupedEntries = whitelist.reduce((acc, entry) => {
        const key = `${entry.tier}`;
        if (!acc[key]) acc[key] = [];
        acc[key]!.push(entry.walletAddress);
        return acc;
      }, {} as Record<string, string[]>);

      // Process each tier separately  
      for (const [tier, wallets] of Object.entries(groupedEntries)) {
        if (wallets.length > 0) {
          const response = await WhitelistService.addWallets(
            wallets, 
            'common', // Default collection - would need to be parameterized
            tier as 'gtd' | 'fcfs' | 'public'
          );
          
          if (!response.success) {
            console.error(`Failed to save ${tier} whitelist to API:`, response.error);
            return false;
          }
        }
      }
      
      // Dispatch event for UI updates
      window.dispatchEvent(new CustomEvent('vntg-whitelist-updated', {
        detail: { whitelist }
      }));
      return true;
    } catch (error: any) {
      console.error('Error saving whitelist to API:', error);
      return false;
    }
  }
  
  /**
   * Get whitelist statistics with Merkle tree information (API-based)
   */
  static async getWhitelistStats(): Promise<WhitelistStats> {
    try {
      const response = await WhitelistService.getWhitelistStats();
      
      if (response.success && response.data) {
        const apiStats = response.data;
        
        // Get Merkle tree stats
        const merkleStats = MerkleTreeManager.getMerkleTreeStats();
        
        return {
          gtdCount: apiStats.by_phase?.gtd || 0,
          fcfsCount: apiStats.by_phase?.fcfs || 0,
          publicCount: apiStats.by_phase?.public || 0,
          totalCount: apiStats.total_entries || 0,
          lastUpdated: Date.now(), // API doesn't provide last updated time
          merkleTreesGenerated: !!(merkleStats.gtdRoot || merkleStats.fcfsRoot),
          gtdMerkleRoot: merkleStats.gtdRoot || undefined,
          fcfsMerkleRoot: merkleStats.fcfsRoot || undefined,
          publicMerkleRoot: merkleStats.publicRoot || undefined
        };
      } else {
        // Fallback to default values
        const merkleStats = MerkleTreeManager.getMerkleTreeStats();
        
        return {
          gtdCount: 0,
          fcfsCount: 0,
          publicCount: 0,
          totalCount: 0,
          lastUpdated: 0,
          merkleTreesGenerated: !!(merkleStats.gtdRoot || merkleStats.fcfsRoot),
          gtdMerkleRoot: merkleStats.gtdRoot || undefined,
          fcfsMerkleRoot: merkleStats.fcfsRoot || undefined,
          publicMerkleRoot: merkleStats.publicRoot || undefined
        };
      }
    } catch (error) {
      console.error('Error fetching whitelist stats from API:', error);
      
      // Fallback to Merkle tree stats only
      const merkleStats = MerkleTreeManager.getMerkleTreeStats();
      
      return {
        gtdCount: 0,
        fcfsCount: 0,
        publicCount: 0,
        totalCount: 0,
        lastUpdated: 0,
        merkleTreesGenerated: !!(merkleStats.gtdRoot || merkleStats.fcfsRoot),
        gtdMerkleRoot: merkleStats.gtdRoot || undefined,
        fcfsMerkleRoot: merkleStats.fcfsRoot || undefined,
        publicMerkleRoot: merkleStats.publicRoot || undefined
      };
    }
  }

  /**
   * Generate Merkle trees for existing whitelists (API-based)
   * Note: This method now only generates client-side Merkle trees since we can't retrieve all addresses from API
   */
  static async generateMerkleTreesForExistingData(): Promise<{
    gtdGenerated: boolean;
    fcfsGenerated: boolean;
    gtdRoot?: string;
    fcfsRoot?: string;
    errors: string[];
  }> {
    const errors: string[] = ['API limitation: Cannot retrieve all addresses for Merkle tree generation'];
    
    console.warn('generateMerkleTreesForExistingData() - API does not support bulk address retrieval. Merkle trees must be generated during CSV upload.');

    return {
      gtdGenerated: false,
      fcfsGenerated: false,
      errors
    };
  }
  
  /**
   * Clear whitelist for specific tier and its Merkle tree (API-based)
   */
  static async clearTierWhitelist(tier: 'gtd' | 'fcfs' | 'public', collection: string = 'common'): Promise<boolean> {
    console.warn(`clearTierWhitelist() - API does not support bulk deletion by tier. Individual wallet removal required.`);
    
    // Clear associated Merkle tree
    MerkleTreeManager.clearMerkleTree(tier);
    
    console.log(`🗑️ Cleared ${tier.toUpperCase()} Merkle tree (API bulk deletion not supported)`);
    return false;
  }

  /**
   * Batch validate multiple wallets for a tier (API-based)
   */
  static async batchValidateWallets(walletAddresses: string[], tier: 'gtd' | 'fcfs' | 'public', collection: string = 'common'): Promise<Map<string, {
    isWhitelisted: boolean;
    entry: CSVWhitelistEntry | null;
    merkleValidation: WhitelistValidationResult;
    canMint: boolean;
    errorMessage?: string;
  }>> {
    const results = new Map();
    
    // Process all addresses concurrently
    const validationPromises = walletAddresses.map(async address => {
      const validation = await this.validateWhitelistEntry(address, tier, collection);
      return { address, validation };
    });

    const validationResults = await Promise.all(validationPromises);
    
    validationResults.forEach(({ address, validation }) => {
      results.set(address, validation);
    });

    return results;
  }

  /**
   * Get Merkle proof for wallet (for frontend consumption)
   */
  static async getMerkleProofForWallet(walletAddress: string, tier: 'gtd' | 'fcfs' | 'public', collection: string = 'common'): Promise<{
    proof: string[] | null;
    index: number | null;
    root: string | null;
    isValid: boolean;
  }> {
    const validation = await this.validateWhitelistEntry(walletAddress, tier, collection);
    
    return {
      proof: validation.merkleValidation.proof,
      index: validation.merkleValidation.index,
      root: MerkleTreeManager.getMerkleRoot(tier),
      isValid: validation.merkleValidation.isValid
    };
  }

  /**
   * Export complete whitelist with Merkle data (API-based)
   */
  static async exportCompleteWhitelistData(tier?: 'gtd' | 'fcfs' | 'public', collection: string = 'common'): Promise<{
    whitelist: CSVWhitelistEntry[];
    merkleData: any;
    stats: WhitelistStats;
    exportedAt: number;
  }> {
    // Use API to export whitelist
    try {
      const response = await WhitelistService.exportWhitelist(collection, tier || 'gtd');
      
      let merkleData: any = {};
      
      if (tier) {
        merkleData[tier] = MerkleTreeManager.exportMerkleTreeData(tier);
      } else {
        merkleData.gtd = MerkleTreeManager.exportMerkleTreeData('gtd');
        merkleData.fcfs = MerkleTreeManager.exportMerkleTreeData('fcfs');
        merkleData.public = MerkleTreeManager.exportMerkleTreeData('public');
      }

      return {
        whitelist: [], // API returns CSV content, not parsed entries
        merkleData,
        stats: await this.getWhitelistStats(),
        exportedAt: Date.now()
      };
    } catch (error) {
      console.error('Error exporting whitelist data:', error);
      return {
        whitelist: [],
        merkleData: {},
        stats: await this.getWhitelistStats(),
        exportedAt: Date.now()
      };
    }
  }
  
  /**
   * Export whitelist as CSV (API-based)
   */
  static async exportWhitelistCSV(tier?: 'gtd' | 'fcfs' | 'public', collection: string = 'common'): Promise<string> {
    try {
      if (!tier) {
        tier = 'gtd';
      }
      
      const response = await WhitelistService.exportWhitelist(collection, tier);
      
      if (response.success && response.csvContent) {
        return response.csvContent;
      } else {
        throw new Error(response.error || 'Failed to export CSV');
      }
    } catch (error: any) {
      console.error('Error exporting CSV:', error);
      return `Error,${error.message}\n`;
    }
  }
  
  /**
   * Download whitelist as CSV file (API-based)
   */
  static async downloadWhitelistCSV(tier?: 'gtd' | 'fcfs' | 'public', collection: string = 'common'): Promise<void> {
    try {
      if (!tier) {
        console.warn('downloadWhitelistCSV: No tier specified, defaulting to gtd');
        tier = 'gtd';
      }
      
      const response = await WhitelistService.exportWhitelist(collection, tier);
      
      if (response.success && response.csvContent && response.filename) {
        WhitelistService.downloadCSVFile(response.csvContent, response.filename);
      } else {
        throw new Error(response.error || 'Failed to download CSV');
      }
    } catch (error: any) {
      console.error('Error downloading CSV:', error);
    }
  }
  
  /**
   * Validate Solana wallet address
   */
  private static isValidSolanaAddress(address: string): boolean {
    // Basic Solana address validation
    if (!address || typeof address !== 'string') return false;
    if (address.length < 32 || address.length > 44) return false;
    
    // Check if it's base58 encoded
    const base58Regex = /^[1-9A-HJ-NP-Za-km-z]+$/;
    return base58Regex.test(address);
  }
  
  /**
   * Get default max mints for tier
   */
  private static getDefaultMaxMints(tier: 'gtd' | 'fcfs' | 'public'): number {
    return 3; // All tiers have max 3 mints per user per collection
  }
  
  /**
   * Read file content as text
   */
  private static readFileContent(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onload = (event) => {
        const content = event.target?.result as string;
        resolve(content);
      };
      
      reader.onerror = () => {
        reject(new Error('Failed to read file'));
      };
      
      reader.readAsText(file);
    });
  }
  
  /**
   * Log whitelist update for audit (API-based, console only)
   */
  private static async logWhitelistUpdate(tier: 'gtd' | 'fcfs' | 'public', filename: string, stats: any): Promise<void> {
    const logEntry = {
      action: 'whitelist_upload',
      tier,
      filename,
      stats,
      timestamp: Date.now()
    };
    
    // Log to console for now - could be extended to send to API logging endpoint
    console.log('📝 Whitelist Upload Log:', logEntry);
    
    // Could implement API-based logging here if needed:
    // await WhitelistService.logActivity(logEntry);
  }
  
  /**
   * Create sample CSV content for download
   */
  static getSampleCSV(tier: 'gtd' | 'fcfs' | 'public'): string {
    const header = 'Wallet Address,Max Mints,Label\n';
    const samples = [
      `7xKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsU,${this.getDefaultMaxMints(tier)},Sample Wallet 1`,
      `8rKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsV,${this.getDefaultMaxMints(tier)},Sample Wallet 2`,
      `9sKXtg2CW87d97TXJSDpbD5jBkheTqA83TZRuJosgAsW,${this.getDefaultMaxMints(tier)},Sample Wallet 3`
    ].join('\n');
    
    return header + samples;
  }
  
  /**
   * Download sample CSV template
   */
  static downloadSampleCSV(tier: 'gtd' | 'fcfs' | 'public'): void {
    const csv = this.getSampleCSV(tier);
    const filename = `${tier}_whitelist_template.csv`;
    
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    
    window.URL.revokeObjectURL(url);
  }
}

export default CSVWhitelistManager;
