// src/components/CollectionMintButton.tsx - Enhanced Mint Button with Pause State Awareness
import React, { useState, useEffect } from 'react';
import { Collection } from '../data/collections';

interface CollectionMintButtonProps {
  collection: Collection;
  currentTier: 'gtd' | 'fcfs' | 'public' | null;
  isActive: boolean;
  onMintClick: () => void;
  rarityGradient: string;
}

interface PauseState {
  isPaused: boolean;
  pauseType: 'admin' | 'emergency' | 'phase_ended' | 'phase_not_started' | 'maintenance';
}

export const CollectionMintButton: React.FC<CollectionMintButtonProps> = ({
  collection,
  currentTier,
  isActive,
  onMintClick,
  rarityGradient
}) => {
  const [pauseState, setPauseState] = useState<PauseState>({
    isPaused: false,
    pauseType: 'admin'
  });
  const [notificationSet, setNotificationSet] = useState(false);

  // Check pause state
  useEffect(() => {
    const checkPauseState = () => {
      const isCollectionPaused = localStorage.getItem(`vntg_active_${collection.id}`) === 'false';
      const isEmergencyPaused = localStorage.getItem('vntg_emergency_paused') === 'true';
      const maintenanceMode = localStorage.getItem('vntg_maintenance_mode') === 'true';
      
      const now = new Date();
      let phaseStatus = 'active';

      if (!currentTier) {
        const fcfsStart = collection.tiers.fcfs.startTime;
        const publicStart = collection.tiers.public.startTime;
        
        if (fcfsStart && now < fcfsStart) {
          phaseStatus = 'not_started';
        } else if (publicStart && now < publicStart) {
          phaseStatus = 'not_started';
        } else {
          phaseStatus = 'ended';
        }
      }

      if (isEmergencyPaused) {
        setPauseState({ isPaused: true, pauseType: 'emergency' });
      } else if (maintenanceMode) {
        setPauseState({ isPaused: true, pauseType: 'maintenance' });
      } else if (isCollectionPaused) {
        setPauseState({ isPaused: true, pauseType: 'admin' });
      } else if (phaseStatus === 'not_started') {
        setPauseState({ isPaused: true, pauseType: 'phase_not_started' });
      } else if (phaseStatus === 'ended') {
        setPauseState({ isPaused: true, pauseType: 'phase_ended' });
      } else {
        setPauseState({ isPaused: false, pauseType: 'admin' });
      }
    };

    checkPauseState();
    
    // Check notification state
    const notificationKey = `vntg_notify_${collection.id}`;
    setNotificationSet(localStorage.getItem(notificationKey) === 'true');
    
    // EMERGENCY FIX: Disabled 5-second polling to prevent database overload
    // const interval = setInterval(checkPauseState, 5000);
    // return () => clearInterval(interval);
  }, [collection, currentTier]);

  const handleNotifyClick = () => {
    const notificationKey = `vntg_notify_${collection.id}`;
    localStorage.setItem(notificationKey, 'true');
    setNotificationSet(true);
  };

  const getButtonText = () => {
    if (!pauseState.isPaused && isActive) {
      return 'MINT NOW';
    }
    
    switch (pauseState.pauseType) {
      case 'emergency':
        return 'Emergency Pause';
      case 'maintenance':
        return 'Under Maintenance';
      case 'admin':
        return 'Temporarily Paused';
      case 'phase_ended':
        return 'Phase Ended';
      case 'phase_not_started':
        return 'Phase Not Started';
      default:
        return 'Unavailable';
    }
  };

  const getButtonIcon = () => {
    if (!pauseState.isPaused && isActive) {
      return '🚀';
    }
    
    switch (pauseState.pauseType) {
      case 'emergency':
        return '🚨';
      case 'maintenance':
        return '🔧';
      case 'admin':
        return '⏸️';
      case 'phase_ended':
        return '🏁';
      case 'phase_not_started':
        return '⏰';
      default:
        return '❌';
    }
  };

  if (pauseState.isPaused) {
    return (
      <div className="space-y-2">
        {/* Paused Button */}
        <button
          disabled
          className="w-full py-3 px-6 rounded-lg font-bold text-white bg-gray-600 cursor-not-allowed opacity-75 transition-all duration-200"
        >
          <span className="flex items-center justify-center space-x-2">
            <span>{getButtonIcon()}</span>
            <span>{getButtonText()}</span>
          </span>
        </button>
        
        {/* Notification Button */}
        {!notificationSet ? (
          <button
            onClick={handleNotifyClick}
            className="w-full py-2 px-4 rounded-lg font-medium text-white bg-blue-600 hover:bg-blue-700 transition-all duration-200 text-sm"
          >
            🔔 Notify When Available
          </button>
        ) : (
          <div className="w-full py-2 px-4 rounded-lg bg-green-600/20 border border-green-600/50 text-center">
            <span className="text-green-400 text-sm font-medium">
              ✅ Notification Set
            </span>
          </div>
        )}
      </div>
    );
  }

  return (
    <button
      onClick={onMintClick}
      disabled={!isActive}
      className={`w-full py-3 px-6 rounded-lg font-bold text-white transition-all duration-200 ${
        isActive 
          ? `bg-gradient-to-r ${rarityGradient} hover:scale-105 hover:shadow-lg`
          : 'bg-gray-600 cursor-not-allowed opacity-50'
      }`}
    >
      <span className="flex items-center justify-center space-x-2">
        <span>{getButtonIcon()}</span>
        <span>{getButtonText()}</span>
      </span>
    </button>
  );
};