// Optimized Phase Data Hook - FIXED: Direct Supabase phase_config table reads
import { useState, useEffect, useCallback, useRef } from 'react';
import { useWallet } from '@solana/wallet-adapter-react';
import { supabase } from '../lib/supabase';

interface PhaseData {
  id: string;
  name: 'GTD' | 'FCFS' | 'PUBLIC';
  displayName: string;
  price: number;
  status: 'ended' | 'active' | 'upcoming';
  startTime: Date;
  endTime: Date;
  maxPerWallet: number;
  icon: string;
  phase_type: string;
  collection_id: string;
  is_active: boolean;
}

interface CollectionData {
  id: string;
  is_paused: boolean;
  phases: PhaseData[];
  userMintedCount: number;
  lastUpdated: number;
}

// Global cache to share data across component instances
const phaseCache = new Map<string, CollectionData>();
const CACHE_DURATION = 30000; // 30 seconds
const activeRequests = new Map<string, Promise<any>>();

export const useOptimizedPhaseData = (collectionId: string) => {
  const { connected, publicKey } = useWallet();
  const [data, setData] = useState<CollectionData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const mountedRef = useRef(true);

  const getCacheKey = useCallback(() => {
    const walletKey = publicKey?.toBase58() || 'anonymous';
    return `${collectionId}-${walletKey}`;
  }, [collectionId, publicKey]);

  // Check if cache is valid
  const isCacheValid = useCallback((cacheKey: string): boolean => {
    const cached = phaseCache.get(cacheKey);
    if (!cached) return false;
    return Date.now() - cached.lastUpdated < CACHE_DURATION;
  }, []);

  // FIXED: Direct Supabase phase_config table fetch - same table admin updates
  const fetchOptimizedData = useCallback(async (): Promise<CollectionData> => {
    const cacheKey = getCacheKey();
    
    // Return cached data if valid
    if (isCacheValid(cacheKey)) {
      console.log(`🚀 Using cached data for ${collectionId}`);
      return phaseCache.get(cacheKey)!;
    }

    // Prevent duplicate requests
    if (activeRequests.has(cacheKey)) {
      console.log(`⏳ Waiting for existing request for ${collectionId}`);
      return activeRequests.get(cacheKey)!;
    }

    const requestPromise = (async () => {
      console.log(`🔄 User: Loading phase data for ${collectionId} from collection_config table`);
      
      try {
        // Read directly from collection_config table - same as admin updates
        const { data: collectionData, error: collectionError } = await supabase
          .from('collection_config')
          .select('current_phase, paused, base_price_sol, whitelist_price_sol, phase_start_time, auto_advance')
          .eq('collection_name', collectionId)
          .single();
        
        if (collectionError) {
          throw collectionError;
        }
        
        console.log(`✅ User: Loaded collection data from collection_config:`, collectionData);
        
        const currentPhase = collectionData?.current_phase || 'ENDED';
        const isPaused = collectionData?.paused || false;
        
        // Check for auto-advancement first
        const shouldAdvanceResult = await checkAndAdvancePhase(collectionData, collectionId);
        const finalPhase = shouldAdvanceResult.newPhase || currentPhase;
        const finalIsPaused = shouldAdvanceResult.isPaused !== undefined ? shouldAdvanceResult.isPaused : isPaused;
        
        // Transform the data - create phase structure from current_phase
        const result: CollectionData = {
          id: collectionId,
          is_paused: finalIsPaused,
          phases: createPhasesFromCurrentPhase(finalPhase, finalIsPaused, collectionData?.base_price_sol, collectionData?.phase_start_time, collectionData?.whitelist_price_sol),
          userMintedCount: 0, // TODO: Add user mint tracking if needed
          lastUpdated: Date.now()
        };

        phaseCache.set(cacheKey, result);
        return result;

      } catch (error) {
        console.error(`❌ User: Error fetching phase data for ${collectionId}:`, error);
        throw error;
      } finally {
        activeRequests.delete(cacheKey);
      }
    })();

    activeRequests.set(cacheKey, requestPromise);
    return requestPromise;
  }, [collectionId, publicKey, connected, getCacheKey, isCacheValid]);

  // Phase durations in seconds
  const PHASE_DURATIONS = {
    GTD: 24 * 60 * 60,    // 1 day
    FCFS: 24 * 60 * 60,   // 1 day  
    PUBLIC: null          // Until sold out
  };

  // Auto-advance phase check
  const checkAndAdvancePhase = async (collectionData: any, collectionId: string) => {
    if (!collectionData?.phase_start_time || !collectionData?.auto_advance) {
      return { newPhase: null, isPaused: undefined };
    }
    
    const phaseStartTime = new Date(collectionData.phase_start_time);
    const now = new Date();
    const elapsedSeconds = (now.getTime() - phaseStartTime.getTime()) / 1000;
    
    let newPhase = '';
    let shouldAdvance = false;
    
    if (collectionData.current_phase === 'GTD' && elapsedSeconds >= PHASE_DURATIONS.GTD) {
      shouldAdvance = true;
      newPhase = 'FCFS';
    } else if (collectionData.current_phase === 'FCFS' && elapsedSeconds >= PHASE_DURATIONS.FCFS) {
      shouldAdvance = true;
      newPhase = 'PUBLIC';
    }
    
    if (shouldAdvance) {
      try {
        console.log(`🔄 Auto-advancing ${collectionId} from ${collectionData.current_phase} to ${newPhase}`);
        
        const { error } = await supabase
          .from('collection_config')
          .update({
            current_phase: newPhase,
            phase_start_time: now.toISOString(),
            updated_at: now.toISOString()
          })
          .eq('collection_name', collectionId);
          
        if (error) throw error;
        
        console.log(`✅ Auto-advanced to ${newPhase} phase`);
        return { newPhase, isPaused: false };
        
      } catch (error) {
        console.error('❌ Auto-advancement failed:', error);
        return { newPhase: null, isPaused: undefined };
      }
    }
    
    return { newPhase: null, isPaused: undefined };
  };

  // Create phases from current_phase field in collection_config with countdown
  const createPhasesFromCurrentPhase = (currentPhase: string, isPaused: boolean, basePrice?: number, phaseStartTime?: string, whitelistPrice?: number): PhaseData[] => {
    console.log(`🔄 User: Creating phases from current_phase: ${currentPhase}, paused: ${isPaused}, startTime: ${phaseStartTime}`);
    console.log(`🔄 User: Prices - base: ${basePrice}, whitelist: ${whitelistPrice}`);
    
    // Get base price for calculations (use database values first)
    const basePrices = {
      'common': 0.66,
      'rare': 1.0,
      'epic': 1.79,
      'legendary': 3.0
    };
    const defaultBasePrice = basePrices[collectionId as keyof typeof basePrices] || 1.0;
    const effectiveBasePrice = basePrice || defaultBasePrice;
    const effectiveWhitelistPrice = whitelistPrice || (effectiveBasePrice * 0.9);

    const phaseMap = {
      'GTD': { displayName: 'GTD (Guaranteed)', icon: '🔘' },
      'FCFS': { displayName: 'FCFS (First Come First Serve)', icon: '🟢' },
      'PUBLIC': { displayName: 'PUBLIC', icon: '⚪' }
    };
    
    // FIXED: Calculate SEQUENTIAL timing for all phases based on 24-hour progression
    const now = new Date();
    const cycleStartTime = phaseStartTime ? new Date(phaseStartTime) : now;
    
    // Sequential phase timing calculation
    const gtdStartTime = cycleStartTime;
    const gtdEndTime = new Date(gtdStartTime.getTime() + PHASE_DURATIONS.GTD * 1000);
    const fcfsStartTime = gtdEndTime; // FCFS starts when GTD ends
    const fcfsEndTime = new Date(fcfsStartTime.getTime() + PHASE_DURATIONS.FCFS * 1000);
    const publicStartTime = fcfsEndTime; // PUBLIC starts when FCFS ends
    const publicEndTime = new Date(publicStartTime.getTime() + 365 * 24 * 60 * 60 * 1000); // 1 year (until sold out)
    
    console.log(`📅 User: Sequential phase timing for ${collectionId}:`);
    console.log(`📅 GTD: ${gtdStartTime.toLocaleString()} → ${gtdEndTime.toLocaleString()}`);
    console.log(`📅 FCFS: ${fcfsStartTime.toLocaleString()} → ${fcfsEndTime.toLocaleString()}`);
    console.log(`📅 PUBLIC: ${publicStartTime.toLocaleString()} → ongoing`);
    
    // Create all three phases with correct sequential timing
    const allPhases: PhaseData[] = ['GTD', 'FCFS', 'PUBLIC'].map((phaseName) => {
      const phaseInfo = phaseMap[phaseName as keyof typeof phaseMap];
      
      let status: 'ended' | 'active' | 'upcoming' = 'ended';
      let startTime: Date;
      let endTime: Date;
      
      // Set specific start/end times for each phase
      switch (phaseName) {
        case 'GTD':
          startTime = gtdStartTime;
          endTime = gtdEndTime;
          break;
        case 'FCFS':
          startTime = fcfsStartTime;
          endTime = fcfsEndTime;
          break;
        case 'PUBLIC':
          startTime = publicStartTime;
          endTime = publicEndTime;
          break;
        default:
          startTime = now;
          endTime = new Date(now.getTime() + 24 * 60 * 60 * 1000);
      }
      
      // FIXED: Sequential phase status - exactly as described in requirements
      const phaseOrder = ['GTD', 'FCFS', 'PUBLIC'];
      const currentIndex = phaseOrder.indexOf(currentPhase);
      const targetIndex = phaseOrder.indexOf(phaseName);
      
      if (isPaused || currentPhase === 'ENDED') {
        status = 'ended';
        console.log(`⏹️ User: Phase ${phaseName} is ENDED (collection paused or ended)`);
      } else if (targetIndex < currentIndex) {
        // Phase has already passed
        status = 'ended';
        console.log(`⏹️ User: Phase ${phaseName} is ENDED (current phase is ${currentPhase})`);
      } else if (targetIndex === currentIndex) {
        // This is the active phase
        status = 'active';
        console.log(`✅ User: Phase ${phaseName} is ACTIVE (matches current phase ${currentPhase})`);
      } else {
        // Phase is upcoming
        status = 'upcoming';
        console.log(`⏳ User: Phase ${phaseName} is UPCOMING (current phase is ${currentPhase})`);
      }

      let phasePrice;
      if (phaseName === 'GTD' || phaseName === 'FCFS') {
        phasePrice = effectiveWhitelistPrice; // Use whitelist price from database
        console.log(`💰 User: ${phaseName} price: ${phasePrice} SOL (whitelist)`);
      } else {
        phasePrice = effectiveBasePrice; // Use full base price for PUBLIC
        console.log(`💰 User: ${phaseName} price: ${phasePrice} SOL (full price)`);
      }

      return {
        id: `${collectionId}-${phaseName}`,
        name: phaseName as 'GTD' | 'FCFS' | 'PUBLIC',
        displayName: phaseInfo.displayName,
        price: phasePrice,
        status,
        startTime,
        endTime,
        maxPerWallet: 3,
        icon: phaseInfo.icon,
        phase_type: phaseName,
        collection_id: collectionId,
        is_active: status === 'active'
      };
    });

    // Sort phases by proper sequence: GTD -> FCFS -> PUBLIC
    const phaseOrder = { 'GTD': 1, 'FCFS': 2, 'PUBLIC': 3 };
    return allPhases.sort((a, b) => phaseOrder[a.name] - phaseOrder[b.name]);
  };

  // Load data with caching
  const loadData = useCallback(async () => {
    const cacheKey = getCacheKey();
    
    // Use cache if available and valid
    if (isCacheValid(cacheKey)) {
      const cachedData = phaseCache.get(cacheKey)!;
      if (mountedRef.current) {
        setData(cachedData);
        setIsLoading(false);
        setError(null);
      }
      return;
    }

    if (mountedRef.current) {
      setIsLoading(true);
      setError(null);
    }

    try {
      const result = await fetchOptimizedData();
      
      if (mountedRef.current) {
        setData(result);
        setIsLoading(false);
        setError(null);
      }
    } catch (err: any) {
      if (mountedRef.current) {
        setError(err.message || 'Failed to load phase data');
        setIsLoading(false);
      }
    }
  }, [getCacheKey, isCacheValid, fetchOptimizedData]);

  // Invalidate cache and refresh
  const refreshData = useCallback(() => {
    const cacheKey = getCacheKey();
    phaseCache.delete(cacheKey);
    loadData();
  }, [getCacheKey]); // EMERGENCY FIX: Removed loadData to prevent infinite loop

  // Load data on mount and wallet changes
  useEffect(() => {
    mountedRef.current = true;
    loadData();

    return () => {
      mountedRef.current = false;
    };
  }, []); // EMERGENCY FIX: Removed loadData to prevent infinite loop

  // FIXED: Real-time subscription to collection_config table changes
  useEffect(() => {
    // Setup real-time subscription to collection_config table
    const subscription = supabase
      .channel(`phase-sync-${collectionId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'collection_config',
        filter: `collection_name=eq.${collectionId}`
      }, (payload) => {
        console.log(`🔄 User: Real-time phase update received for ${collectionId}:`, payload);
        // Invalidate cache and refresh data immediately
        const cacheKey = getCacheKey();
        phaseCache.delete(cacheKey);
        refreshData();
      })
      .subscribe((status) => {
        console.log(`🔄 User: Phase subscription status for ${collectionId}:`, status);
      });
      
    return () => {
      console.log(`🔄 User: Unsubscribing from phase updates for ${collectionId}`);
      subscription.unsubscribe();
    };
  }, [collectionId]); // EMERGENCY FIX: Removed refreshData, getCacheKey to prevent infinite loop

  // EMERGENCY FIX: Disabled 30-second auto-refresh to prevent database overload
  // useEffect(() => {
  //   const refreshInterval = setInterval(() => {
  //     if (!isLoading) {
  //       refreshData();
  //     }
  //   }, 30000); // 30 seconds
  //
  //   return () => clearInterval(refreshInterval);
  // }, [isLoading]);

  return {
    phases: data?.phases || [],
    isCollectionPaused: data?.is_paused || false,
    userMintedCount: data?.userMintedCount || 0,
    isLoading,
    error,
    refreshData
  };
};