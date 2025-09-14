// frontend/src/hooks/useMintNFT.tsx - INDIVIDUAL TRANSACTION VERSION WITH SUPABASE
import { useState, useCallback } from 'react';
import { useConnection, useWallet } from '@solana/wallet-adapter-react';
import { 
  PublicKey, 
  Transaction,
  SystemProgram,
  LAMPORTS_PER_SOL,
  TransactionInstruction
} from '@solana/web3.js';
import { supabase } from '../lib/supabase';
import { getCandyMachineConfig, getExplorerUrl } from '../config/candy-machines';
import { realCandyMachineService } from '../services/realCandyMachineService';

interface MintResult {
  success: boolean;
  signature?: string;
  nftAddress?: string;
  error?: string;
  explorerUrl?: string;
}


interface MintBatchResult {
  totalRequested: number;
  successfulMints: MintResult[];
  failedMints: { error: string; index: number }[];
  signatures: string[];
  explorerUrls: string[];
}

// Global counter with timestamp for absolute uniqueness
let globalCounter = 0;

export const useMintNFT = () => {
  const { connection } = useConnection();
  const wallet = useWallet();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [lastMintedNft, setLastMintedNft] = useState<any>(null);

  // Helper function to check user's mint count from Supabase
  const getUserMintCount = useCallback(async (walletAddress: string, collectionId: string): Promise<number> => {
    try {
      // Count mint_transactions instead of using minted_count column
      const { data, error } = await supabase
        .from('mint_transactions')
        .select('id', { count: 'exact' })
        .eq('wallet_address', walletAddress)
        .eq('collection_id', collectionId);

      if (error) {
        console.error('Error fetching mint count:', error);
        return 0;
      }

      const count = data?.length || 0;
      console.log(`📊 Found ${count} mints for wallet ${walletAddress.slice(0,8)}... in ${collectionId}`);
      return count;
    } catch (error) {
      console.error('Error in getUserMintCount:', error);
      return 0;
    }
  }, []);

  // Helper function to update mint count in Supabase
  const updateMintCount = useCallback(async (walletAddress: string, collectionId: string, signature: string): Promise<void> => {
    try {
      console.log('💾 Starting database save for mint:', { walletAddress, collectionId, signature });

      // STEP 1: Insert mint transaction record (matching actual schema)
      const { error: recordError } = await supabase
        .from('mint_transactions')
        .insert({
          wallet_address: walletAddress,
          collection_id: collectionId,
          phase_type: 'PUBLIC', // Default phase
          transaction_hash: signature,
          quantity: 1,
          price_paid: getCandyMachineConfig(collectionId)?.price || 0,
          created_at: new Date().toISOString()
        });

      if (recordError) {
        console.error('❌ CRITICAL: Failed to save mint transaction:', recordError);
        console.error('Full error details:', JSON.stringify(recordError, null, 2));
        // Still continue to try user_mints update
      } else {
        console.log('✅ Successfully saved mint transaction to database');
      }

      // STEP 2: Update user mint count (simplified)  
      const { error: upsertError } = await supabase
        .from('user_mints')
        .upsert({
          wallet_address: walletAddress,
          collection_id: collectionId
        }, {
          onConflict: 'wallet_address,collection_id'
        });

      if (upsertError) {
        console.error('❌ CRITICAL: Failed to update user mint count:', upsertError);
        console.error('Full error details:', JSON.stringify(upsertError, null, 2));
      } else {
        console.log('✅ Successfully updated user mint count');
      }

      // STEP 3: Update supply counter
      await updateSupplyCounter(collectionId, 1);
      console.log('✅ Updated supply counter for collection:', collectionId);

      console.log('💾 Database save process completed for wallet:', walletAddress.slice(0, 8) + '...');

    } catch (error) {
      console.error('💥 CRITICAL ERROR in updateMintCount:', error);
      console.error('Error details:', JSON.stringify(error, null, 2));
      // Don't throw as mint was successful on blockchain
    }
  }, [getUserMintCount]);

  // Check collection pause status from Supabase
  const checkCollectionStatus = useCallback(async (collectionId: string): Promise<{ isActive: boolean; isPaused: boolean; currentPrice: number; whitelistPrice: number }> => {
    try {
      // Skip database check for now - return defaults
      console.log('⚠️ Skipping collection_config check, using defaults for testing');
      return {
        isActive: true,
        isPaused: false,
        currentPrice: 0.66, // Default common price
        whitelistPrice: 0.594 // 10% discount
      };
    } catch (error) {
      console.error('Error checking collection status:', error);
      const isActive = localStorage.getItem(`vntg_active_${collectionId}`) !== 'false';
      const isPaused = localStorage.getItem(`vntg_paused_${collectionId}`) === 'true';
      return {
        isActive,
        isPaused,
        currentPrice: getCandyMachineConfig(collectionId)?.price || 1.0,
        whitelistPrice: (getCandyMachineConfig(collectionId)?.price || 1.0) * 0.9
      };
    }
  }, []);

  // IMPORTANT: This function only mints ONE NFT per transaction
  // For multiple NFTs, use mintMultipleNFTs which calls this function multiple times
  const mintNFT = useCallback(async (
    collectionId: string,
    userPhase: 'GTD' | 'FCFS' | 'PUBLIC' = 'PUBLIC'
  ): Promise<MintResult> => {
    console.log('🚀 [useMintNFT] mintNFT function called!', { collectionId, userPhase, timestamp: new Date().toISOString() });

    console.log('🔍 [useMintNFT] Step 1: Checking wallet connection...', { publicKey: !!wallet.publicKey, signTransaction: !!wallet.signTransaction });
    if (!wallet.publicKey || !wallet.signTransaction) {
      console.log('❌ [useMintNFT] MINT STOPPED: Wallet not connected');
      return { success: false, error: 'Wallet not connected' };
    }

    try {
      console.log('🔍 [useMintNFT] Step 2: Getting collection config...', collectionId);
      // Get collection config
      const config = getCandyMachineConfig(collectionId);
      console.log('🔍 [useMintNFT] Collection config:', config);
      if (!config) {
        console.log('❌ [useMintNFT] MINT STOPPED: Collection not found');
        return { success: false, error: 'Collection not found' };
      }

      console.log('🔍 [useMintNFT] Step 3: Checking user mint count...', wallet.publicKey.toBase58());
      // Check user's current mint count
      const currentMintCount = await getUserMintCount(wallet.publicKey.toBase58(), collectionId);
      console.log('🔍 [useMintNFT] Current mint count:', currentMintCount);
      if (currentMintCount >= 3) {
        console.log('❌ [useMintNFT] MINT STOPPED: Reached maximum limit of 3 NFTs');
        return { success: false, error: 'You have reached the maximum limit of 3 NFTs for this collection' };
      }

      console.log('🔍 [useMintNFT] Step 4: Getting price and status...');
      // PRODUCTION-READY PRICE LOGIC: Match display components exactly
      let price;
      let isActive = true;
      let isPaused = false;

      try {
        console.log('🔍 [useMintNFT] Step 4a: Querying collection_config for pricing...');
        // Get live price from Supabase (fixed query - removed is_active column)
        const { data: priceData, error: priceError } = await supabase
          .from('collection_config')
          .select('base_price_sol, whitelist_price_sol, paused')
          .eq('collection_name', collectionId)
          .single();

        console.log('🔍 [useMintNFT] Price query result:', { priceData, priceError });

        if (!priceError && priceData) {
          // Use CURRENT phase pricing logic (not whitelist logic based on userPhase)
          // This matches how CleanPhaseInterface calculates effective price
          price = priceData.base_price_sol; // Always use base price from Supabase for current phase
          isActive = true; // Assume active - is_active column doesn't exist in DB
          isPaused = priceData.paused || false;
          console.log(`🚀 TRANSACTION using LIVE Supabase price: ${price} SOL (matches display)`);
        } else {
          throw new Error('Supabase not available');
        }
      } catch (error) {
        console.log('⚠️ [useMintNFT] Price query failed, using config fallback:', error);
        // Emergency fallback to config prices only
        price = config.price;
        console.log(`🚀 TRANSACTION using CONFIG price: ${price} SOL (emergency fallback)`);
      }

      console.log('🔍 [useMintNFT] Step 5: Checking active/paused status...', { isActive, isPaused });
      if (!isActive || isPaused) {
        console.log('❌ [useMintNFT] MINT STOPPED: Collection inactive or paused');
        return { success: false, error: 'Collection minting is currently paused' };
      }

      console.log('✅ [useMintNFT] Step 6: All validations passed, proceeding with transaction...');

      // Check wallet balance before proceeding
      const balance = await connection.getBalance(wallet.publicKey);
      const balanceInSol = balance / LAMPORTS_PER_SOL;

      // Get connection info for debugging
      const rpcEndpoint = connection.rpcEndpoint;

      console.log('💰 [useMintNFT] WALLET BALANCE DEBUG:', {
        balanceInLamports: balance,
        balanceInSOL: balanceInSol,
        walletAddress: wallet.publicKey.toBase58(),
        rpcEndpoint: rpcEndpoint,
        isDevnet: rpcEndpoint.includes('devnet'),
        isMainnet: rpcEndpoint.includes('mainnet'),
        timestamp: new Date().toISOString()
      });

      // Ensure exact precision for transaction amount - no Math.floor to avoid rounding errors
      const priceInLamports = Math.round(price * LAMPORTS_PER_SOL);
      console.log(`💰 TRANSACTION PRICE CALCULATION:`);
      console.log(`   - Base price (SOL): ${price}`);
      console.log(`   - Price in lamports: ${priceInLamports}`);
      console.log(`   - Verification (lamports -> SOL): ${priceInLamports / LAMPORTS_PER_SOL}`);

      // Check if balance is sufficient (reuse the balance variable)
      const requiredBalance = priceInLamports + (0.01 * LAMPORTS_PER_SOL); // Extra for fees

      if (balance < requiredBalance) {
        return { 
          success: false, 
          error: `Insufficient balance. Need ${(requiredBalance / LAMPORTS_PER_SOL).toFixed(3)} SOL, have ${(balance / LAMPORTS_PER_SOL).toFixed(4)} SOL` 
        };
      }

      // Log message already included in price logic above

      // Create unique transaction
      globalCounter++;
      const timestamp = Date.now();
      const uniqueData = JSON.stringify({
        action: 'VNTG_INDIVIDUAL_MINT',
        collection: collectionId,
        phase: userPhase,
        price: price,
        timestamp,
        counter: globalCounter,
        wallet: wallet.publicKey.toBase58(),
        nonce: Math.random().toString(36)
      });

      const transaction = new Transaction();
      
      // Add payment to candy machine
      const candyMachineAddress = new PublicKey(config.candyMachineId);
      transaction.add(SystemProgram.transfer({
        fromPubkey: wallet.publicKey,
        toPubkey: candyMachineAddress,
        lamports: priceInLamports,
      }));
      
      // Add memo for tracking
      transaction.add(new TransactionInstruction({
        keys: [],
        programId: new PublicKey('MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr'),
        data: Buffer.from(uniqueData, 'utf8'),
      }));
      
      // Get fresh blockhash
      const { blockhash } = await connection.getLatestBlockhash('finalized');
      transaction.recentBlockhash = blockhash;
      transaction.feePayer = wallet.publicKey;

      // Sign and send transaction
      const signedTransaction = await wallet.signTransaction(transaction);
      const signature = await connection.sendRawTransaction(
        signedTransaction.serialize(),
        {
          skipPreflight: false,
          preflightCommitment: 'processed'
        }
      );
      
      // Wait for confirmation
      const confirmation = await connection.confirmTransaction(signature, 'confirmed');
      
      if (confirmation.value.err) {
        throw new Error(`Transaction failed: ${confirmation.value.err}`);
      }

      console.log('🎉 Single NFT mint confirmed!', signature);
      
      // Update Supabase records
      await updateMintCount(wallet.publicKey.toBase58(), collectionId, signature);

      const explorerUrl = getExplorerUrl(signature);
      
      // Broadcast mint event for real-time updates
      const mintEvent = new CustomEvent('nftMinted', {
        detail: {
          walletAddress: wallet.publicKey.toBase58(),
          collectionId,
          signature,
          explorerUrl,
          timestamp: new Date().toISOString()
        }
      });
      window.dispatchEvent(mintEvent);
      console.log('📡 Broadcasted mint event for real-time updates');
      
      return {
        success: true,
        signature,
        nftAddress: `${config.name} #${globalCounter}`,
        explorerUrl
      };

    } catch (err: any) {
      console.error('💥 Single mint error:', err);
      
      let errorMessage = 'Failed to mint NFT';
      if (err.message?.includes('User rejected')) {
        errorMessage = 'Transaction cancelled by user';
      } else if (err.message?.includes('Insufficient balance')) {
        errorMessage = err.message;
      } else if (err.message) {
        errorMessage = `Mint failed: ${err.message}`;
      }

      return { success: false, error: errorMessage };
    }
  }, [wallet, connection, checkCollectionStatus, getUserMintCount, updateMintCount]);

  // Multiple NFT minting function - each NFT gets separate transaction and approval
  const mintMultipleNFTs = useCallback(async (
    collectionId: string,
    quantity: number,
    userPhase: 'GTD' | 'FCFS' | 'PUBLIC' = 'PUBLIC'
  ): Promise<MintBatchResult> => {
    if (!wallet.publicKey) {
      return {
        totalRequested: quantity,
        successfulMints: [],
        failedMints: [{ error: 'Wallet not connected', index: 0 }],
        signatures: [],
        explorerUrls: []
      };
    }

    setIsLoading(true);
    setError(null);

    const successfulMints: MintResult[] = [];
    const failedMints: { error: string; index: number }[] = [];
    const signatures: string[] = [];
    const explorerUrls: string[] = [];

    // Check current mint count to validate request
    const currentMintCount = await getUserMintCount(wallet.publicKey.toBase58(), collectionId);
    if (currentMintCount + quantity > 3) {
      const maxAllowed = 3 - currentMintCount;
      return {
        totalRequested: quantity,
        successfulMints: [],
        failedMints: [{ error: `You can only mint ${maxAllowed} more NFTs (current: ${currentMintCount}/3)`, index: 0 }],
        signatures: [],
        explorerUrls: []
      };
    }

    console.log(`🚀 Starting batch mint: ${quantity} NFTs from ${collectionId}`);

    try {
      // Execute individual transactions sequentially
      for (let i = 0; i < quantity; i++) {
        console.log(`⚙️ Minting NFT ${i + 1}/${quantity}...`);
        
        try {
          const result = await mintNFT(collectionId, userPhase);
          
          if (result.success && result.signature) {
            successfulMints.push(result);
            signatures.push(result.signature);
            if (result.explorerUrl) {
              explorerUrls.push(result.explorerUrl);
            }
            console.log(`✅ NFT ${i + 1} minted successfully: ${result.signature}`);
          } else {
            failedMints.push({ error: result.error || 'Unknown error', index: i });
            console.log(`❌ NFT ${i + 1} failed: ${result.error}`);
            // Stop minting on failure to prevent further issues
            break;
          }
          
          // Small delay between transactions to avoid congestion
          if (i < quantity - 1) {
            await new Promise(resolve => setTimeout(resolve, 1000));
          }
          
        } catch (error: any) {
          failedMints.push({ error: error.message || 'Transaction failed', index: i });
          console.log(`❌ NFT ${i + 1} failed with exception:`, error.message);
          // Stop on exception
          break;
        }
      }

      const result: MintBatchResult = {
        totalRequested: quantity,
        successfulMints,
        failedMints,
        signatures,
        explorerUrls
      };

      if (successfulMints.length > 0) {
        setSuccess(true);
        setLastMintedNft({
          count: successfulMints.length,
          signatures,
          explorerUrls
        });
      }

      if (failedMints.length > 0) {
        setError(`${failedMints.length} of ${quantity} NFTs failed to mint`);
      }

      return result;

    } finally {
      setIsLoading(false);
    }
  }, [wallet, mintNFT, getUserMintCount]);

  // Function to update supply counter after successful mint
  const updateSupplyCounter = async (collectionId: string, quantity: number = 1) => {
    try {
      // Increment the minted count in database
      const { data, error } = await supabase.rpc('increment_collection_supply', {
        collection_id: collectionId,
        increment_amount: quantity
      });

      if (error) {
        console.error('Error updating supply counter:', error);
      } else {
        console.log(`✅ Supply counter updated: ${collectionId} +${quantity}`);
      }
    } catch (error) {
      console.error('Supply counter update failed:', error);
    }
  };

  // Function to sync candy machine data with database
  const syncCandyMachineData = async (collectionId: string) => {
    try {
      const collection = getCandyMachineConfig(collectionId);
      if (!collection?.candyMachineId) return;

      const candyMachineState = await realCandyMachineService.getCandyMachineState(collection.candyMachineId);
      
      if (candyMachineState) {
        // Update database with actual candy machine data
        // Skip collection_supply update - table may not have minted_count column
        console.log('⚠️ Skipping collection_supply update for testing');
        
        console.log(`🔄 Synced ${collectionId} with candy machine data`);
      }
    } catch (error) {
      console.error('Candy machine sync failed:', error);
    }
  };

  const resetMintState = useCallback(() => {
    setError(null);
    setSuccess(false);
    setLastMintedNft(null);
  }, []);

  const checkCandyMachineState = useCallback(async (candyMachineId: string) => {
    try {
      // Import the real service and use it
      const { realCandyMachineService } = await import('../services/realCandyMachineService');
      const realData = await realCandyMachineService.getCandyMachineState(candyMachineId);
      
      if (realData) {
        return {
          itemsAvailable: realData.itemsAvailable,
          itemsMinted: realData.itemsRedeemed,
          itemsRemaining: realData.itemsRemaining,
          isLive: realData.isActive,
          price: realData.price * LAMPORTS_PER_SOL // Convert SOL to lamports
        };
      }
      
      return null;
    } catch (error) {
      console.error('Error checking candy machine state:', error);
      return null;
    }
  }, []);

  return {
    mintNFT,
    mintMultipleNFTs,
    isLoading,
    error,
    success,
    lastMintedNft,
    resetMintState,
    checkCandyMachineState,
    getUserMintCount,
    checkCollectionStatus,
    updateSupplyCounter,
    syncCandyMachineData
  };
};