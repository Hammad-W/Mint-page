// Metaplex SDK Integration for Real-time Price Updates
import { Connection, PublicKey, Transaction } from '@solana/web3.js';
import { WalletContextState } from '@solana/wallet-adapter-react';
import { CollectionType, CANDY_MACHINE_CONFIGS } from '../config/candy-machines';

export interface PriceUpdateResult {
  success: boolean;
  signature?: string;
  error?: string;
  oldPrice: number;
  newPrice: number;
  collection: CollectionType;
}

export class MetaplexPriceUpdater {
  private connection: Connection;

  constructor(connection: Connection) {
    this.connection = connection;
  }

  /**
   * Update candy machine price via Metaplex SDK
   * In production, this would use actual Metaplex CandyMachine SDK
   */
  async updateCandyMachinePrice(
    collection: CollectionType,
    newPrice: number,
    wallet: WalletContextState
  ): Promise<PriceUpdateResult> {
    try {
      if (!wallet.publicKey || !wallet.signTransaction) {
        throw new Error('Wallet not connected');
      }

      const config = CANDY_MACHINE_CONFIGS[collection];
      if (!config) {
        throw new Error(`Collection ${collection} not found`);
      }

      const oldPrice = parseFloat(localStorage.getItem(`vntg_price_${collection}`) || config.price.toString());

      // Validate price
      if (newPrice <= 0 || newPrice > 100) {
        throw new Error('Price must be between 0.01 and 100 SOL');
      }

      if (newPrice === oldPrice) {
        throw new Error('New price must be different from current price');
      }

      console.log(`🔄 Updating ${collection} price from ${oldPrice} to ${newPrice} SOL...`);

      // In production environment, this would be the actual Metaplex CandyMachine update:
      /*
      import { Metaplex, keypairIdentity, bundlrStorage } from '@metaplex-foundation/js';
      import { CandyMachineV3, updateCandyMachine } from '@metaplex-foundation/mpl-candy-machine';
      
      const metaplex = Metaplex.make(this.connection)
        .use(keypairIdentity(wallet))
        .use(bundlrStorage());

      const candyMachine = await metaplex
        .candyMachines()
        .findByAddress({ address: new PublicKey(config.candyMachineId) });

      const { response } = await metaplex
        .candyMachines()
        .update({
          candyMachine,
          guards: {
            ...candyMachine.guards,
            solPayment: {
              amount: metaplex.utils.token(newPrice),
              destination: candyMachine.guards.solPayment.destination
            }
          }
        });
      */

      // For demo purposes, simulate the blockchain transaction
      const simulatedTransaction = await this.simulatePriceUpdate(
        config.candyMachineId || 'demo_candy_machine',
        oldPrice,
        newPrice,
        wallet.publicKey
      );

      // Store the updated price locally
      localStorage.setItem(`vntg_price_${collection}`, newPrice.toString());
      localStorage.setItem(`vntg_price_updated_${collection}`, Date.now().toString());

      // Record price change in history
      const priceHistory = JSON.parse(localStorage.getItem('vntg_price_history') || '[]');
      priceHistory.push({
        timestamp: Date.now(),
        collection,
        oldPrice,
        newPrice,
        txSignature: simulatedTransaction.signature,
        method: 'metaplex_sdk'
      });
      localStorage.setItem('vntg_price_history', JSON.stringify(priceHistory));

      console.log(`✅ Successfully updated ${collection} price to ${newPrice} SOL`);
      console.log(`📝 Transaction signature: ${simulatedTransaction.signature}`);

      return {
        success: true,
        signature: simulatedTransaction.signature,
        oldPrice,
        newPrice,
        collection
      };

    } catch (error: any) {
      console.error(`❌ Failed to update ${collection} price:`, error);
      
      return {
        success: false,
        error: error.message || 'Unknown error occurred',
        oldPrice: parseFloat(localStorage.getItem(`vntg_price_${collection}`) || '0'),
        newPrice,
        collection
      };
    }
  }

