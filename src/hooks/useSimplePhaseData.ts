import { useState, useEffect, useCallback } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { CollectionType } from '../config/candy-machines';
import { supabase } from '../lib/supabase';

export interface SimplePhaseData {
  collection_name: string;
  current_phase: 'GTD' | 'FCFS' | 'PUBLIC' | 'ENDED';
  phase_start_time: string;
  phase_end_time: string | null;
  paused: boolean;
  base_price_sol: number;
  whitelist_price_sol: number;
  max_supply: number;
  minted_count: number;
}

export interface UseSimplePhaseDataResult {
  currentPhase: string;
  currentPrice: number;
  isActive: boolean;
  isPaused: boolean;
  canMint: boolean;
  isLoading: boolean;
  error: string | null;
  refreshData: () => Promise<void>;
  timeRemainingMs: number;
  phaseEndTime: string | null;
}

export const useSimplePhaseData = (collectionId: CollectionType): UseSimplePhaseDataResult => {
  const { publicKey, connected } = useWallet();
  
  const [phaseData, setPhaseData] = useState<SimplePhaseData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [timeRemainingMs, setTimeRemainingMs] = useState(0);

  const walletAddress = publicKey?.toBase58() || '';

  const loadPhaseData = useCallback(async () => {
    if (!collectionId) return;
    
    setIsLoading(true);
    setError(null);
    
    try {
      const { data, error: dbError } = await supabase
        .from('collection_config')
        .select('*')
        .eq('collection_name', collectionId)
        .single();
      
      if (dbError) {
        throw dbError;
      }
      
      setPhaseData(data);
      
      // Calculate time remaining
      if (data.phase_end_time) {
        const endTime = new Date(data.phase_end_time).getTime();
        const now = new Date().getTime();
        const remaining = Math.max(0, endTime - now);
        setTimeRemainingMs(remaining);
      } else {
        setTimeRemainingMs(0);
      }
      
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load phase data';
      setError(errorMessage);
      console.error('Error loading phase data:', err);
    } finally {
      setIsLoading(false);
    }
  }, [collectionId]);

  // Update timer every second
  useEffect(() => {
    const interval = setInterval(() => {
      if (phaseData?.phase_end_time) {
        const endTime = new Date(phaseData.phase_end_time).getTime();
        const now = new Date().getTime();
        const remaining = Math.max(0, endTime - now);
        setTimeRemainingMs(remaining);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [phaseData?.phase_end_time]);

  // Load initial data
  useEffect(() => {
    loadPhaseData();
  }, []); // EMERGENCY FIX: Removed loadPhaseData to prevent infinite loop

  // EMERGENCY FIX: Disabled 30-second polling to prevent database overload
  // useEffect(() => {
  //   const interval = setInterval(loadPhaseData, 30000);
  //   return () => clearInterval(interval);
  // }, [loadPhaseData]);

  const validateMint = useCallback((): boolean => {
    if (!connected || !walletAddress) {
      return false;
    }
    
    if (!phaseData) {
      return false;
    }
    
    if (phaseData.paused) {
      return false;
    }
    
    if (phaseData.current_phase === 'ENDED') {
      return false;
    }
    
    if (phaseData.minted_count >= phaseData.max_supply) {
      return false;
    }
    
    return true;
  }, [connected, walletAddress, phaseData]);

  const refreshData = useCallback(async () => {
    await loadPhaseData();
  }, []); // EMERGENCY FIX: Removed loadPhaseData to prevent infinite loop

  // Compute derived values
  const currentPhase = phaseData?.current_phase || 'ENDED';
  const currentPrice = phaseData 
    ? (currentPhase === 'PUBLIC' ? phaseData.base_price_sol : phaseData.whitelist_price_sol)
    : 0;
  const isActive = !!(phaseData && !phaseData.paused && currentPhase !== 'ENDED');
  const isPaused = phaseData?.paused || false;
  const canMint = validateMint();

  return {
    currentPhase,
    currentPrice,
    isActive,
    isPaused,
    canMint,
    isLoading,
    error,
    refreshData,
    timeRemainingMs,
    phaseEndTime: phaseData?.phase_end_time || null
  };
};

export default useSimplePhaseData;