import React, { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { CollectionType } from '../config/candy-machines';

interface PhaseTimerProps {
  collectionId: CollectionType;
}

interface TimeRemaining {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  total_ms: number;
  is_expired: boolean;
}

export const SimplePhaseTimer: React.FC<PhaseTimerProps> = ({ collectionId }) => {
  const [timeRemaining, setTimeRemaining] = useState<TimeRemaining | null>(null);
  const [currentPhase, setCurrentPhase] = useState<string>('LOADING');
  const [isLoading, setIsLoading] = useState(true);

  const calculateTimeRemaining = (endTime: string): TimeRemaining => {
    const now = new Date().getTime();
    const end = new Date(endTime).getTime();
    const total_ms = Math.max(0, end - now);
    
    if (total_ms === 0) {
      return { days: 0, hours: 0, minutes: 0, seconds: 0, total_ms: 0, is_expired: true };
    }
    
    const days = Math.floor(total_ms / (1000 * 60 * 60 * 24));
    const hours = Math.floor((total_ms % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((total_ms % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((total_ms % (1000 * 60)) / 1000);
    
    return { days, hours, minutes, seconds, total_ms, is_expired: false };
  };

  const loadPhaseData = async () => {
    try {
      const { data, error } = await supabase
        .from('collection_config')
        .select('current_phase, phase_end_time, paused')
        .eq('collection_name', collectionId)
        .single();
      
      if (error) throw error;
      
      setCurrentPhase(data.current_phase);
      
      if (data.phase_end_time && !data.paused) {
        const timeLeft = calculateTimeRemaining(data.phase_end_time);
        setTimeRemaining(timeLeft);
      } else if (data.current_phase === 'PUBLIC' && !data.phase_end_time) {
        // PUBLIC phase with no end time - show as "No Time Limit"
        setTimeRemaining({
          days: 0, hours: 0, minutes: 0, seconds: 0, 
          total_ms: -1, is_expired: false
        });
      } else {
        setTimeRemaining(null);
      }
      
      setIsLoading(false);
    } catch (error) {
      console.error('Failed to load phase data:', error);
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadPhaseData();
    
    // Update every second
    const interval = setInterval(() => {
      loadPhaseData();
    }, 1000);
    
    return () => clearInterval(interval);
  }, [collectionId]);

  if (isLoading) {
    return (
      <div className="bg-gray-800 rounded-lg p-4">
        <div className="animate-pulse">
          <div className="h-4 bg-gray-600 rounded w-24 mb-2"></div>
          <div className="h-8 bg-gray-600 rounded w-32"></div>
        </div>
      </div>
    );
  }

  if (!timeRemaining) {
    return (
      <div className="bg-red-800 rounded-lg p-4 text-center">
        <div className="text-red-300 font-bold">Phase Not Active</div>
        <div className="text-red-200 text-sm">No timer available</div>
      </div>
    );
  }

  if (timeRemaining.total_ms === -1) {
    // PUBLIC phase with no time limit
    return (
      <div className="bg-green-800 rounded-lg p-4 text-center">
        <div className="text-green-300 font-bold">PUBLIC PHASE</div>
        <div className="text-green-200 text-sm">No Time Limit</div>
        <div className="text-green-400 font-bold text-lg">∞ LIVE</div>
      </div>
    );
  }

  if (timeRemaining.is_expired) {
    return (
      <div className="bg-yellow-800 rounded-lg p-4 text-center">
        <div className="text-yellow-300 font-bold">Phase Transitioning</div>
        <div className="text-yellow-200 text-sm">Please wait...</div>
      </div>
    );
  }

  // Get phase color
  const getPhaseColor = (phase: string) => {
    switch (phase) {
      case 'GTD': return 'text-green-400';
      case 'FCFS': return 'text-blue-400';
      case 'PUBLIC': return 'text-purple-400';
      default: return 'text-gray-400';
    }
  };

  return (
    <div className="bg-gray-800 rounded-lg p-4 text-center">
      <div className={`font-bold text-sm mb-2 ${getPhaseColor(currentPhase)}`}>
        {currentPhase} PHASE
      </div>
      
      <div className="grid grid-cols-4 gap-2 text-white">
        <div>
          <div className="text-2xl font-bold">{timeRemaining.days}</div>
          <div className="text-xs text-gray-400">DAYS</div>
        </div>
        <div>
          <div className="text-2xl font-bold">{timeRemaining.hours}</div>
          <div className="text-xs text-gray-400">HRS</div>
        </div>
        <div>
          <div className="text-2xl font-bold">{timeRemaining.minutes}</div>
          <div className="text-xs text-gray-400">MIN</div>
        </div>
        <div>
          <div className="text-2xl font-bold">{timeRemaining.seconds}</div>
          <div className="text-xs text-gray-400">SEC</div>
        </div>
      </div>
      
      <div className="mt-2 text-green-400 font-bold text-sm">
        🔴 LIVE FOR MINTING
      </div>
    </div>
  );
};

export default SimplePhaseTimer;