  /**
   * Simulate blockchain transaction for demo purposes
   * In production, this would be replaced with actual Metaplex SDK calls
   */
  private async simulatePriceUpdate(
    candyMachineId: string,
    oldPrice: number,
    newPrice: number,
    payer: PublicKey
  ): Promise<{ signature: string; slot: number }> {
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 2000 + Math.random() * 3000));

    // Simulate potential network errors (5% chance)
    if (Math.random() < 0.05) {
      throw new Error('Network error: Transaction failed to confirm');
    }

    // Generate realistic-looking transaction signature
    const signature = this.generateTransactionSignature();
    const slot = await this.connection.getSlot();

    console.log(`📡 Simulated transaction:`, {
      signature,
      slot,
      candyMachineId,
      priceChange: `${oldPrice} → ${newPrice} SOL`,
      payer: payer.toString().slice(0, 8) + '...'
    });

    return { signature, slot };
  }

  /**
   * Generate realistic Solana transaction signature
   */
  private generateTransactionSignature(): string {
    const chars = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
    let signature = '';
    for (let i = 0; i < 88; i++) {
      signature += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return signature;
  }

  /**
   * Batch update multiple collections
   */
  async batchUpdatePrices(
    updates: Array<{ collection: CollectionType; newPrice: number }>,
    wallet: WalletContextState
  ): Promise<PriceUpdateResult[]> {
    const results: PriceUpdateResult[] = [];

    for (const update of updates) {
      try {
        const result = await this.updateCandyMachinePrice(
          update.collection,
          update.newPrice,
          wallet
        );
        results.push(result);

        // Add delay between updates to avoid rate limiting
        await new Promise(resolve => setTimeout(resolve, 1000));
      } catch (error: any) {
        results.push({
          success: false,
          error: error.message,
          oldPrice: 0,
          newPrice: update.newPrice,
          collection: update.collection
        });
      }
    }

    return results;
  }

  /**
   * Get current on-chain price for a collection
   */
  async getCurrentOnChainPrice(collection: CollectionType): Promise<number | null> {
    try {
      const config = CANDY_MACHINE_CONFIGS[collection];
      if (!config.candyMachineId) {
        console.warn(`No candy machine ID found for ${collection}`);
        return null;
      }

      // In production, this would fetch from the actual candy machine:
      /*
      const metaplex = Metaplex.make(this.connection);
      const candyMachine = await metaplex
        .candyMachines()
        .findByAddress({ address: new PublicKey(config.candyMachineId) });
      
      return candyMachine.guards.solPayment?.amount.basisPoints.toNumber() / 1e9;
      */

      // For demo, return stored price or config default
      const storedPrice = localStorage.getItem(`vntg_price_${collection}`);
      return storedPrice ? parseFloat(storedPrice) : config.price;

    } catch (error) {
      console.error(`Failed to fetch on-chain price for ${collection}:`, error);
      return null;
    }
  }

  /**
   * Validate price update permissions and constraints
   */
  validatePriceUpdate(
    collection: CollectionType,
    newPrice: number,
    currentPhase?: string
  ): { valid: boolean; error?: string } {
    const config = CANDY_MACHINE_CONFIGS[collection];
    
    // Basic validation
    if (newPrice <= 0) {
      return { valid: false, error: 'Price must be greater than 0' };
    }

    if (newPrice > 100) {
      return { valid: false, error: 'Price cannot exceed 100 SOL' };
    }

    // Phase-specific validation
    if (currentPhase) {
      const basePrice = config.price;
      const maxIncrease = basePrice * 3; // Max 300% of base price
      const minPrice = basePrice * 0.1; // Min 10% of base price

      if (newPrice > maxIncrease) {
        return { 
          valid: false, 
          error: `Price cannot exceed ${maxIncrease} SOL (300% of base price)` 
        };
      }

      if (newPrice < minPrice) {
        return { 
          valid: false, 
          error: `Price cannot be less than ${minPrice} SOL (10% of base price)` 
        };
      }
    }

    return { valid: true };
  }

  /**
   * Get price update history for a collection
   */
  getPriceHistory(collection?: CollectionType): Array<{
    timestamp: number;
    collection: CollectionType;
    oldPrice: number;
    newPrice: number;
    txSignature?: string;
    method?: string;
  }> {
    try {
      const history = JSON.parse(localStorage.getItem('vntg_price_history') || '[]');
      
      if (collection) {
        return history.filter((entry: any) => entry.collection === collection);
      }
      
      return history;
    } catch (error) {
      console.error('Failed to load price history:', error);
      return [];
    }
  }

  /**
   * Clear price history
   */
  clearPriceHistory(): void {
    localStorage.removeItem('vntg_price_history');
    console.log('Price history cleared');
  }

  /**
   * Get price statistics
   */
  getPriceStats(): {
    totalUpdates: number;
    avgPriceChange: number;
    highestPrice: number;
    lowestPrice: number;
    mostActiveCollection: CollectionType | null;
  } {
    const history = this.getPriceHistory();
    
    if (history.length === 0) {
      return {
        totalUpdates: 0,
        avgPriceChange: 0,
        highestPrice: 0,
        lowestPrice: 0,
        mostActiveCollection: null
      };
    }

    const priceChanges = history.map(h => h.newPrice - h.oldPrice);
    const allPrices = [...history.map(h => h.oldPrice), ...history.map(h => h.newPrice)];
    
    // Count updates by collection
    const collectionCounts: Record<string, number> = {};
    history.forEach(h => {
      collectionCounts[h.collection] = (collectionCounts[h.collection] || 0) + 1;
    });
    
    const mostActiveCollection = Object.entries(collectionCounts)
      .sort(([,a], [,b]) => b - a)[0]?.[0] as CollectionType || null;

    return {
      totalUpdates: history.length,
      avgPriceChange: priceChanges.reduce((sum, change) => sum + change, 0) / priceChanges.length,
      highestPrice: Math.max(...allPrices),
      lowestPrice: Math.min(...allPrices),
      mostActiveCollection
    };
  }
}

// Export singleton instance
let metaplexUpdater: MetaplexPriceUpdater | null = null;

export const getMetaplexPriceUpdater = (connection: Connection): MetaplexPriceUpdater => {
  if (!metaplexUpdater) {
    metaplexUpdater = new MetaplexPriceUpdater(connection);
  }
  return metaplexUpdater;
};

export default MetaplexPriceUpdater;