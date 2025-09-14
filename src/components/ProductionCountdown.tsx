// Production-Ready Countdown Timer Component
// Real-time countdown with automatic phase transitions

import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from '../lib/supabase';
import { CollectionType } from '../config/candy-machines';

interface CountdownTime {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  total_ms: number;
  is_expired: boolean;
}

interface PhaseData {
  collection_name: string;
  current_phase: string;
  phase_start_time: string;
  phase_end_time?: string;
  paused: boolean;
}

interface ProductionCountdownProps {
  collectionId: CollectionType;
  className?: string;
  onPhaseChange?: (newPhase: string) => void;
  showNextPhase?: boolean;
  compact?: boolean;
}

export const ProductionCountdown: React.FC<ProductionCountdownProps> = ({
  collectionId,
  className = '',
  onPhaseChange,
  showNextPhase = true,
  compact = false
}) => {
  const [phaseData, setPhaseData] = useState<PhaseData | null>(null);
  const [countdown, setCountdown] = useState<CountdownTime | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Format countdown time
  const formatCountdown = (timeMs: number): CountdownTime => {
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

  // Load phase data from database - FIXED to use phase_config like usePhaseData
  const loadPhaseData = useCallback(async () => {
    try {
      console.log('🕐 [ProductionCountdown] Loading phase data for', collectionId);

      // Query phase_config for active phase (same as usePhaseData)
      const { data: phaseData, error: phaseError } = await supabase
        .from('phase_config')
        .select('collection_id, phase_type, start_time, end_time, is_active')
        .eq('collection_id', collectionId)
        .eq('is_active', true)
        .single();

      console.log('🕐 [ProductionCountdown] Phase query result:', { phaseData, phaseError });

      if (phaseError || !phaseData) {
        console.warn('🕐 [ProductionCountdown] No active phase found, using fallback');
        // Fallback data
        setPhaseData({
          collection_name: collectionId,
          current_phase: 'PUBLIC',
          phase_start_time: new Date().toISOString(),
          paused: false
        });
        setIsLoading(false);
        return;
      }

      // Convert phase_config format to expected format
      const formattedData: PhaseData = {
        collection_name: collectionId,
        current_phase: phaseData.phase_type,
        phase_start_time: phaseData.start_time,
        phase_end_time: phaseData.end_time,
        paused: false
      };

      console.log('🕐 [ProductionCountdown] Setting phase data:', formattedData);
      setPhaseData(formattedData);
      setIsLoading(false);

      // Notify parent of phase change
      if (onPhaseChange && phaseData.phase_type) {
        onPhaseChange(phaseData.phase_type);
      }

    } catch (error) {
      console.error('🕐 [ProductionCountdown] Failed to load phase data:', error);
      setIsLoading(false);
    }
  }, [collectionId, onPhaseChange]);

  // FIXED: Re-enabled ProductionCountdown with phase_config data source
  useEffect(() => {
    console.log('🕐 [ProductionCountdown] Component mounted for', collectionId);

    // Handle async phase data loading
    loadPhaseData().catch(console.error);

    // Set up realtime subscription for phase config changes
    const subscription = supabase
      .channel(`countdown-${collectionId}`)
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'phase_config',
        filter: `collection_id=eq.${collectionId}`
      }, (payload) => {
        console.log('🔄 [ProductionCountdown] Phase config updated:', payload);
        loadPhaseData().catch(console.error);
      })
      .subscribe();

    
    return () => {
      subscription.unsubscribe();
    };
  }, [collectionId, onPhaseChange, loadPhaseData]);

  // Update countdown every second - FIXED to use actual end_time
  useEffect(() => {
    if (!phaseData) return;

    console.log('🕐 [ProductionCountdown] Setting up countdown for phase:', phaseData);

    const updateCountdown = () => {
      // Use actual end_time from phase_config if available
      if (phaseData.phase_end_time && (phaseData.current_phase === 'GTD' || phaseData.current_phase === 'FCFS')) {
        const phaseEnd = new Date(phaseData.phase_end_time).getTime();
        const now = new Date().getTime();
        const timeRemaining = Math.max(0, phaseEnd - now);

        console.log('🕐 [ProductionCountdown] Countdown calculation:', {
          phaseEnd: phaseData.phase_end_time,
          now: new Date().toISOString(),
          timeRemaining: timeRemaining,
          hours: Math.floor(timeRemaining / (1000 * 60 * 60))
        });

        const formattedCountdown = formatCountdown(timeRemaining);
        setCountdown(formattedCountdown);
      } else if (phaseData.phase_start_time && (phaseData.current_phase === 'GTD' || phaseData.current_phase === 'FCFS')) {
        // Fallback: calculate from start_time + 48 hours
        const phaseStart = new Date(phaseData.phase_start_time).getTime();
        const now = new Date().getTime();
        const elapsed = now - phaseStart;

        // 48 hours per phase
        const PHASE_DURATION = 48 * 60 * 60 * 1000;
        const timeRemaining = Math.max(0, PHASE_DURATION - elapsed);

        console.log('🕐 [ProductionCountdown] Using fallback calculation (start + 48h)');
        const formattedCountdown = formatCountdown(timeRemaining);
        setCountdown(formattedCountdown);
      } else {
        console.log('🕐 [ProductionCountdown] PUBLIC phase or no timer needed');
        // PUBLIC phase or no timer
        setCountdown(null);
      }
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 1000);

    return () => clearInterval(interval);
  }, [phaseData]);

  // Handle phase expiration and automatic transitions
  useEffect(() => {
    if (countdown?.is_expired && phaseData?.current_phase !== 'PUBLIC') {
      const triggerDataReload = () => {
        console.log(`🔄 Phase expired: ${phaseData?.current_phase} - reloading data to check for transition`);
        loadPhaseData().catch(console.error);
      };
      
      // Reload immediately and then again after a short delay
      triggerDataReload();
      const timeoutId = setTimeout(triggerDataReload, 3000);
      return () => clearTimeout(timeoutId);
    }
    // Return undefined when condition is not met
    return undefined;
  }, [countdown?.is_expired, phaseData?.current_phase, loadPhaseData]);

  if (isLoading) {
    return (
      <div className={`animate-pulse bg-gray-700 rounded-lg p-4 ${className}`}>
        <div className="h-4 bg-gray-600 rounded w-24 mb-2"></div>
        <div className="h-8 bg-gray-600 rounded w-32"></div>
      </div>
    );
  }

  if (!phaseData) {
    return (
      <div className={`bg-red-900 border border-red-700 rounded-lg p-4 ${className}`}>
        <p className="text-red-300 text-sm">⚠️ Phase data unavailable</p>
      </div>
    );
  }

  // Phase is paused
  if (phaseData.paused) {
    return (
      <div className={`bg-yellow-900 border border-yellow-700 rounded-lg p-4 ${className}`}>
        <div className="text-center">
          <div className="text-yellow-200 font-semibold mb-1">
            ⏸️ MINTING PAUSED
          </div>
          <div className="text-yellow-300 text-sm">
            Current phase: {phaseData.current_phase}
          </div>
        </div>
      </div>
    );
  }

  // Phase has no timer (PUBLIC unlimited)
  if (!countdown && phaseData.current_phase === 'PUBLIC') {
    return (
      <div className={`bg-purple-900 border border-purple-700 rounded-lg p-4 ${className}`}>
        <div className="text-center">
          <div className="text-purple-200 font-semibold mb-1">
            🟣 PUBLIC PHASE ACTIVE
          </div>
          <div className="text-purple-300 text-sm">
            ♾️ No time limit
          </div>
          {showNextPhase && (
            <div className="text-purple-400 text-xs mt-2">
              Continues until admin pauses
            </div>
          )}
        </div>
      </div>
    );
  }

  // Phase expired - show checking status
  if (countdown?.is_expired && phaseData.current_phase !== 'PUBLIC') {
    return (
      <div className={`bg-yellow-800 border border-yellow-600 rounded-lg p-4 ${className}`}>
        <div className="text-center">
          <div className="text-yellow-200 font-semibold mb-1 animate-pulse">
            🔄 CHECKING PHASE STATUS
          </div>
          <div className="text-yellow-300 text-sm">
            Current: {phaseData.current_phase} • Next: {phaseData.current_phase === 'GTD' ? 'FCFS' : 
                                          phaseData.current_phase === 'FCFS' ? 'PUBLIC' : 'ENDED'}
          </div>
          <div className="text-yellow-400 text-xs mt-2">
            Refreshing phase status...
          </div>
        </div>
      </div>
    );
  }

  if (!countdown) {
    return (
      <div className={`bg-gray-800 border border-gray-600 rounded-lg p-4 ${className}`}>
        <div className="text-center">
          <div className="text-gray-300 text-sm">No timer available</div>
        </div>
      </div>
    );
  }

  // Get phase colors
  const getPhaseColor = (phase: string) => {
    switch (phase) {
      case 'GTD': return { bg: 'bg-green-900', border: 'border-green-700', text: 'text-green-200', accent: 'text-green-400' };
      case 'FCFS': return { bg: 'bg-blue-900', border: 'border-blue-700', text: 'text-blue-200', accent: 'text-blue-400' };
      case 'PUBLIC': return { bg: 'bg-purple-900', border: 'border-purple-700', text: 'text-purple-200', accent: 'text-purple-400' };
      default: return { bg: 'bg-gray-800', border: 'border-gray-600', text: 'text-gray-200', accent: 'text-gray-400' };
    }
  };

  const colors = getPhaseColor(phaseData.current_phase);

  if (compact) {
    return (
      <div className={`${colors.bg} ${colors.border} border rounded-lg px-3 py-2 ${className}`}>
        <div className="flex items-center justify-between">
          <span className={`${colors.text} text-sm font-semibold`}>
            {phaseData.current_phase} ACTIVE
          </span>
          <span className={`${colors.accent} text-sm font-mono`}>
            {countdown.days > 0 && `${countdown.days}d `}
            {String(countdown.hours).padStart(2, '0')}:
            {String(countdown.minutes).padStart(2, '0')}:
            {String(countdown.seconds).padStart(2, '0')}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className={`${colors.bg} ${colors.border} border rounded-lg p-4 ${className}`}>
      <div className="text-center">
        {/* Phase Header */}
        <div className={`${colors.text} font-semibold mb-3`}>
          🔥 {phaseData.current_phase} PHASE ACTIVE
        </div>

        {/* Countdown Display */}
        <div className="grid grid-cols-4 gap-3 mb-3">
          <div className="text-center">
            <div className={`${colors.accent} text-2xl font-bold font-mono`}>
              {countdown.days}
            </div>
            <div className={`${colors.text} text-xs uppercase`}>Days</div>
          </div>
          <div className="text-center">
            <div className={`${colors.accent} text-2xl font-bold font-mono`}>
              {String(countdown.hours).padStart(2, '0')}
            </div>
            <div className={`${colors.text} text-xs uppercase`}>Hours</div>
          </div>
          <div className="text-center">
            <div className={`${colors.accent} text-2xl font-bold font-mono`}>
              {String(countdown.minutes).padStart(2, '0')}
            </div>
            <div className={`${colors.text} text-xs uppercase`}>Minutes</div>
          </div>
          <div className="text-center">
            <div className={`${colors.accent} text-2xl font-bold font-mono`}>
              {String(countdown.seconds).padStart(2, '0')}
            </div>
            <div className={`${colors.text} text-xs uppercase`}>Seconds</div>
          </div>
        </div>

        {/* Next Phase Info */}
        {showNextPhase && (
          <div className={`${colors.text} text-sm`}>
            Next: <span className={colors.accent}>
              {phaseData.current_phase === 'GTD' ? 'FCFS' :
               phaseData.current_phase === 'FCFS' ? 'PUBLIC' : 'ENDED'} Phase
            </span>
          </div>
        )}

        {/* Phase End Warning */}
        {countdown.total_ms < 300000 && ( // Less than 5 minutes
          <div className="text-red-400 text-xs mt-2 animate-pulse">
            ⚠️ Phase ending soon!
          </div>
        )}
      </div>
    </div>
  );
};

export default ProductionCountdown;