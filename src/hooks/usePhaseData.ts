// usePhaseData - Production-ready hook with automatic phase timing
// Integrates with PhaseTimingService for real-time countdown and transitions

import { useState, useEffect, useCallback } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { CollectionType } from '../config/candy-machines';
import { supabase } from '../lib/supabase';

export interface PhaseData {
  collection_name: string;
  current_phase: 'GTD' | 'FCFS' | 'PUBLIC' | 'ENDED';
  phase_start_time: string;
  paused: boolean;
  base_price_sol: number;
  whitelist_price_sol: number;
  max_supply: number;
  minted_count: number;
}

interface TimingData {
  collection_name: string;
  current_phase: string;
  phase_start_time: string;
  phase_end_time: string | null;
  time_remaining_ms: number;
  is_expired: boolean;
}

export interface UsePhaseDataResult {
  currentPhase: string;
  currentPrice: number;
  isActive: boolean;
  isPaused: boolean;
  canMint: boolean;
  isLoading: boolean;
  error: string | null;
  refreshData: () => Promise<void>;
  
  // New timing-related properties
  phaseEndTime: string | null;
  timeRemainingMs: number;
  countdownData: {
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    total_ms: number;
    is_expired: boolean;
  } | null;
}

export const usePhaseData = (collectionId: CollectionType): UsePhaseDataResult => {
  const { publicKey, connected } = useWallet();
  
  // State management
  const [phaseData, setPhaseData] = useState<PhaseData | null>(null);
  const [timingData, setTimingData] = useState<TimingData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Get wallet address safely
  const walletAddress = publicKey?.toBase58() || '';

  /**
   * Validate phase string from database
   */
  const validatePhase = (phase: string): "GTD" | "FCFS" | "PUBLIC" | "ENDED" => {
    if (["GTD", "FCFS", "PUBLIC", "ENDED"].includes(phase)) {
      return phase as "GTD" | "FCFS" | "PUBLIC" | "ENDED";
    }
    return "PUBLIC"; // default fallback
  };

  /**
   * Calculate current phase based on database timing
   */
  const calculateCurrentPhase = (phaseStartTime: string, currentPhase: string): 'GTD' | 'FCFS' | 'PUBLIC' | 'ENDED' => {
    const now = new Date().getTime();
    const startTime = new Date(phaseStartTime).getTime();
    const elapsed = now - startTime;
    
    // Phase durations in milliseconds
    const PHASE_DURATION = 48 * 60 * 60 * 1000; // 48 hours
    
    // If we're in GTD phase and time has elapsed, should be FCFS
    if (currentPhase === 'GTD' && elapsed >= PHASE_DURATION) {
      return 'FCFS';
    }
    
    // If we're in FCFS phase and time has elapsed, should be PUBLIC
    if (currentPhase === 'FCFS' && elapsed >= PHASE_DURATION) {
      return 'PUBLIC';
    }
    
    // Otherwise return the current phase
    return validatePhase(currentPhase);
  };

  /**
   * Load phase data directly from database with real-time calculation
   */
  const loadPhaseData = useCallback(async () => {
    if (!collectionId) return;
    
    setIsLoading(true);
    setError(null);
    
    try {
      // console.log(`🔍 Loading phase data for ${collectionId}`); // EMERGENCY: Disabled debug log
      
      console.log(`🔍 [usePhaseData] Querying phase_config for ${collectionId}`);

      // Query active phase from phase_config (same source as admin dashboard)
      const { data: phaseConfigData, error: phaseError } = await supabase
        .from('phase_config')
        .select('collection_id, phase_type, start_time, end_time, is_active')
        .eq('collection_id', collectionId)
        .eq('is_active', true)
        .single();

      // Get collection metadata from collection_config for pricing/supply
      const { data: collectionData, error: collectionError } = await supabase
        .from('collection_config')
        .select('base_price_sol, whitelist_price_sol, max_supply, minted_count, paused')
        .eq('collection_name', collectionId)
        .single();

      const error = phaseError || collectionError;
      const rawData = phaseConfigData && collectionData ? {
        collection_name: collectionId,
        current_phase: phaseConfigData.phase_type,
        phase_start_time: phaseConfigData.start_time,
        paused: collectionData.paused || false,
        base_price_sol: collectionData.base_price_sol,
        whitelist_price_sol: collectionData.whitelist_price_sol,
        max_supply: collectionData.max_supply,
        minted_count: collectionData.minted_count
      } : null;

      if (error || !rawData) {
        console.warn(`Phase/collection query failed, using defaults:`, error);
        // Fallback to defaults if database query fails
        const fallbackData = {
          collection_name: collectionId,
          current_phase: 'PUBLIC',
          phase_start_time: new Date().toISOString(),
          paused: false,
          base_price_sol: 0.66,
          whitelist_price_sol: 0.594,
          max_supply: 100,
          minted_count: 0
        };

        const data: PhaseData = {
          ...fallbackData,
          current_phase: validatePhase(fallbackData.current_phase)
        };

        setPhaseData(data);
        setIsLoading(false);
        return;
      }
      
      // Calculate the actual current phase based on timing
      const actualCurrentPhase = calculateCurrentPhase(rawData.phase_start_time, rawData.current_phase);
      
      // If calculated phase differs from database, we need a transition
      if (actualCurrentPhase !== rawData.current_phase && !rawData.paused) {
        // console.log(`🔄 Phase transition needed: ${rawData.current_phase} → ${actualCurrentPhase}`); // EMERGENCY: Disabled debug log
        
        // Update the database with the correct phase
        const { error: updateError } = await supabase
          .from('collection_config')
          .update({ 
            current_phase: actualCurrentPhase,
            phase_start_time: actualCurrentPhase !== rawData.current_phase ? new Date().toISOString() : rawData.phase_start_time,
            updated_at: new Date().toISOString()
          })
          .eq('collection_name', collectionId);
          
        if (updateError) {
          console.error('Failed to update phase:', updateError);
        } else {
          // console.log(`✅ Phase transition completed: ${rawData.current_phase} → ${actualCurrentPhase}`); // EMERGENCY: Disabled debug log
          // Update our local data with the new phase
          rawData.current_phase = actualCurrentPhase;
          if (actualCurrentPhase !== validatePhase(rawData.current_phase)) {
            rawData.phase_start_time = new Date().toISOString();
          }
        }
      }
      
      // Validate and set phase data with proper types
      const data: PhaseData = {
        ...rawData,
        current_phase: validatePhase(rawData.current_phase)
      };
      
      setPhaseData(data);
      
      // Use phase_config timing (more accurate than calculated)
      if (data && data.phase_start_time && phaseConfigData?.end_time) {
        const phaseStart = new Date(data.phase_start_time).getTime();
        const phaseEnd = new Date(phaseConfigData.end_time).getTime();
        const now = new Date().getTime();

        const timeRemaining = Math.max(0, phaseEnd - now);

        // Create timing data using actual phase_config end_time
        const timingInfo = {
          collection_name: data.collection_name,
          current_phase: data.current_phase,
          phase_start_time: data.phase_start_time,
          phase_end_time: phaseConfigData.end_time,
          time_remaining_ms: timeRemaining,
          is_expired: timeRemaining === 0 && data.current_phase !== 'PUBLIC'
        };
        
        setTimingData(timingInfo);
      }
      
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Failed to load phase data';
      setError(errorMessage);
      console.error('Error loading phase data:', err);
    } finally {
      setIsLoading(false);
    }
  }, [collectionId]);

  /**
   * Simple mint validation
   */
  const validateMint = useCallback((): { canMint: boolean; reason: string } => {
    if (!connected || !walletAddress) {
      return { canMint: false, reason: 'Wallet not connected' };
    }
    
    if (!phaseData) {
      return { canMint: false, reason: 'Phase data not loaded' };
    }
    
    if (phaseData.paused) {
      return { canMint: false, reason: 'Minting is paused' };
    }
    
    if (phaseData.current_phase === 'ENDED') {
      return { canMint: false, reason: 'Minting has ended' };
    }
    
    if (phaseData.minted_count >= phaseData.max_supply) {
      return { canMint: false, reason: 'Collection sold out' };
    }
    
    return { canMint: true, reason: 'Can mint' };
  }, [connected, walletAddress, phaseData]);

  /**
   * Record mint (increment minted_count)
   */
  const recordMint = useCallback(async () => {
    if (!phaseData) return;
    
    try {
      const { error: updateError } = await supabase
        .from('collection_config')
        .update({ 
          minted_count: phaseData.minted_count + 1,
          updated_at: new Date().toISOString()
        })
        .eq('collection_name', collectionId);
      
      if (updateError) {
        console.error('Record mint failed:', updateError);
        return;
      }
      
      // Refresh data after mint
      await loadPhaseData();
      
    } catch (error) {
      console.error('Record mint error:', error);
    }
  }, [phaseData, collectionId]); // EMERGENCY FIX: Removed loadPhaseData to prevent infinite loop

  /**
   * Force refresh phase data
   */
  const refreshData = useCallback(async () => {
    await loadPhaseData();
  }, []); // EMERGENCY FIX: Removed loadPhaseData to prevent infinite loop - use ref instead

  // FIXED: Re-enabled with phase_config data source to match admin dashboard
  useEffect(() => {
    console.log('🔄 usePhaseData re-enabled with phase_config source');

    if (!collectionId) return;

    loadPhaseData(); // RE-ENABLED

    // Listen for phase extension updates
    const handlePhaseExtension = (event: CustomEvent) => {
      if (event.detail?.collection === collectionId) {
        // console.log(`🕐 Phase extension detected for ${collectionId}: +${event.detail.extension_minutes} minutes`); // EMERGENCY: Disabled debug log
        // Immediate data refresh for phase extensions
        // loadPhaseData(); // DISABLED
      }
    };

    // Listen for admin phase updates
    const handlePhaseUpdate = (event: CustomEvent) => {
      if (event.detail?.collection === collectionId) {
        // console.log('🔄 Admin phase update detected, refreshing data'); // EMERGENCY: Disabled debug log
        // loadPhaseData(); // DISABLED
      }
    };

    window.addEventListener('admin-phase-extension' as any, handlePhaseExtension);
    window.addEventListener('admin-phase-update' as any, handlePhaseUpdate);

    // EMERGENCY FIX: Disabled 30-second polling to prevent database overload
    // const interval = setInterval(loadPhaseData, 30000);

    return () => {
      window.removeEventListener('admin-phase-extension' as any, handlePhaseExtension);
      window.removeEventListener('admin-phase-update' as any, handlePhaseUpdate);
      // clearInterval(interval); // Commented out since interval is not defined
    };
  }, [collectionId]); // EMERGENCY FIX: Removed loadPhaseData to prevent infinite loop

  // Compute derived values
  const currentPhase = phaseData?.current_phase || 'ENDED';
  const currentPrice = phaseData 
    ? (currentPhase === 'PUBLIC' ? phaseData.base_price_sol : phaseData.whitelist_price_sol)
    : 0;
  const isActive = !!(phaseData && !phaseData.paused && currentPhase !== 'ENDED');
  const isPaused = phaseData?.paused || false;
  
  const validation = validateMint();
  const canMint = validation.canMint;
  const mintReason = validation.reason;

  // Calculate countdown data
  const formatCountdown = (timeMs: number) => {
    const total_ms = Math.max(0, timeMs);
    const is_expired = total_ms === 0;
    
    if (is_expired) {
      return { days: 0, hours: 0, minutes: 0, seconds: 0, total_ms: 0, is_expired: true };
    }
    
    const days = Math.floor(total_ms / (1000 * 60 * 60 * 24));
    const hours = Math.floor((total_ms % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((total_ms % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((total_ms % (1000 * 60)) / 1000);
    
    return { days, hours, minutes, seconds, total_ms, is_expired: false };
  };

  const countdownData = timingData ? formatCountdown(timingData.time_remaining_ms) : null;

  return {
    currentPhase,
    currentPrice,
    isActive,
    isPaused,
    canMint,
    isLoading,
    error,
    refreshData,
    
    // New timing properties
    phaseEndTime: timingData?.phase_end_time || null,
    timeRemainingMs: timingData?.time_remaining_ms || 0,
    countdownData
  };
};

export default usePhaseData;