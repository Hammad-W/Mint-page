import React, { useState, useEffect, useRef, useCallback } from 'react';
import { supabase } from '../lib/supabase';

interface RobustCountdownProps {
  collectionId?: string | undefined;
  label?: string | undefined;
  className?: string | undefined;
  onPhaseEnd?: (() => void) | undefined;
  showDebugInfo?: boolean | undefined;
}

interface CountdownState {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalSeconds: number;
  isExpired: boolean;
}

interface PhaseInfo {
  id: string;
  type: string;
  phase_type: string;
  collection_id: string;
  start_time: string;
  end_time: string;
  is_active: boolean;
  price_override?: number | undefined;
}

export const RobustCountdown: React.FC<RobustCountdownProps> = ({
  collectionId = 'common',
  label,
  className = '',
  onPhaseEnd,
  showDebugInfo = false
}) => {
  const [countdown, setCountdown] = useState<CountdownState>({
    days: 0, hours: 0, minutes: 0, seconds: 0, totalSeconds: 0, isExpired: false
  });
  const [phaseInfo, setPhaseInfo] = useState<PhaseInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdate, setLastUpdate] = useState<Date>(new Date());

  const intervalRef = useRef<NodeJS.Timeout | null>(null);
  const dataFetchRef = useRef<NodeJS.Timeout | null>(null);

  // Calculate countdown from target date
  const calculateCountdown = useCallback((targetDate: Date): CountdownState => {
    const now = Date.now();
    const target = targetDate.getTime();
    const difference = Math.max(0, target - now);
    
    const totalSeconds = Math.floor(difference / 1000);
    const days = Math.floor(totalSeconds / (24 * 60 * 60));
    const hours = Math.floor((totalSeconds % (24 * 60 * 60)) / (60 * 60));
    const minutes = Math.floor((totalSeconds % (60 * 60)) / 60);
    const seconds = totalSeconds % 60;
    const isExpired = difference <= 0;

    return { days, hours, minutes, seconds, totalSeconds, isExpired };
  }, [collectionId]); // EMERGENCY FIX: Add collectionId dependency

  // FIXED: Fetch active phase data from collection_config table
  const fetchPhaseData = useCallback(async () => {
    try {
      setError(null);
      // console.log(`🔄 Countdown: Loading phase data for ${collectionId}`); // EMERGENCY: Disabled debug log

      // Get collection data from collection_config table
      const { data: collectionData, error: dbError } = await supabase
        .from('collection_config')
        .select('current_phase, paused, phase_start_time, auto_advance')
        .eq('collection_name', collectionId)
        .single();
      
      if (dbError) {
        throw new Error(`Database error: ${dbError.message}`);
      }

      if (!collectionData) {
        throw new Error(`Collection '${collectionId}' not found in database`);
      }

      // console.log(`✅ Countdown: Collection data:`, collectionData); // EMERGENCY: Disabled debug log
      
      const { current_phase, paused, phase_start_time, auto_advance } = collectionData;
      
      // Check if collection is paused or ended
      if (paused || current_phase === 'ENDED') {
        console.log(`❌ Countdown: Collection ${collectionId} is ${paused ? 'paused' : 'ended'}`);
        setPhaseInfo(null);
        setCountdown({ days: 0, hours: 0, minutes: 0, seconds: 0, totalSeconds: 0, isExpired: true });
        setLoading(false);
        return;
      }

      // Check if we have phase timing data - if not, create default timing
      let phaseStartTime: Date;
      if (!phase_start_time || !auto_advance) {
        console.log(`⚠️ Countdown: No timing data for ${collectionId}, using current time as start`);
        phaseStartTime = new Date(); // Start now as fallback
      } else {
        phaseStartTime = new Date(phase_start_time);
      }

      // Calculate phase end time based on 24-hour duration
      const phaseEnd = new Date(phaseStartTime.getTime() + 24 * 60 * 60 * 1000); // 24 hours
      const now = new Date();
      
      // Create phase info object
      const activePhaseInfo: PhaseInfo = {
        id: `${collectionId}-${current_phase}`,
        type: current_phase,
        phase_type: current_phase,
        collection_id: collectionId,
        start_time: phaseStartTime.toISOString(),
        end_time: phaseEnd.toISOString(),
        is_active: true
      };
      
      console.log(`✅ Countdown: Active phase ${current_phase}, ends at:`, phaseEnd);
      
      setPhaseInfo(activePhaseInfo);
      const newCountdown = calculateCountdown(phaseEnd);
      setCountdown(newCountdown);
      
      // Check if phase should auto-advance
      if (newCountdown.isExpired && (current_phase === 'GTD' || current_phase === 'FCFS')) {
        console.log(`🔄 Countdown: Phase ${current_phase} expired, should auto-advance`);
        if (onPhaseEnd) {
          onPhaseEnd();
        }
      }

      setLastUpdate(new Date());
      setLoading(false);
    } catch (err) {
      console.error('❌ Countdown: Error fetching phase data:', err);
      setError(err instanceof Error ? err.message : 'Unknown error');
      setLoading(false);
    }
  }, [collectionId, calculateCountdown, onPhaseEnd]);

  // Update countdown every second
  const updateCountdown = useCallback(() => {
    if (!phaseInfo) return;

    const targetTime = phaseInfo.is_active && new Date(phaseInfo.start_time) <= new Date() 
      ? new Date(phaseInfo.end_time) 
      : new Date(phaseInfo.start_time);

    const newCountdown = calculateCountdown(targetTime);
    setCountdown(newCountdown);

    // If countdown expired, refresh phase data
    if (newCountdown.isExpired) {
      fetchPhaseData();
    }
  }, [phaseInfo, calculateCountdown, fetchPhaseData]);

  // Setup countdown ticker
  useEffect(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
    }

    intervalRef.current = setInterval(updateCountdown, 1000);

    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [updateCountdown]);

  // Setup data fetching
  useEffect(() => {
    fetchPhaseData();
    
    if (dataFetchRef.current) {
      clearInterval(dataFetchRef.current);
    }

    // Refresh phase data every 30 seconds
    // EMERGENCY FIX: Disabled 30-second polling to prevent database overload
    // dataFetchRef.current = setInterval(fetchPhaseData, 30000);

    return () => {
      if (dataFetchRef.current) {
        clearInterval(dataFetchRef.current);
      }
    };
  }, [collectionId]); // EMERGENCY FIX: Only include collectionId to prevent infinite loop

  // FIXED: Listen for real-time database changes and admin phase updates
  useEffect(() => {
    const handlePhaseUpdate = () => {
      // console.log(`🔄 Countdown: Received phase update event for ${collectionId}`); // EMERGENCY: Disabled debug log
      fetchPhaseData();
    };

    // Listen to window events
    window.addEventListener('admin-phase-update', handlePhaseUpdate);
    window.addEventListener('admin-emergency-action', handlePhaseUpdate);

    // Setup real-time Supabase subscription
    const subscription = supabase
      .channel(`countdown-${collectionId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'collection_config',
        filter: `collection_name=eq.${collectionId}`
      }, (payload) => {
        console.log(`🔄 Countdown: Real-time database update for ${collectionId}:`, payload);
        setTimeout(fetchPhaseData, 100); // Small delay to ensure DB consistency
      })
      .subscribe((status) => {
        console.log(`🔄 Countdown: Subscription status for ${collectionId}:`, status);
      });

    return () => {
      window.removeEventListener('admin-phase-update', handlePhaseUpdate);
      window.removeEventListener('admin-emergency-action', handlePhaseUpdate);
      subscription.unsubscribe();
      console.log(`🔄 Countdown: Unsubscribed from ${collectionId} updates`);
    };
  }, [fetchPhaseData, collectionId]);

  // Format countdown display
  const formatCountdownDisplay = () => {
    if (countdown.totalSeconds <= 0) {
      return phaseInfo?.is_active ? 'Phase Ended!' : 'Phase Starting!';
    }

    // Always show in format: XXd XXh XXm XXs for clarity
    const parts = [];
    if (countdown.days > 0) parts.push(`${countdown.days}d`);
    if (countdown.hours > 0 || countdown.days > 0) parts.push(`${countdown.hours}h`);
    if (countdown.minutes >= 0) parts.push(`${countdown.minutes}m`);
    parts.push(`${countdown.seconds}s`);
    
    return parts.join(' ');
  };

  // Get label text
  const getLabelText = () => {
    if (label) return label;
    if (!phaseInfo) return 'No Active Phase';
    
    const isActive = phaseInfo.is_active && new Date(phaseInfo.start_time) <= new Date();
    return isActive ? 'Ends in:' : 'Starts in:';
  };

  // Loading state
  if (loading) {
    return (
      <div className={`flex items-center space-x-2 ${className}`}>
        <div className="animate-spin w-4 h-4 border-2 border-blue-500 border-t-transparent rounded-full"></div>
        <span className="text-sm text-gray-600">Loading countdown...</span>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className={`text-red-600 text-sm ${className}`}>
        <span>❌ {error}</span>
        <button
          onClick={fetchPhaseData}
          className="ml-2 text-blue-600 hover:text-blue-800 underline"
        >
          Retry
        </button>
      </div>
    );
  }

  // No phase data
  if (!phaseInfo) {
    return (
      <div className={`text-gray-600 text-sm ${className}`}>
        <span>No active or upcoming phases</span>
      </div>
    );
  }

  const isPhaseActive = phaseInfo.is_active && new Date(phaseInfo.start_time) <= new Date();

  return (
    <div className={className}>
      <div className="flex items-center space-x-2">
        <span className={`w-2 h-2 rounded-full ${
          countdown.isExpired ? 'bg-red-500' : 
          isPhaseActive ? 'bg-green-500' : 'bg-yellow-500'
        }`}></span>
        
        <span className="text-sm font-medium text-gray-700">
          {phaseInfo.phase_type || phaseInfo.type} - {getLabelText()}
        </span>
        
        <span className={`font-mono font-bold ${
          countdown.isExpired ? 'text-red-600' : 
          countdown.totalSeconds < 300 ? 'text-red-600' :  // Less than 5 minutes - urgent
          countdown.totalSeconds < 3600 ? 'text-orange-600' : // Less than 1 hour - warning  
          'text-green-600'
        }`}>
          {formatCountdownDisplay()}
        </span>
      </div>
      
      {showDebugInfo && (
        <div className="text-xs text-gray-500 mt-1 space-y-1">
          <div>Phase ID: {phaseInfo.id}</div>
          <div>Collection: {phaseInfo.collection_id}</div>
          <div>Start: {new Date(phaseInfo.start_time).toLocaleString()}</div>
          <div>End: {new Date(phaseInfo.end_time).toLocaleString()}</div>
          <div>Active: {phaseInfo.is_active ? 'Yes' : 'No'}</div>
          <div>Last Update: {lastUpdate.toLocaleTimeString()}</div>
          <div>Total Seconds: {countdown.totalSeconds}</div>
        </div>
      )}
    </div>
  );
};