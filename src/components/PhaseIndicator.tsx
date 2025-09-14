// src/components/PhaseIndicator.tsx - Professional Phase Status Indicator
import React, { useState, useEffect } from 'react';
import { getPhaseInfo } from '../data/collections';
import { usePhaseData } from '../hooks/usePhaseData';
import { CollectionType } from '../config/candy-machines';

interface PhaseIndicatorProps {
  collectionId: string;
  className?: string;
  showDetails?: boolean;
}

interface ExtendedPhaseInfo {
  price: number;
  phase: string;
  phaseName: string;
  originalPrice: number;
  discount: number;
  isActive: boolean;
  endTime?: Date | undefined;
}

export const PhaseIndicator: React.FC<PhaseIndicatorProps> = ({ 
  collectionId, 
  className = '', 
  showDetails = true 
}) => {
  // Use unified phase data hook
  const {
    currentPhase,
    currentPrice,
    isLoading,
    error,
    timeRemainingMs,
    countdownData
  } = usePhaseData(collectionId as CollectionType);
  
  const [currentTime, setCurrentTime] = useState(new Date());
  
  // Fallback to legacy data if hook data is not available
  const fallbackData = getPhaseInfo(collectionId);
  
  // Calculate discount for pricing display
  const calculateDiscount = (currentPrice: number, originalPrice: number): number => {
    if (!currentPrice || !originalPrice || currentPrice >= originalPrice) return 0;
    return Math.round(((originalPrice - currentPrice) / originalPrice) * 100);
  };
  
  const phaseInfo: ExtendedPhaseInfo = {
    price: currentPrice || fallbackData.price,
    phase: currentPhase.toLowerCase() || fallbackData.phase,
    phaseName: currentPhase ? `${currentPhase} PHASE` : fallbackData.phaseName,
    originalPrice: fallbackData.originalPrice,
    discount: calculateDiscount(currentPrice, fallbackData.originalPrice),
    isActive: !error && !!currentPhase && currentPhase !== 'ENDED',
    endTime: countdownData && !countdownData.is_expired ? new Date(Date.now() + timeRemainingMs) : undefined
  };

  // Handle loading and error states
  if (isLoading) {
    return (
      <div className={className}>
        <div className="animate-pulse space-y-2">
          <div className="h-4 bg-gray-200 rounded w-24"></div>
          <div className="h-6 bg-gray-200 rounded w-16"></div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className={className}>
        <div className="flex items-center space-x-2 mb-2">
          <span className="w-2 h-2 rounded-full bg-red-500"></span>
          <span className="font-semibold text-sm text-red-700">Connection Error</span>
        </div>
        <div className="text-sm text-gray-500">{error}</div>
      </div>
    );
  }

  // Real-time clock update for countdown display
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const getPhaseColor = (phase: string) => {
    const colors = {
      'gtd': 'bg-green-500',
      'fcfs': 'bg-blue-500', 
      'public': 'bg-purple-500',
      'not_started': 'bg-yellow-500',
      'paused': 'bg-red-500',
      'idle': 'bg-gray-500',
      'error': 'bg-red-600'
    };
    return colors[phase as keyof typeof colors] || 'bg-gray-500';
  };

  const getPhaseTextColor = (phase: string) => {
    const colors = {
      'gtd': 'text-green-700',
      'fcfs': 'text-blue-700',
      'public': 'text-purple-700', 
      'not_started': 'text-yellow-700',
      'paused': 'text-red-700',
      'idle': 'text-gray-700',
      'error': 'text-red-700'
    };
    return colors[phase as keyof typeof colors] || 'text-gray-700';
  };

  // Use time remaining from hook to show real countdown
  const formatTimeRemaining = (timeMs: number): string => {
    if (timeMs <= 0) return 'Expired';
    
    const days = Math.floor(timeMs / (1000 * 60 * 60 * 24));
    const hours = Math.floor((timeMs % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((timeMs % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((timeMs % (1000 * 60)) / 1000);
    
    if (days > 0) {
      return `${days}d ${hours}h ${minutes}m`;
    } else if (hours > 0) {
      return `${hours}h ${minutes}m ${seconds}s`;
    } else {
      return `${minutes}m ${seconds}s`;
    }
  };
  
  const currentCountdown = countdownData && !countdownData.is_expired ? 
    formatTimeRemaining(timeRemainingMs) : 
    (currentPhase === 'PUBLIC' ? 'No time limit' : 'Phase ended');

  return (
    <div className={`${className}`}>
      {/* Phase Badge */}
      <div className="flex items-center space-x-2 mb-2">
        <span className={`w-2 h-2 rounded-full ${getPhaseColor(phaseInfo.phase)}`}></span>
        <span className={`font-semibold text-sm ${getPhaseTextColor(phaseInfo.phase)}`}>
          {phaseInfo.phaseName}
        </span>
        {phaseInfo.discount > 0 && (
          <span className="bg-green-500 text-white px-2 py-1 rounded-full text-xs font-bold">
            {phaseInfo.discount}% OFF
          </span>
        )}
      </div>

      {/* Price Information */}
      <div className="flex items-baseline space-x-2">
        <span className="text-2xl font-bold text-gray-900">
          {phaseInfo.price} SOL
        </span>
        {phaseInfo.discount > 0 && (
          <span className="text-sm text-gray-500 line-through">
            {phaseInfo.originalPrice} SOL
          </span>
        )}
      </div>

      {/* Real-time Countdown */}
      {currentCountdown && phaseInfo.isActive && (
        <div className="mt-2 p-2 bg-gray-100 rounded-lg">
          <div className="flex items-center space-x-1">
            <span className="text-xs font-medium text-gray-600">Phase ends in:</span>
            <span className="text-sm font-bold text-red-600 font-mono">
              {currentCountdown}
            </span>
            <span className="text-xs text-gray-500">
              (Updates: {currentTime.toLocaleTimeString()})
            </span>
          </div>
        </div>
      )}
      
      {/* Debug Info */}
      {process.env.NODE_ENV === 'development' && (
        <div className="mt-1 text-xs text-gray-400">
          Debug: endTime={phaseInfo.endTime?.toLocaleTimeString()}, current={currentTime.toLocaleTimeString()}
        </div>
      )}

      {/* Additional Details */}
      {showDetails && (
        <div className="mt-2 space-y-1">
          <div className="flex items-center justify-between text-xs text-gray-600">
            <span>Phase:</span>
            <span className="font-medium">{phaseInfo.phase.toUpperCase()}</span>
          </div>
          <div className="flex items-center justify-between text-xs text-gray-600">
            <span>Status:</span>
            <span className={`font-medium ${phaseInfo.isActive ? 'text-green-600' : 'text-gray-500'}`}>
              {phaseInfo.isActive ? 'Active' : 'Inactive'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
};