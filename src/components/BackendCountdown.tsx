// Bulletproof Real-time Countdown Component
import React, { useState, useEffect, useRef, useCallback } from 'react';
import { apiClient } from '../services/apiClient';

interface BackendCountdownProps {
  collectionId?: string;
  label?: string;
  className?: string;
}

interface CountdownTime {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalSeconds: number;
}

interface PhaseData {
  type: string;
  endTime: Date | null;
  isActive: boolean;
  startTime: Date | null;
}

export const BackendCountdown: React.FC<BackendCountdownProps> = ({ 
  collectionId = 'common',
  label = 'Phase ends in:',
  className = ''
}) => {
  // Core state
  const [countdown, setCountdown] = useState<CountdownTime>({
    days: 0, hours: 0, minutes: 0, seconds: 0, totalSeconds: 0
  });
  const [phaseData, setPhaseData] = useState<PhaseData>({
    type: 'Loading...', endTime: null, isActive: false, startTime: null
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastTick, setLastTick] = useState(Date.now());

  // Refs for cleanup
  const tickerRef = useRef<NodeJS.Timeout | null>(null);
  const dataFetchRef = useRef<NodeJS.Timeout | null>(null);

  // Calculate time remaining from target date
  const calculateCountdown = useCallback((targetDate: Date): CountdownTime => {
    const now = Date.now();
    const target = targetDate.getTime();
    const difference = Math.max(0, target - now);
    
    const totalSeconds = Math.floor(difference / 1000);
    const days = Math.floor(totalSeconds / (24 * 60 * 60));
    const hours = Math.floor((totalSeconds % (24 * 60 * 60)) / (60 * 60));
    const minutes = Math.floor((totalSeconds % (60 * 60)) / 60);
    const seconds = totalSeconds % 60;

    return { days, hours, minutes, seconds, totalSeconds };
  }, []);

  // Main ticker function that runs every second
  const tick = useCallback(() => {
    const now = Date.now();
    setLastTick(now);

    if (!phaseData.endTime) return;

    const newCountdown = calculateCountdown(phaseData.endTime);
    setCountdown(newCountdown);

    // If countdown reaches zero, refresh phase data
    if (newCountdown.totalSeconds <= 0) {
      console.log('⏰ Countdown reached zero, refreshing phase data...');
      fetchPhaseData();
    }
  }, [phaseData.endTime, calculateCountdown]);

  // Fetch phase data from backend
  const fetchPhaseData = useCallback(async () => {
    try {
      setError(null);
      console.log('🔄 Fetching phase data for collection:', collectionId);
      
      // Get collections
      const collectionsResponse = await apiClient.getCollections();
      if (!collectionsResponse.success) {
        throw new Error('Failed to fetch collections');
      }
      
      const collections = collectionsResponse.data || [];
      const targetCollection = collections.find((col: any) => col.id === collectionId);
      
      if (!targetCollection) {
        throw new Error(`Collection '${collectionId}' not found`);
      }

      // Get phases for collection
      const phasesResponse = await apiClient.getPhases(targetCollection.id);
      if (!phasesResponse.success) {
        throw new Error('Failed to fetch phases');
      }
      
      const phases = phasesResponse.data || [];
      const now = new Date();
      
      // Find active phase
      const activePhase = phases.find((phase: any) => 
        phase.is_active && 
        new Date(phase.start_time) <= now && 
        new Date(phase.end_time) > now
      );

      if (activePhase) {
        console.log('✅ Found active phase:', activePhase.phase_type);
        const endTime = new Date(activePhase.end_time);
        setPhaseData({
          type: `${activePhase.phase_type} Phase`,
          endTime: endTime,
          isActive: true,
          startTime: new Date(activePhase.start_time)
        });
        
        // Immediately calculate countdown
        const initialCountdown = calculateCountdown(endTime);
        setCountdown(initialCountdown);
      } else {
        // Look for upcoming phase
        const upcomingPhase = phases
          .filter((phase: any) => phase.is_active && new Date(phase.start_time) > now)
          .sort((a: any, b: any) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime())[0];
        
        if (upcomingPhase) {
          console.log('⏳ Found upcoming phase:', upcomingPhase.phase_type);
          const startTime = new Date(upcomingPhase.start_time);
          setPhaseData({
            type: `${upcomingPhase.phase_type} Phase`,
            endTime: startTime,
            isActive: false,
            startTime: startTime
          });
          
          // Countdown to phase start
          const initialCountdown = calculateCountdown(startTime);
          setCountdown(initialCountdown);
        } else {
          console.log('❌ No active or upcoming phases found');
          setPhaseData({
            type: 'No Active Phase',
            endTime: null,
            isActive: false,
            startTime: null
          });
          setCountdown({ days: 0, hours: 0, minutes: 0, seconds: 0, totalSeconds: 0 });
        }
      }
      
      setLoading(false);
    } catch (err) {
      console.error('💥 Error fetching phase data:', err);
      setError(err instanceof Error ? err.message : 'Unknown error');
      setLoading(false);
    }
  }, [collectionId, calculateCountdown]);

  // Setup main ticker (runs every second)
  useEffect(() => {
    console.log('🚀 Starting countdown ticker...');
    
    // Clear any existing ticker
    if (tickerRef.current) {
      clearInterval(tickerRef.current);
    }
    
    // Start new ticker
    tickerRef.current = setInterval(tick, 1000);
    
    // Run initial tick
    tick();
    
    // Cleanup on unmount
    return () => {
      if (tickerRef.current) {
        clearInterval(tickerRef.current);
        tickerRef.current = null;
      }
    };
  }, [tick]);

  // Setup data fetching (initial + periodic refresh)
  useEffect(() => {
    console.log('📡 Setting up data fetching...');
    
    // Initial fetch
    fetchPhaseData();
    
    // Clear any existing data fetcher
    if (dataFetchRef.current) {
      clearInterval(dataFetchRef.current);
    }
    
    // Setup periodic refresh every 30 seconds
    dataFetchRef.current = setInterval(fetchPhaseData, 30000);
    
    // Cleanup
    return () => {
      if (dataFetchRef.current) {
        clearInterval(dataFetchRef.current);
        dataFetchRef.current = null;
      }
    };
  }, [fetchPhaseData]);

  // Listen for admin updates
  useEffect(() => {
    const handleAdminUpdate = () => {
      console.log('👤 Admin update detected, refreshing...');
      fetchPhaseData();
    };
    
    window.addEventListener('admin-phase-update', handleAdminUpdate);
    window.addEventListener('admin-emergency-action', handleAdminUpdate);
    
    return () => {
      window.removeEventListener('admin-phase-update', handleAdminUpdate);
      window.removeEventListener('admin-emergency-action', handleAdminUpdate);
    };
  }, [fetchPhaseData]);

  // Loading state
  if (loading) {
    return (
      <div className={`text-center ${className}`}>
        <div className="animate-pulse">
          <h3 className="text-lg font-semibold text-white mb-4">⏳ Loading countdown...</h3>
          <div className="grid grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="bg-black/30 rounded-lg p-3 h-20">
                <div className="bg-gray-600 h-6 rounded mb-2"></div>
                <div className="bg-gray-700 h-3 rounded"></div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // Error state
  if (error) {
    return (
      <div className={`text-center ${className}`}>
        <h3 className="text-lg font-semibold text-red-400 mb-2">❌ Error Loading Countdown</h3>
        <p className="text-red-300 text-sm mb-4">{error}</p>
        <button 
          onClick={fetchPhaseData}
          className="bg-red-600 hover:bg-red-700 text-white px-4 py-2 rounded-lg transition-colors"
        >
          🔄 Retry
        </button>
      </div>
    );
  }

  // No phase data
  if (!phaseData.endTime) {
    return (
      <div className={`text-center ${className}`}>
        <h3 className="text-lg font-semibold text-white mb-2">⏸️ {phaseData.type}</h3>
        <p className="text-gray-400 text-sm">No scheduled phases available</p>
        <button 
          onClick={fetchPhaseData}
          className="mt-2 text-blue-400 hover:text-blue-300 text-sm"
        >
          🔄 Refresh
        </button>
      </div>
    );
  }

  // Main countdown display
  const hasTimeLeft = countdown.totalSeconds > 0;
  const timeUnits = [
    { label: 'Days', value: countdown.days },
    { label: 'Hours', value: countdown.hours },
    { label: 'Minutes', value: countdown.minutes },
    { label: 'Seconds', value: countdown.seconds }
  ];

  return (
    <div className={`text-center ${className}`}>
      <h3 className="text-lg font-semibold text-white mb-2">
        {phaseData.isActive ? '⏰' : '🔜'} {phaseData.type}
      </h3>
      
      <p className="text-gray-400 text-sm mb-4">
        {phaseData.isActive ? 'Ends in:' : 'Starts in:'}
      </p>
      
      {hasTimeLeft ? (
        <div className="grid grid-cols-4 gap-3 mb-4">
          {timeUnits.map(({ label, value }) => (
            <div key={label} className="bg-black/30 rounded-lg p-3 border border-gray-700/50">
              <div className="text-2xl font-bold text-white font-mono">
                {value.toString().padStart(2, '0')}
              </div>
              <div className="text-xs text-gray-400 uppercase font-medium">
                {label}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-red-900/20 border border-red-700 rounded-lg p-4 mb-4">
          <div className="text-xl font-bold text-red-400">
            ⏰ Phase {phaseData.isActive ? 'Ended!' : 'Starting Now!'}
          </div>
        </div>
      )}
      
      {/* Debug info */}
      <div className="space-y-1 text-xs text-gray-500">
        <div>🕐 Live: {new Date(lastTick).toLocaleTimeString()}</div>
        <div>📊 Total seconds: {countdown.totalSeconds}</div>
        <div>🎯 Target: {phaseData.endTime.toLocaleString()}</div>
        <div>🏷️ Collection: {collectionId.toUpperCase()}</div>
      </div>
    </div>
  );
};